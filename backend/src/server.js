import 'dotenv/config';
import app from './app.js';
import connectDB from './config/db.js';

connectDB().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});

const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
