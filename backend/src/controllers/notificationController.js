import mongoose from 'mongoose';
import Notification from '../models/Notification.js';

/**
 * @desc    Get user notifications
 * @route   GET /api/v1/notifications
 */
export const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const notifications = await Notification.find({ userId }).sort({ createdAt: -1 });

    const formatted = notifications.map(n => ({
      id: n._id.toString(),
      _id: n._id.toString(),
      title: n.title,
      desc: n.desc,
      time: n.time || 'Recently',
      type: n.type || 'System',
      read: !!n.read,
      isRead: !!n.read,
      createdAt: n.createdAt,
      meta: n.meta || {}
    }));

    res.status(200).json(formatted);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Create a new notification
 * @route   POST /api/v1/notifications
 */
export const createNotification = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { title, desc, type, time, meta } = req.body;

    if (!title || !desc) {
      return res.status(400).json({ success: false, message: 'Title and description are required' });
    }

    const notification = await Notification.create({
      title,
      desc,
      type: type || 'System',
      time: time || 'Just now',
      read: false,
      meta: meta && typeof meta === 'object' ? meta : {},
      userId
    });

    res.status(201).json({
      id: notification._id.toString(),
      title: notification.title,
      desc: notification.desc,
      type: notification.type,
      time: notification.time,
      read: false,
      isRead: false,
      meta: notification.meta || {}
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Mark all user notifications as read
 * @route   PUT /api/v1/notifications/read-all
 */
export const markAllNotificationsRead = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    await Notification.updateMany({ userId }, { $set: { read: true } });
    res.status(200).json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update notification (e.g., mark as read)
 * @route   PUT /api/v1/notifications/:id
 */
export const updateNotification = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID' });
    }
    const userId = req.user.id || req.user._id;
    const { read, isRead } = req.body;
    const readStatus = isRead !== undefined ? isRead : (read !== undefined ? read : true);

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId },
      { $set: { read: readStatus } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Notification updated successfully',
      data: {
        id: notification._id.toString(),
        read: notification.read
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Delete notification
 * @route   DELETE /api/v1/notifications/:id
 */
export const deleteNotification = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid notification ID' });
    }
    const userId = req.user.id || req.user._id;
    const notification = await Notification.findOneAndDelete({ _id: req.params.id, userId });

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.status(200).json({ success: true, message: 'Notification deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};