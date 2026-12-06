import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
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

// dotenv is intentionally NOT loaded here so this module can be reused by a
// serverless entry point. `src/server.js` loads the local .env before importing
// the app, and hosted environments inject variables directly.
const app = express();

// Trust the first proxy (Render/Heroku/Nginx/Vercel) so rate limiting and
// client IPs are resolved correctly in production.
app.set('trust proxy', 1);

// Security HTTP headers (allow cross-origin resource loading & framing for /uploads previews from frontend)
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
  xFrameOptions: false
}));

// CORS - restrict to configured origins in production. When CORS_ORIGIN is
// empty (local development), all origins are allowed.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow same-origin/non-browser requests (no Origin header) and unconfigured dev mode.
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true
}));

// Body parser
app.use(express.json({ limit: '25mb' }));

// NoSQL injection sanitization
app.use(sanitizeInputs);

// General API rate limiter
app.use('/api/v1', apiLimiter);

// Static uploads (local disk first, then MongoDB UploadedFile fallback for
// cross-machine previews). On serverless hosts the writable directory is
// temporary, so the MongoDB blob is the durable copy.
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

export default app;
