import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'path';
import connectDB from './config/db.js';
import SystemSetting from './models/SystemSetting.js';
import UploadedFile from './models/UploadedFile.js';
import { UPLOAD_DIR } from './middlewares/uploadMiddleware.js';

// Middlewares (dev)
import { sanitizeInputs } from './middlewares/validateMiddleware.js';
import { apiLimiter } from './middlewares/rateLimitMiddleware.js';
import { notFound, errorHandler } from './middlewares/errorMiddleware.js';

// Routes (dev)
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import libraryRoutes from './routes/libraryRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import flashcardRoutes from './routes/flashcardRoutes.js';

// Routes (Navindu)
import adminRoutes from './routes/adminRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import examRoutes from './routes/examRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import studySessionRoutes, { focusRouter } from './routes/studySessionRoutes.js';

dotenv.config();

const app = express();

// Behind a reverse proxy (Render/Railway/etc.) trust the first hop so rate limiting sees real client IPs
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security HTTP headers (allow cross-origin resource loading & framing for /uploads previews from frontend)
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
  xFrameOptions: false
}));

// CORS
app.use(cors());

// Body parser (Vercel rejects request bodies larger than ~4.5 MB)
app.use(express.json({ limit: process.env.VERCEL ? '4mb' : '25mb' }));

// NoSQL injection sanitization
app.use(sanitizeInputs);

// General API rate limiter
app.use('/api/v1', apiLimiter);

// Static uploads (local disk first, then MongoDB UploadedFile fallback for cross-machine previews)
app.use('/uploads', express.static(UPLOAD_DIR));
app.get('/uploads/:filename', async (req, res, next) => {
  try {
    const filename = path.basename(req.params.filename || '');
    const stored = await UploadedFile.findOne({ filename });
    if (!stored) return next();
    res.setHeader('Content-Type', stored.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(filename)}"`);
    return res.send(stored.data);
  } catch (err) {
    return next(err);
  }
});

// Connect Database (non-blocking; requests wait for the connection below)
connectDB().catch((error) => {
  console.error('Initial MongoDB connection failed:', error.message);
});

// Fail fast when the database is unreachable instead of letting queries buffer for 10s
const DB_INDEPENDENT_PATHS = new Set(['/health', '/system/maintenance']);
app.use('/api/v1', async (req, res, next) => {
  if (DB_INDEPENDENT_PATHS.has(req.path)) {
    return next();
  }

  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('Database connection failed:', error.message);
    res.status(503).json({
      success: false,
      message: 'Database connection unavailable. Please try again shortly.'
    });
  }
});

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);

app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/exams', examRoutes);
app.use('/api/v1/calendar', calendarRoutes);
app.use('/api/v1/study-sessions', studySessionRoutes);
app.use('/api/v1/focus', focusRouter);          // Navindu: /focus/stats
app.use('/api/v1/admin', adminRoutes);

app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/flashcards', flashcardRoutes);
app.use('/api/v1/library', libraryRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/focus', analyticsRoutes);      // dev: focus (fallback)
app.use('/api/v1/notifications', notificationRoutes);

// Public maintenance status check
app.get('/api/v1/system/maintenance', async (req, res) => {
  try {
    const setting = await SystemSetting.findOne().select('maintenanceMode');
    res.status(200).json({
      success: true,
      maintenanceMode: Boolean(setting?.maintenanceMode)
    });
  } catch (error) {
    res.status(200).json({ success: true, maintenanceMode: false });
  }
});

// Health check
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'CampusMatrix API is running smoothly!'
  });
});

app.get('/', (req, res) => {
  res.send('CampusMatrix API is running...');
});

// 404 + central error handler
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});