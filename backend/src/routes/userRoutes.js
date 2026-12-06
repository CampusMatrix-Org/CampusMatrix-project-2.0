import express from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { getMyPreferences, updateMyPreferences, updateMyProfile } from '../controllers/userController.js';

const router = express.Router();

router.route('/me')
  .put(protect, updateMyProfile);

router.route('/me/preferences')
  .get(protect, getMyPreferences)
  .put(protect, updateMyPreferences);

export default router;