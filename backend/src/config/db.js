import mongoose from "mongoose";

// Cache the connection across invocations. This keeps local development fast
// and avoids opening a new MongoDB connection on every serverless (Vercel)
// request, which would quickly exhaust the Atlas connection limit.
let cached = globalThis.__campusMatrixMongo;
if (!cached) {
  cached = globalThis.__campusMatrixMongo = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const uri = process.env.MONGO_URI;
    if (!uri) throw new Error('MONGO_URI is not set');

    cached.promise = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 15000,
    });
  }

  try {
    cached.conn = await cached.promise;
    console.log(`MongoDB Connected: ${cached.conn.connection.host}`);
    return cached.conn;
  } catch (error) {
    // Allow the next request to retry after a cold-start connection failure.
    cached.promise = null;
    console.error(`Error: ${error.message}`);
    throw error;
  }
};

export default connectDB;
