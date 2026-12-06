import mongoose from 'mongoose';

const systemSettingSchema = new mongoose.Schema(
  {
    maintenanceMode: {
      type: Boolean,
      default: false
    },
    twoFactorAuth: {
      type: Boolean,
      default: false
    },
    dailyApiLimit: {
      type: Number,
      default: 1000000
    },
    tokensUsed: {
      type: Number,
      default: 0
    },
    geminiApiKey: {
      type: String,
      default: '',
      select: false
    },
    geminiApiKeyMasked: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);
export default SystemSetting;