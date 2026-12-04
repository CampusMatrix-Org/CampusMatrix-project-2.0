import fs from 'fs';
import mongoose from 'mongoose';
import Folder from '../models/Folder.js';
import Document from '../models/Document.js';
import Resource from '../models/Resource.js';
import UploadedFile from '../models/UploadedFile.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { logSystemEvent } from '../utils/systemLog.js';
import { decodeOriginalName } from '../middlewares/uploadMiddleware.js';

// --- FOLDERS ---

const parseDocSizeBytes = (sizeStr) => {
  const match = String(sizeStr || '').trim().match(/^([\d.]+)\s*(KB|MB|GB|B)?$/i);
  if (!match) return 0;
  const val = parseFloat(match[1]) || 0;
  const unit = (match[2] || 'B').toUpperCase();
  if (unit === 'GB') return val * 1024 * 1024 * 1024;
  if (unit === 'MB') return val * 1024 * 1024;
  if (unit === 'KB') return val * 1024;
  return val;
};

const formatBytes = (bytes) => {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 0.1) return `${mb.toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
};

export const getFolders = async (req, res) => {
  try {
    const [folders, docs] = await Promise.all([
      Folder.find({ userId: req.user.id }).sort({ createdAt: -1 }),
      Document.find({ userId: req.user.id, folderId: { $ne: null } }).select('folderId size')
    ]);

    const statsByFolder = new Map();
    for (const doc of docs) {
      const fId = doc.folderId?.toString();
      if (!fId) continue;
      const prev = statsByFolder.get(fId) || { count: 0, bytes: 0 };
      prev.count += 1;
      prev.bytes += parseDocSizeBytes(doc.size);
      statsByFolder.set(fId, prev);
    }

    const formatted = folders.map(f => {
      const stats = statsByFolder.get(f._id.toString());
      return {
        id: f._id.toString(),
        name: f.name,
        files: stats ? stats.count : (f.filesCount || 0),
        size: stats ? formatBytes(stats.bytes) : (f.size || '0 MB')
      };
    });
    res.status(200).json(formatted);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createFolder = async (req, res) => {
  try {
    const trimmedName = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!trimmedName) {
      return res.status(400).json({ success: false, message: 'Folder name is required' });
    }

    const folder = await Folder.create({
      name: trimmedName,
      userId: req.user.id
    });

    res.status(201).json({
      id: folder._id.toString(),
      name: folder.name,
      files: folder.filesCount || 0,
      size: folder.size || '0 MB'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteFolder = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid folder ID' });
    }
    const deleted = await Folder.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Folder not found' });
    }
    await Document.updateMany(
      { folderId: req.params.id, userId: req.user.id },
      { $set: { folderId: null } }
    );
    res.status(200).json({ success: true, message: 'Folder deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// --- DOCUMENTS ---

const normalizeFileUrl = (raw) => {
  if (!raw) return '';
  const slashed = String(raw).replace(/\\/g, '/');
  return slashed.startsWith('/') ? slashed : `/${slashed}`;
};

export const getDocuments = async (req, res) => {
  try {
    const docs = await Document.find({ userId: req.user.id });
    const formatted = docs.map(d => ({
      id: d._id,
      name: d.name,
      size: d.size,
      modified: (d.updatedAt || d.createdAt || new Date()).toISOString().split('T')[0],
      owner: d.owner,
      type: d.type,
      folderId: d.folderId ? d.folderId.toString() : null,
      fileUrl: normalizeFileUrl(d.fileUrl)
    }));
    res.status(200).json(formatted);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteDocument = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid document ID' });
    }
    const deleted = await Document.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Document not found' });
    }
    res.status(200).json({ success: true, message: 'Document deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a file' });
    }

    const sizeInMB = (req.file.size / (1024 * 1024)).toFixed(2);
    const formattedSize = Number(sizeInMB) > 0.1 ? `${sizeInMB} MB` : `${(req.file.size / 1024).toFixed(1)} KB`;

    const originalName = decodeOriginalName(req.file.originalname);
    // memoryStorage (serverless) has no filename on disk, so generate one
    const storedFilename = req.file.filename || `${Date.now()}-${originalName.replace(/[\\/]/g, "_")}`;

    let docType = 'other';
    const ext = originalName.split('.').pop().toLowerCase();
    if (['jpg', 'jpeg', 'png'].includes(ext)) {
      docType = 'image';
    } else if (['doc', 'docx'].includes(ext)) {
      docType = 'word';
    } else if (['ppt', 'pptx'].includes(ext)) {
      docType = 'powerpoint';
    } else if (ext === 'pdf') {
      docType = 'pdf';
    }

    const validFolderId = req.body.folderId && mongoose.Types.ObjectId.isValid(req.body.folderId)
      ? req.body.folderId
      : null;

    // Persist file binary in MongoDB so cross-machine Admin moderation & previews work reliably
    try {
      const fileBuffer = req.file.buffer || (req.file.path ? fs.readFileSync(req.file.path) : null);
      if (fileBuffer) {
        await UploadedFile.findOneAndUpdate(
          { filename: storedFilename },
          { filename: storedFilename, mimeType: req.file.mimetype || 'application/octet-stream', data: fileBuffer },
          { upsert: true }
        );
      }
    } catch (blobErr) {
      console.warn('Could not store file blob in MongoDB:', blobErr.message);
    }

    const doc = await Document.create({
      name: req.body.name || originalName,
      fileUrl: `/uploads/${storedFilename}`,
      size: formattedSize,
      owner: req.user?.fullName || 'You',
      type: docType,
      status: 'Approved',
      userId: req.user.id,
      folderId: validFolderId
    });

    await Resource.create({
      title: doc.name,
      type: docType,
      uploader: req.user?.fullName || 'Student',
      date: new Date().toISOString().split('T')[0],
      status: 'Approved',
      size: formattedSize,
      fileUrl: doc.fileUrl,
      documentId: doc._id,
      userId: req.user.id
    });

    await logSystemEvent({
      type: 'info',
      title: 'New resource uploaded',
      message: `${doc.name} uploaded by ${req.user?.fullName || 'Student'}`,
      createdBy: req.user?._id
    });

    const admins = await User.find({ role: 'Admin' }).select('_id');
    if (admins.length > 0) {
      await Notification.insertMany(
        admins.map(a => ({
          title: 'New Resource Uploaded',
          desc: `${req.user?.fullName || 'A student'} uploaded "${doc.name}".`,
          time: 'Just now',
          type: 'Academic',
          read: false,
          userId: a._id
        }))
      ).catch(() => {});
    }

    if (validFolderId) {
      await Folder.findOneAndUpdate(
        { _id: validFolderId, userId: req.user.id },
        { $inc: { filesCount: 1 } }
      );
    }

    res.status(201).json({
      id: doc._id,
      name: doc.name,
      size: doc.size,
      modified: doc.updatedAt ? doc.updatedAt.toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      owner: doc.owner,
      type: doc.type,
      folderId: doc.folderId ? doc.folderId.toString() : null,
      fileUrl: doc.fileUrl
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};