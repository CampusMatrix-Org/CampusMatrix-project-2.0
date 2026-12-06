import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  // --- Auth & Basic Profile ---
  fullName: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true }, // Will be hashed later
  role: { type: String, enum: ['Student', 'Admin'], default: 'Student' },
  degree: { type: String },
  studentId: { type: String },
  bio: { type: String, default: '' },
  avatar: { type: String, default: '' },
  status: { type: String, enum: ['Active', 'Suspended', 'Inactive'], default: 'Active' },
  lastLogin: { type: Date },

  // --- Admin approval workflow ---
  isSuperAdmin: { type: Boolean, default: false },
  adminApprovalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
  adminApprovedAt: { type: Date, default: null },
  adminApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

  // --- Password Reset ---
  resetPasswordToken: { type: String },
  resetPasswordExpire: { type: Date },

  // --- User Preferences ---
  preferences: {
    theme: { 
      type: String, 
      enum: ['light', 'dark', 'system'], 
      default: 'system' 
    },
    language: { 
      type: String, 
      default: 'en' 
    },
    emailNotifications: { 
      type: Boolean, 
      default: true 
    },
    pushNotifications: { 
      type: Boolean, 
      default: true 
    }
  },

  // --- Focus & Dashboard Settings ---
  focusSettings: {
    focusTime: { type: Number, default: 25 },
    shortBreak: { type: Number, default: 5 }
  },
  storage: {
    usedGB: { type: Number, default: 0.0 },
    totalGB: { type: Number, default: 10.0 }
  },
  
  // --- Dashboard Widgets ---
  schedule: [{
    time: String,
    title: String,
    location: String,
    color: String
  }],
  semesterGoals: [{
    title: String,
    progress: String,
    color: String
  }],
  yearlyGoals: [{
    title: String,
    progress: String,
    color: String
  }],

  // --- Current Semester (drives the dashboard countdown) ---
  semester: {
    name: { type: String, default: 'Spring 2026' },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null }
  },
  currentGpa: { type: Number, default: 0.0 },
  totalCredits: { type: Number, default: 0 }

}, { timestamps: true }); // Automatically adds createdAt and updatedAt

const User = mongoose.model('User', userSchema);
export default User;
