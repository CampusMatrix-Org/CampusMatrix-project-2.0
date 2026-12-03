import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Task from '../models/Task.js';
import Document from '../models/Document.js';
import Folder from '../models/Folder.js';
import Resource from '../models/Resource.js';
import SystemLog from '../models/SystemLog.js';
import SystemSetting from '../models/SystemSetting.js';
import Notification from '../models/Notification.js';
import { logSystemEvent } from '../utils/systemLog.js';

const SAFE_USER = '-password -resetPasswordToken -resetPasswordExpire';
const RESOURCE_STATUSES = ['Pending', 'Approved', 'Rejected'];

const handleError = (res, error) => {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ success: false, message: error.message });
  }
  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: 'Email or student ID already exists' });
  }
  console.error(error);
  return res.status(500).json({ success: false, message: 'Server error' });
};

const pickFields = (body, allowed) =>
  Object.fromEntries(Object.entries(body).filter(([key]) => allowed.includes(key)));

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getSettings = async () => (await SystemSetting.findOne()) || SystemSetting.create({});

const saveSettings = async (updates) => {
  const settings = await getSettings();
  return SystemSetting.findByIdAndUpdate(settings._id, updates, { new: true, runValidators: true });
};

// Contract: Active / Inactive  <->  Model: Active / Suspended
const toModelStatus = (status) => (status === 'Inactive' ? 'Suspended' : status);
const toContractStatus = (status) => (status === 'Suspended' ? 'Inactive' : status || 'Active');

const toStudent = (s) => {
  const initials =
    (s.fullName || '')
      .trim()
      .split(' ')
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'ST';

  return {
    id: s._id.toString(),
    name: s.fullName,
    email: s.email,
    degree: s.degree || '',
    studentId: s.studentId || `STU-${s._id.toString().slice(-4).toUpperCase()}`,
    joinDate: s.createdAt ? s.createdAt.toISOString().split('T')[0] : null,
    status: toContractStatus(s.status),
    initials
  };
};

const parseSizeToBytes = (sizeStr) => {
  if (!sizeStr || typeof sizeStr !== 'string') return 0;
  const match = sizeStr.trim().match(/^([\d.]+)\s*(B|KB|MB|GB)$/i);
  if (!match) return 0;
  const val = parseFloat(match[1]);
  if (isNaN(val)) return 0;
  const unit = match[2].toUpperCase();
  if (unit === 'GB') return val * 1024 * 1024 * 1024;
  if (unit === 'MB') return val * 1024 * 1024;
  if (unit === 'KB') return val * 1024;
  return val;
};

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '0 MB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 0.1) return `${mb.toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
};

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// ---------- Dashboard (contract: AdminDashboardStats) ----------
export const getAdminDashboard = async (req, res) => {
  try {
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      totalStudents,
      activeUsers,
      activeTasks,
      resources,
      documents,
      pendingDocsCount,
      pendingResCount,
      warningErrorLogCount,
      dbLogs,
      recentUsers,
      signupUsers,
      settings
    ] = await Promise.all([
      User.countDocuments({ role: 'Student' }),
      User.countDocuments({ role: 'Student', status: 'Active' }),
      Task.countDocuments({ status: { $in: ['to-do', 'in-progress'] } }),
      Resource.find().select('size status documentId'),
      Document.find().select('size status name owner createdAt'),
      Document.countDocuments({ status: 'Pending' }),
      Resource.countDocuments({ status: 'Pending' }),
      SystemLog.countDocuments({ type: { $in: ['warning', 'error'] } }),
      SystemLog.find().sort({ createdAt: -1 }).limit(30),
      User.find().sort({ createdAt: -1 }).limit(10).select('fullName email createdAt role status'),
      User.find({ role: 'Student', createdAt: { $gte: sixMonthsAgo } }).select('createdAt'),
      getSettings()
    ]);

    const linkedDocIds = new Set(resources.filter(r => r.documentId).map(r => r.documentId.toString()));
    const unlinkedDocs = documents.filter(d => !linkedDocIds.has(d._id.toString()));
    const resourceUploads = resources.length + unlinkedDocs.length;

    const totalBytes = [...resources, ...unlinkedDocs].reduce((sum, item) => sum + parseSizeToBytes(item.size), 0);
    const storageUsed = formatBytes(totalBytes);

    // Build last 6 months real student sign-up trend
    const monthBuckets = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthBuckets.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        name: MONTH_NAMES[d.getMonth()],
        signups: 0
      });
    }
    for (const u of signupUsers) {
      if (!u.createdAt) continue;
      const dt = new Date(u.createdAt);
      const bucket = monthBuckets.find(b => b.year === dt.getFullYear() && b.month === dt.getMonth());
      if (bucket) bucket.signups += 1;
    }
    const signupTrend = monthBuckets.map(({ name, signups }) => ({ name, signups }));

    const recentActivity = recentUsers.slice(0, 5).map((u, idx) => ({
      id: u._id ? u._id.toString() : idx + 1,
      action: u.role === 'Admin' ? 'Admin account registered' : 'Student registered',
      time: u.createdAt ? u.createdAt.toISOString() : new Date().toISOString(),
      user: u.fullName
    }));

    const formattedDbLogs = dbLogs.map(log => ({
      id: log._id.toString(),
      type: log.type,
      title: log.title,
      desc: log.message || 'System event recorded',
      time: log.createdAt ? log.createdAt.toISOString() : new Date().toISOString()
    }));

    const derivedUserLogs = recentUsers.map(u => ({
      id: `user-${u._id.toString()}`,
      type: u.status === 'Suspended' ? 'warning' : 'success',
      title: u.role === 'Admin' ? 'Admin account created' : 'New student registered',
      desc: `${u.fullName} (${u.email})`,
      time: u.createdAt ? u.createdAt.toISOString() : new Date().toISOString()
    }));

    const derivedDocLogs = documents.slice(0, 5).map(d => ({
      id: `doc-${d._id.toString()}`,
      type: 'info',
      title: 'Resource uploaded',
      desc: `${d.name} by ${d.owner || 'Student'}`,
      time: d.createdAt ? d.createdAt.toISOString() : new Date().toISOString()
    }));

    const systemLogs = (formattedDbLogs.length > 0
      ? formattedDbLogs
      : [...derivedUserLogs, ...derivedDocLogs].sort((a, b) => new Date(b.time) - new Date(a.time))
    ).slice(0, 30);

    const systemAlerts = warningErrorLogCount > 0
      ? warningErrorLogCount
      : (pendingDocsCount + pendingResCount);

    res.status(200).json({
      totalStudents,
      activeUsers,
      storageUsed,
      apiUsage: { limit: settings.dailyApiLimit, used: settings.tokensUsed },
      recentActivity,
      systemLogs,
      signupTrend,
      activeTasks,
      resourceUploads,
      systemAlerts
    });
  } catch (error) {
    handleError(res, error);
  }
};

// ---------- Students (contract: plain array of Student) ----------
export const getStudents = async (req, res) => {
  try {
    const { search, status } = req.query;
    const filter = { role: 'Student' };

    if (status && status !== 'All') filter.status = toModelStatus(status);
    if (search) {
      const rx = { $regex: escapeRegex(search.trim()), $options: 'i' };
      filter.$or = [{ fullName: rx }, { email: rx }, { studentId: rx }];
    }

    const students = await User.find(filter).select(SAFE_USER).sort({ createdAt: -1 });
    res.status(200).json(students.map(toStudent));
  } catch (error) {
    handleError(res, error);
  }
};

export const createStudent = async (req, res) => {
  try {
    const { name, fullName, email, password, studentId, degree } = req.body;
    const finalName = fullName || name;

    if (!finalName || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required' });
    }
    if (password && String(password).length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const conditions = [{ email: String(email).toLowerCase() }];
    if (studentId) conditions.push({ studentId });
    if (await User.findOne({ $or: conditions })) {
      return res.status(409).json({
        success: false,
        message: 'Student with this email or student ID already exists'
      });
    }

    
    const rawPassword = password || crypto.randomBytes(8).toString('hex');

    const student = await User.create({
      fullName: finalName,
      email,
      password: await bcrypt.hash(rawPassword, 10),
      degree,
      studentId: studentId || undefined,
      role: 'Student',
      status: toModelStatus(req.body.status) === 'Suspended' ? 'Suspended' : 'Active'
    });

    await logSystemEvent({
      type: 'success',
      title: 'Student account added',
      message: `${student.fullName} (${student.email}) added by admin`,
      createdBy: req.user?._id
    });

    res.status(201).json({
      success: true,
      message: 'Student created successfully',
      data: toStudent(student)
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateStudent = async (req, res) => {
  try {
    const updates = pickFields(req.body, ['fullName', 'email', 'degree', 'studentId', 'status']);
    if (req.body.name && !updates.fullName) updates.fullName = req.body.name;
    if (updates.status) updates.status = toModelStatus(updates.status);

    const student = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'Student' },
      updates,
      { new: true, runValidators: true }
    ).select(SAFE_USER);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    res.status(200).json({
      success: true,
      message: 'Student updated successfully',
      data: toStudent(student)
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateStudentStatus = async (req, res) => {
  try {
    const status = toModelStatus(req.body.status);
    if (!['Active', 'Suspended'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be Active or Inactive' });
    }

    const student = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'Student' },
      { status },
      { new: true, runValidators: true }
    ).select(SAFE_USER);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    res.status(200).json({
      success: true,
      message: `Student status updated to ${toContractStatus(status)}`,
      data: toStudent(student)
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const deleteStudent = async (req, res) => {
  try {
    const student = await User.findOneAndDelete({ _id: req.params.id, role: 'Student' });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    await logSystemEvent({
      type: 'warning',
      title: 'Student account deleted',
      message: `${student.fullName} (${student.email}) removed by admin`,
      createdBy: req.user?._id
    });
    res.status(200).json({ success: true, message: 'Student deleted successfully' });
  } catch (error) {
    handleError(res, error);
  }
};

// ---------- Resources (contract: plain array of Resource) ----------
export const getResources = async (req, res) => {
  try {
    const [resources, documents] = await Promise.all([
      Resource.find().sort({ createdAt: -1 }),
      Document.find().sort({ createdAt: -1 })
    ]);

    const linkedDocIds = new Set(
      resources.filter(r => r.documentId).map(r => r.documentId.toString())
    );

    const normalizeUrl = (raw) => {
      if (!raw) return '';
      const s = String(raw).replace(/\\/g, '/');
      return s.startsWith('/') ? s : `/${s}`;
    };

    const mappedResources = resources.map((r) => ({
      id: r._id.toString(),
      title: r.title,
      type: r.type,
      uploader: r.uploader,
      date: r.date || (r.createdAt ? r.createdAt.toISOString().split('T')[0] : ''),
      status: r.status,
      rejectionReason: r.rejectionReason || '',
      size: r.size,
      fileUrl: normalizeUrl(r.fileUrl)
    }));

    const mappedDocs = documents
      .filter(d => !linkedDocIds.has(d._id.toString()))
      .map((d) => ({
        id: d._id.toString(),
        title: d.name,
        type: d.type,
        uploader: d.owner || 'Student',
        date: (d.updatedAt || d.createdAt || new Date()).toISOString().split('T')[0],
        status: d.status || 'Approved',
        rejectionReason: '',
        size: d.size,
        fileUrl: normalizeUrl(d.fileUrl)
      }));

    const combined = [...mappedResources, ...mappedDocs].sort((a, b) =>
      String(b.date || '').localeCompare(String(a.date || ''))
    );

    res.status(200).json(combined);
  } catch (error) {
    handleError(res, error);
  }
};

const notifyAndLogResourceModeration = async ({ targetUserId, resourceTitle, status, reason, adminId }) => {
  if (targetUserId) {
    const desc = status === 'Rejected'
      ? `Your uploaded file "${resourceTitle}" was rejected and removed from your library. Reason: ${reason}`
      : `Your uploaded file "${resourceTitle}" has been ${status.toLowerCase()} by an administrator.`;

    await Notification.create({
      title: status === 'Rejected' ? 'Resource Rejected' : `Resource ${status}`,
      desc,
      time: 'Just now',
      type: status === 'Rejected' ? 'Alert' : 'Academic',
      read: false,
      userId: targetUserId
    }).catch(() => {});
  }

  await logSystemEvent({
    type: status === 'Rejected' ? 'warning' : 'success',
    title: `Resource ${status.toLowerCase()}`,
    message: status === 'Rejected'
      ? `${resourceTitle} rejected (${reason})`
      : `${resourceTitle} marked as ${status}`,
    createdBy: adminId
  });
};

export const updateResourceStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const rawReason = req.body.reason ?? req.body.comment ?? req.body.rejectionReason ?? '';
    const trimmedReason = typeof rawReason === 'string' ? rawReason.trim() : '';

    if (!RESOURCE_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'status must be Pending, Approved or Rejected'
      });
    }

    if (status === 'Rejected' && !trimmedReason) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a reason for rejecting this resource.'
      });
    }

    const resource = await Resource.findById(req.params.id);

    if (resource) {
      resource.status = status;
      if (status === 'Rejected') {
        resource.rejectionReason = trimmedReason;
      }

      let targetUserId = resource.userId || null;
      if (resource.documentId) {
        if (status === 'Rejected') {
          const deletedDoc = await Document.findByIdAndDelete(resource.documentId);
          if (deletedDoc) {
            targetUserId = targetUserId || deletedDoc.userId;
            if (!resource.userId && deletedDoc.userId) {
              resource.userId = deletedDoc.userId;
            }
            if (deletedDoc.folderId) {
              await Folder.findByIdAndUpdate(deletedDoc.folderId, { $inc: { filesCount: -1 } }).catch(() => {});
            }
          }
          resource.documentId = null;
        } else {
          const linkedDoc = await Document.findByIdAndUpdate(resource.documentId, { status }, { new: true });
          targetUserId = targetUserId || linkedDoc?.userId || null;
        }
      }

      await resource.save();
      await notifyAndLogResourceModeration({
        targetUserId,
        resourceTitle: resource.title,
        status,
        reason: trimmedReason,
        adminId: req.user?._id
      });
      return res.status(200).json({ success: true, message: 'Resource status updated successfully' });
    }

    // Fallback: item originated directly from Document without a Resource record
    const existingDoc = await Document.findById(req.params.id);
    if (!existingDoc) {
      return res.status(404).json({ success: false, message: 'Resource not found' });
    }

    if (status === 'Rejected') {
      await Document.findByIdAndDelete(existingDoc._id);
      if (existingDoc.folderId) {
        await Folder.findByIdAndUpdate(existingDoc.folderId, { $inc: { filesCount: -1 } }).catch(() => {});
      }
      await Resource.create({
        title: existingDoc.name,
        type: existingDoc.type,
        uploader: existingDoc.owner || 'Student',
        date: (existingDoc.updatedAt || existingDoc.createdAt || new Date()).toISOString().split('T')[0],
        status: 'Rejected',
        rejectionReason: trimmedReason,
        size: existingDoc.size,
        fileUrl: existingDoc.fileUrl,
        userId: existingDoc.userId
      });
    } else {
      existingDoc.status = status;
      await existingDoc.save();
    }

    await notifyAndLogResourceModeration({
      targetUserId: existingDoc.userId,
      resourceTitle: existingDoc.name,
      status,
      reason: trimmedReason,
      adminId: req.user?._id
    });

    res.status(200).json({ success: true, message: 'Resource status updated successfully' });
  } catch (error) {
    handleError(res, error);
  }
};

// ---------- System settings ----------
export const getSystemSettings = async (req, res) => {
  try {
    const settings = await getSettings();
    const envGeminiKey = (process.env.GEMINI_API_KEY || process.env.gemini_api_Key || process.env.gemini_api_key || '').trim();
    const dataObj = settings.toObject();
    if (
      envGeminiKey &&
      (!dataObj.geminiApiKeyMasked || dataObj.geminiApiKeyMasked === 'AIzaSyB_REDACTED_KEY_4X9Z')
    ) {
      dataObj.geminiApiKeyMasked =
        envGeminiKey.length > 10
          ? `${envGeminiKey.slice(0, 6)}...${envGeminiKey.slice(-4)}`
          : 'Configured (.env)';
    }
    res.status(200).json({ success: true, data: dataObj });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateSystemSettings = async (req, res) => {
  try {
    const updates = pickFields(req.body, [
      'maintenanceMode', 'twoFactorAuth', 'dailyApiLimit', 'tokensUsed', 'geminiApiKeyMasked'
    ]);
    const data = await saveSettings(updates);
    res.status(200).json({ success: true, message: 'System settings updated successfully', data });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateMaintenanceMode = async (req, res) => {
  try {
    const { maintenanceMode } = req.body;
    if (typeof maintenanceMode !== 'boolean') {
      return res.status(400).json({ success: false, message: 'maintenanceMode must be true or false' });
    }
    const data = await saveSettings({ maintenanceMode });
    await logSystemEvent({
      type: maintenanceMode ? 'warning' : 'info',
      title: `Maintenance mode ${maintenanceMode ? 'enabled' : 'disabled'}`,
      message: 'Global maintenance setting updated by admin',
      createdBy: req.user?._id
    });
    res.status(200).json({
      success: true,
      message: `Maintenance mode ${maintenanceMode ? 'enabled' : 'disabled'}`,
      data
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateTwoFactorAuth = async (req, res) => {
  try {
    const { twoFactorAuth } = req.body;
    if (typeof twoFactorAuth !== 'boolean') {
      return res.status(400).json({ success: false, message: 'twoFactorAuth must be true or false' });
    }
    const data = await saveSettings({ twoFactorAuth });
    res.status(200).json({
      success: true,
      message: `Two-factor authentication ${twoFactorAuth ? 'enabled' : 'disabled'}`,
      data
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateApiUsageSettings = async (req, res) => {
  try {
    const { dailyApiLimit, tokensUsed, geminiApiKeyMasked } = req.body;
    const updates = {};

    for (const [key, value] of Object.entries({ dailyApiLimit, tokensUsed })) {
      if (value !== undefined) {
        if (typeof value !== 'number' || value < 0) {
          return res.status(400).json({ success: false, message: `${key} must be a non-negative number` });
        }
        updates[key] = value;
      }
    }
    if (geminiApiKeyMasked !== undefined) updates.geminiApiKeyMasked = geminiApiKeyMasked;

    const data = await saveSettings(updates);
    res.status(200).json({ success: true, message: 'API usage settings updated successfully', data });
  } catch (error) {
    handleError(res, error);
  }
};

// ---------- Admin profile (token admin) ----------
const ownProfileGuard = (req, res) => {
  if (req.params.id && req.params.id !== req.user.id) {
    res.status(403).json({ success: false, message: 'You can only access your own profile' });
    return false;
  }
  return true;
};

// Contract: AdminProfile { fullName, email, role, bio }
export const getAdminProfile = async (req, res) => {
  try {
    if (!ownProfileGuard(req, res)) return;
    const admin = await User.findOne({ _id: req.user.id, role: 'Admin' }).select(SAFE_USER);
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin profile not found' });
    }
    res.status(200).json({
      fullName: admin.fullName,
      email: admin.email,
      role: admin.role,
      bio: admin.bio || 'Platform Administrator',
      avatar: admin.avatar || ''
    });
  } catch (error) {
    handleError(res, error);
  }
};

export const updateAdminProfile = async (req, res) => {
  try {
    if (!ownProfileGuard(req, res)) return;
    const updates = pickFields(req.body, ['fullName', 'email', 'degree', 'bio', 'avatar']);

    const admin = await User.findOneAndUpdate(
      { _id: req.user.id, role: 'Admin' },
      updates,
      { new: true, runValidators: true }
    ).select(SAFE_USER);

    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin profile not found' });
    }
    res.status(200).json({ success: true, message: 'Admin profile updated successfully', data: admin });
  } catch (error) {
    handleError(res, error);
  }
};

export const changeAdminPassword = async (req, res) => {
  try {
    if (!ownProfileGuard(req, res)) return;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    }

    const admin = await User.findOne({ _id: req.user.id, role: 'Admin' });
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Admin profile not found' });
    }
    if (!(await bcrypt.compare(currentPassword, admin.password))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    admin.password = await bcrypt.hash(newPassword, 10);
    await admin.save();

    res.status(200).json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    handleError(res, error);
  }
};