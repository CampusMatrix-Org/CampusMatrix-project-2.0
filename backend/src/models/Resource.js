import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema({
  title: { type: String, required: true },
  type: { type: String, default: 'pdf' },
  uploader: { type: String, default: 'Admin' },
  date: { 
    type: String, 
    default: () => new Date().toISOString().split('T')[0] 
  },
  status: { 
    type: String, 
    enum: ['Pending', 'Approved', 'Rejected'], 
    default: 'Approved' 
  },
  rejectionReason: { type: String, default: '' },
  size: { type: String, default: '1.5 MB' },
  fileUrl: { type: String, default: '' },
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    default: null
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, { timestamps: true });

const Resource = mongoose.model('Resource', resourceSchema);
export default Resource;
