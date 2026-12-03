import SystemLog from '../models/SystemLog.js';

/**
 * Persists an audit/system log entry without throwing on non-critical logging failures.
 */
export const logSystemEvent = async ({ type = 'info', title, message = '', createdBy = null }) => {
  try {
    if (!title) return null;
    return await SystemLog.create({ type, title, message, createdBy });
  } catch (err) {
    console.warn('SystemLog write skipped:', err.message);
    return null;
  }
};
