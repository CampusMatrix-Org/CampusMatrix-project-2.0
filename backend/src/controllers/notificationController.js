import Notification from '../models/Notification.js';
import Task from '../models/Task.js';

/**
 * @desc    Get user notifications
 * @route   GET /api/v1/notifications
 */
export const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    let notifications = await Notification.find({ userId }).sort({ createdAt: -1 });

    // Seed realistic initial notifications if none exist
    if (notifications.length === 0) {
      notifications = await Notification.create([
        {
          title: "System Performance Optimal",
          desc: "All campus learning resources and cloud sync endpoints are operating smoothly.",
          time: "Just now",
          type: "System",
          read: false,
          userId
        },
        {
          title: "Assignment Due Soon",
          desc: "Your upcoming coursework task is approaching its deadline within 48 hours.",
          time: "2 hours ago",
          type: "Alert",
          read: false,
          userId
        },
        {
          title: "New Lecture Materials Available",
          desc: "Updated notes and slides have been synced to your personal study dashboard.",
          time: "5 hours ago",
          type: "Academic",
          read: false,
          userId
        },
        {
          title: "Study Group Activity",
          desc: "Peer collaboration session scheduled for this weekend.",
          time: "Yesterday",
          type: "User Activity",
          read: true,
          userId
        }
      ]);
    }

    const formatted = notifications.map(n => ({
      id: n._id.toString(),
      _id: n._id.toString(),
      title: n.title,
      desc: n.desc,
      time: n.time || 'Recently',
      type: n.type || 'System',
      read: !!n.read,
      isRead: !!n.read,
      createdAt: n.createdAt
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
    const { title, desc, type, time } = req.body;

    if (!title || !desc) {
      return res.status(400).json({ success: false, message: 'Title and description are required' });
    }

    const notification = await Notification.create({
      title,
      desc,
      type: type || 'System',
      time: time || 'Just now',
      read: false,
      userId
    });

    res.status(201).json({
      id: notification._id.toString(),
      title: notification.title,
      desc: notification.desc,
      type: notification.type,
      time: notification.time,
      read: false,
      isRead: false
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