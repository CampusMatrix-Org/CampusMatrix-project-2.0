import mongoose from "mongoose";

let connectionPromise = null;

// Reset the cached connection when the driver drops it so the next request reconnects
mongoose.connection.on("disconnected", () => {
  connectionPromise = null;
});

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not set");
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 })
      .then((conn) => {
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        return conn.connection;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error(`Error: ${error.message}`);
        throw error;
      });
  }

  return connectionPromise;
};

export default connectDB;
