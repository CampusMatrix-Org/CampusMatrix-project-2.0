import express from 'express';
import {
  getNotifications,
  createNotification,
  markAllNotificationsRead,
  updateNotification,
  deleteNotification
} from '../controllers/notificationController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getNotifications)
  .post(protect, createNotification);

router.put('/read-all', protect, markAllNotificationsRead);

router.route('/:id')
  .put(protect, updateNotification)
  .delete(protect, deleteNotification);

export default router;