import app from '../src/app.js';
import connectDB from '../src/config/db.js';

// Vercel invokes this function for every API request. Express apps are valid
// Node request handlers, so we can pass the request/response straight through
// (no adapter needed). The database connection is cached inside connectDB().
export default async function handler(req, res) {
  try {
    await connectDB();
  } catch (error) {
    console.error('Database connection failed:', error.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ success: false, message: 'Database unavailable' }));
    return;
  }

  return app(req, res);
}
