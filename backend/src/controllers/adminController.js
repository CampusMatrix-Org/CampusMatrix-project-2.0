import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Task from '../models/Task.js';
import Exam from '../models/Exam.js';
import StudySession from '../models/StudySession.js';
import Flashcard from '../models/Flashcard.js';
import FlashcardDeck from '../models/FlashcardDeck.js';
import ChatSession from '../models/ChatSession.js';
import ChatHistory from '../models/ChatHistory.js';
import Analytics from '../models/Analytics.js';
import File from '../models/File.js';
import UploadedFile from '../models/UploadedFile.js';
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
const DAY_MS = 24 * 60 * 60 * 1000;

// "days" is optional so existing callers keep the all-time behaviour.
// 1 / 7 / 30 / 90 are the windows exposed by the dashboard header, but any
// positive number is accepted. "all" (or a missing value) means no cutoff.
const parseRangeDays = (value) => {
  if (value === undefined || value === null || value === '' || value === 'all') return null;
  const days = Number(value);
  if (!Number.isFinite(days) || days <= 0) return null;
  return Math.min(Math.floor(days), 3650);
};

const buildSignupTrend = (users, days, now = new Date()) => {
  const buckets = [];

  if (!days) {
    // All time: the six most recent calendar months.
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        start: start.getTime(),
        end: new Date(now.getFullYear(), now.getMonth() - i + 1, 1).getTime(),
        name: MONTH_NAMES[start.getMonth()],
        signups: 0
      });
    }
  } else {
    // Split the exact selected window into equal slices so the chart total
    // always matches the stat cards. Today uses hour labels, 7 days uses day
    // names, longer windows use dates.
    const bucketCount = days <= 1 ? 6 : (days <= 7 ? days : 6);
    const bucketMs = (days * DAY_MS) / bucketCount;
    const startBase = now.getTime() - days * DAY_MS;

    for (let i = 0; i < bucketCount; i++) {
      const start = startBase + i * bucketMs;
      const end = start + bucketMs;
      const startDate = new Date(start);

      let name;
      if (days <= 1) {
        name = startDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      } else if (days <= 7) {
        name = startDate.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
      } else {
        name = startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }

      buckets.push({ start, end, name, signups: 0 });
    }
  }

  for (const user of users) {
    if (!user.createdAt) continue;
    const time = new Date(user.createdAt).getTime();
    if (Number.isNaN(time)) continue;
    const bucket = buckets.find((item) => time >= item.start && time < item.end);
    if (bucket) bucket.signups += 1;
  }

  return buckets.map(({ name, signups }) => ({ name, signups }));
};

// ---------- Dashboard (contract: AdminDashboardStats) ----------
export const getAdminDashboard = async (req, res) => {
  try {
    const now = new Date();
    const rangeDays = parseRangeDays(req.query.days ?? req.query.range);
    const rangeStart = rangeDays ? new Date(now.getTime() - rangeDays * DAY_MS) : null;
    const rangeFilter = rangeStart ? { createdAt: { $gte: rangeStart } } : {};
    const trendStart = rangeStart || new Date(now.getFullYear(), now.getMonth() - 5, 1);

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
      User.countDocuments({ role: 'Student', ...rangeFilter }),
      User.countDocuments({ role: 'Student', status: 'Active', ...rangeFilter }),
      Task.countDocuments({ status: { $in: ['to-do', 'in-progress'] }, ...rangeFilter }),
      Resource.find(rangeFilter).select('size status documentId createdAt'),
      Document.find(rangeFilter).select('size status name owner createdAt'),
      Document.countDocuments({ status: 'Pending', ...rangeFilter }),
      Resource.countDocuments({ status: 'Pending', ...rangeFilter }),
      SystemLog.countDocuments({ type: { $in: ['warning', 'error'] }, ...rangeFilter }),
      SystemLog.find(rangeFilter).sort({ createdAt: -1 }).limit(30),
      User.find(rangeFilter).sort({ createdAt: -1 }).limit(10).select('fullName email createdAt role status'),
      User.find({ role: 'Student', createdAt: { $gte: trendStart } }).select('createdAt'),
      getSettings()
    ]);

    const linkedDocIds = new Set(resources.filter(r => r.documentId).map(r => r.documentId.toString()));
    const unlinkedDocs = documents.filter(d => !linkedDocIds.has(d._id.toString()));
    const resourceUploads = resources.length + unlinkedDocs.length;

    const totalBytes = [...resources, ...unlinkedDocs].reduce((sum, item) => sum + parseSizeToBytes(item.size), 0);
    const storageUsed = formatBytes(totalBytes);

    // Chart buckets follow the selected window (daily / weekly / monthly).
    const signupTrend = buildSignupTrend(signupUsers, rangeDays, now);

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
      rangeDays,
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

    
    const generatedPassword = !password;
    const rawPassword = password || crypto.randomBytes(6).toString('hex');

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
      message: generatedPassword
        ? 'Student created successfully. Share the temporary password with the student.'
        : 'Student created successfully',
      data: toStudent(student),
      // Only returned once at creation time so admins can hand the student a working password.
      temporaryPassword: generatedPassword ? rawPassword : undefined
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
    const student = await User.findOne({ _id: req.params.id, role: 'Student' });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const userId = student._id;

    // Remove the student's own data so deleting an account does not leave
    // orphaned tasks, uploads, sessions or notifications behind in reports.
    const documents = await Document.find({ userId }).select('fileUrl');
    const uploadedFilenames = documents
      .map((doc) => String(doc.fileUrl || '').split('/').pop())
      .filter(Boolean);

    await Promise.all([
      Task.deleteMany({ userId }),
      Exam.deleteMany({ userId }),
      StudySession.deleteMany({ userId }),
      Flashcard.deleteMany({ userId }),
      FlashcardDeck.deleteMany({ userId }),
      ChatSession.deleteMany({ user: userId }),
      ChatHistory.deleteMany({ userId }),
      Analytics.deleteMany({ userId }),
      File.deleteMany({ userId }),
      Notification.deleteMany({ userId }),
      Folder.deleteMany({ userId }),
      Document.deleteMany({ userId }),
      Resource.deleteMany({ userId }),
      uploadedFilenames.length
        ? UploadedFile.deleteMany({ filename: { $in: uploadedFilenames } })
        : Promise.resolve()
    ]);

    await User.deleteOne({ _id: userId });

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
      const s = String(raw).replace(/\\/g, '/').trim();
      if (/^https?:\/\//i.test(s)) return s;
      // Stored files live under /uploads; map any absolute/relative path to that route.
      const uploadsMatch = s.match(/(?:^|\/)uploads\/(.+)$/i);
      if (uploadsMatch) return `/uploads/${uploadsMatch[1]}`;
      const base = s.split('/').filter(Boolean).pop();
      return base ? `/uploads/${base}` : '';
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

const maskApiKey = (key) => {
  const value = String(key || '').trim();
  if (!value) return '';
  if (value.length <= 8) return '••••' + value.slice(-2);
  return `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
};

export const updateApiUsageSettings = async (req, res) => {
  try {
    const { dailyApiLimit, tokensUsed, geminiApiKey, geminiApiKeyMasked } = req.body;
    const updates = {};

    for (const [key, value] of Object.entries({ dailyApiLimit, tokensUsed })) {
      if (value !== undefined) {
        if (typeof value !== 'number' || value < 0) {
          return res.status(400).json({ success: false, message: `${key} must be a non-negative number` });
        }
        updates[key] = value;
      }
    }

    if (typeof geminiApiKey === 'string') {
      const trimmed = geminiApiKey.trim();
      updates.geminiApiKey = trimmed;
      updates.geminiApiKeyMasked = maskApiKey(trimmed);
    } else if (geminiApiKeyMasked !== undefined) {
      // Legacy clients only send the masked display value; never treat it as a real key.
      updates.geminiApiKeyMasked = geminiApiKeyMasked;
    }

    const saved = await saveSettings(updates);
    const data = saved.toObject ? saved.toObject() : { ...saved };
    delete data.geminiApiKey;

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
    const effectiveSuper = await isEffectiveSuperAdmin(admin);
    res.status(200).json({
      fullName: admin.fullName,
      email: admin.email,
      role: admin.role,
      bio: admin.bio ?? '',
      avatar: admin.avatar || '',
      isSuperAdmin: effectiveSuper,
      adminApprovalStatus: admin.adminApprovalStatus || 'approved'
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

// ---------- Admin approval workflow (Super Admin) ----------
const isEffectiveSuperAdmin = async (user) => {
  if (!user || user.role !== 'Admin') return false;
  if (user.isSuperAdmin) return true;
  const configured = String(process.env.ADMIN_EMAIL || 'admin@campusmatrix.com').toLowerCase().trim();
  const email = String(user.email || '').toLowerCase().trim();
  if (configured && email === configured) {
    // Self-heal legacy DB so future checks/notifications work.
    try {
      await User.updateOne(
        { _id: user._id, role: 'Admin' },
        { $set: { isSuperAdmin: true, adminApprovalStatus: 'approved', status: 'Active' } }
      );
      user.isSuperAdmin = true;
      user.adminApprovalStatus = 'approved';
    } catch { /* ignore */ }
    return true;
  }
  // Legacy fallback: if there is no explicit super admin in DB, treat an active approved admin as super admin.
  const superExists = await User.exists({ role: 'Admin', isSuperAdmin: true });
  if (!superExists) {
    const approved = user.adminApprovalStatus !== 'pending' && user.adminApprovalStatus !== 'rejected' && user.status !== 'Suspended';
    return !!approved;
  }
  return false;
};

const toAdminRequest = (u) => ({
  id: u._id.toString(),
  name: u.fullName,
  email: u.email,
  status: u.adminApprovalStatus || 'pending',
  requestedAt: u.createdAt,
  approvedAt: u.adminApprovedAt || null,
});

export const getAdminRequests = async (req, res) => {
  try {
    const allowed = await isEffectiveSuperAdmin(req.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Only the Super Admin can view admin requests. Please sign in with the seeded Super Admin account.' });
    }
    const status = req.query.status || 'pending';
    const configured = String(process.env.ADMIN_EMAIL || 'admin@campusmatrix.com').toLowerCase().trim();
    const filter = {
      role: 'Admin',
      isSuperAdmin: { $ne: true },
      _id: { $ne: req.user._id }
    };
    if (configured) filter.email = { $ne: configured };

    if (status === 'pending') {
      // Include legacy/broken-schema docs where approval field is missing.
      filter.$or = [
        { adminApprovalStatus: 'pending' },
        { adminApprovalStatus: { $exists: false } },
        { adminApprovalStatus: null }
      ];
    } else if (status !== 'all') {
      filter.adminApprovalStatus = status;
    }
    const admins = await User.find(filter).select(SAFE_USER).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: admins.map(toAdminRequest) });
  } catch (error) {
    handleError(res, error);
  }
};

export const approveAdminRequest = async (req, res) => {
  try {
    const allowed = await isEffectiveSuperAdmin(req.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Only the Super Admin can approve admin requests. Please sign in with the seeded Super Admin account.' });
    }
    const admin = await User.findOne({ _id: req.params.id, role: 'Admin', isSuperAdmin: { $ne: true } });
    if (!admin) return res.status(404).json({ success: false, message: 'Admin request not found' });

    admin.adminApprovalStatus = 'approved';
    admin.status = 'Active';
    admin.adminApprovedAt = new Date();
    admin.adminApprovedBy = req.user._id;
    await admin.save();

    // The request has been handled, so clear the Super Admin's actionable request cards.
    await Notification.deleteMany({
      'meta.kind': 'admin-request',
      'meta.adminId': admin._id.toString()
    }).catch(() => {});

    await Notification.create({
      title: 'Admin account approved',
      desc: 'Your admin account has been approved by the Super Admin. You can now sign in to the Admin Portal.',
      time: 'Just now',
      type: 'System',
      read: false,
      userId: admin._id,
      meta: { kind: 'admin-approval', status: 'approved' }
    }).catch(() => {});

    await logSystemEvent({
      type: 'success',
      title: 'Admin request approved',
      message: `${admin.fullName} (${admin.email}) approved by Super Admin`,
      createdBy: req.user?._id
    });

    res.status(200).json({ success: true, message: 'Admin request approved', data: toAdminRequest(admin) });
  } catch (error) {
    handleError(res, error);
  }
};

export const rejectAdminRequest = async (req, res) => {
  try {
    const allowed = await isEffectiveSuperAdmin(req.user);
    if (!allowed) {
      return res.status(403).json({ success: false, message: 'Only the Super Admin can reject admin requests. Please sign in with the seeded Super Admin account.' });
    }
    const admin = await User.findOne({ _id: req.params.id, role: 'Admin', isSuperAdmin: { $ne: true } });
    if (!admin) return res.status(404).json({ success: false, message: 'Admin request not found' });

    admin.adminApprovalStatus = 'rejected';
    admin.status = 'Suspended';
    await admin.save();

    await Notification.deleteMany({
      'meta.kind': 'admin-request',
      'meta.adminId': admin._id.toString()
    }).catch(() => {});

    await Notification.create({
      title: 'Admin account request rejected',
      desc: 'Your admin account request was rejected by the Super Admin. Please contact the administrator for details.',
      time: 'Just now',
      type: 'Alert',
      read: false,
      userId: admin._id,
      meta: { kind: 'admin-approval', status: 'rejected' }
    }).catch(() => {});

    await logSystemEvent({
      type: 'warning',
      title: 'Admin request rejected',
      message: `${admin.fullName} (${admin.email}) rejected by Super Admin`,
      createdBy: req.user?._id
    });

    res.status(200).json({ success: true, message: 'Admin request rejected', data: toAdminRequest(admin) });
  } catch (error) {
    handleError(res, error);
  }
};

