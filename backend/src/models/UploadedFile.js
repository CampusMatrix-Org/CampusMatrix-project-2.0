import mongoose from 'mongoose';

const uploadedFileSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    mimeType: {
      type: String,
      default: 'application/octet-stream'
    },
    data: {
      type: Buffer,
      required: true
    }
  },
  { timestamps: true }
);

const UploadedFile = mongoose.model('UploadedFile', uploadedFileSchema);
export default UploadedFile;
