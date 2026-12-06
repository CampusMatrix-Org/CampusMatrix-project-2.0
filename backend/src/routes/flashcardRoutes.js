import express from 'express';
import { getFlashcards, saveFlashcards, updateFlashcard, deleteFlashcard } from '../controllers/aiController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getFlashcards)
  .post(protect, saveFlashcards);

router.route('/:id')
  .put(protect, updateFlashcard)
  .delete(protect, deleteFlashcard);

export default router;