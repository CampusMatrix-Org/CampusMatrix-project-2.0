import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import crypto from 'crypto';
import { sendEmail, getPasswordResetTemplate } from '../utils/sendEmail.js';
import { logSystemEvent } from '../utils/systemLog.js';
import Notification from '../models/Notification.js';

// Register User

export const registerUser = async (req, res) => {
  try {
    const { fullName, email, password, degree, role } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'fullName, email and password are required'
      });
    }

    // SECURITY: the public register endpoint is for students only. Admin
    // accounts must be provisioned by an existing administrator or by running
    // the seed script (backend/src/scripts/seedAdmin.js). Never trust a role
    // supplied by the client.
    if (role && String(role).trim().toLowerCase() === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot be self-registered. Please contact your system administrator.'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      degree,
      role: 'Student'
    });

    await logSystemEvent({
      type: 'success',
      title: 'New student registered',
      message: `${user.fullName} (${user.email})`,
      createdBy: user._id
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('REGISTER ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// Login User

export const loginUser = async (req, res) => {
  try {
    const { email, password, rememberMe, portal } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'email and password are required'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.status === 'Suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account is suspended'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      await logSystemEvent({
        type: 'warning',
        title: 'Failed login attempt',
        message: `Invalid password attempt for ${email}`
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (portal === 'Student' && user.role !== 'Student') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin accounts cannot sign in to the Student Portal.'
      });
    }

    if (portal === 'Admin' && user.role !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. This portal is for administrators only.'
      });
    }

    // Admin approval must be enforced regardless of whether a portal was supplied,
    // otherwise a pending admin could mint a token by omitting `portal`.
    if (user.role === 'Admin') {
      if (user.adminApprovalStatus === 'pending') {
        return res.status(403).json({
          success: false,
          message: 'Your admin account is pending Super Admin approval.'
        });
      }
      if (user.adminApprovalStatus === 'rejected') {
        return res.status(403).json({
          success: false,
          message: 'Your admin account request was rejected. Please contact the Super Admin.'
        });
      }
    }

    const expiresIn = rememberMe ? '30d' : process.env.JWT_EXPIRE || '7d';

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role,
        email: user.email
      },
      process.env.JWT_SECRET,
      { expiresIn }
    );

    // Track user's last login timestamp
    user.lastLogin = new Date();
    await user.save();

    res.status(200).json({
      success: true,
      token,
      message: 'Login successful',
      data: {
        token,
        role: user.role,
        fullName: user.fullName,
        email: user.email,
        degree: user.degree,
        avatar: user.avatar
      }
    });
  } catch (error) {
    console.error('LOGIN ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

export const getMe = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      message: 'Protected route accessed successfully',
      data: req.user
    });
  } catch (error) {
    console.error('GET ME ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

export const adminOnly = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome Admin',
    data: req.user
  });
};

export const studentOnly = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome Student',
    data: req.user
  });
};

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    const isProduction = process.env.NODE_ENV === 'production';

    if (!user) {
      // Do not reveal whether an account exists (prevents account enumeration).
      return res.status(200).json({
        success: true,
        message: 'If an account exists with that email, a password reset link has been sent.'
      });
    }

    // Generate raw reset token
    const resetToken = crypto.randomBytes(32).toString('hex');

    // Hash token before saving to DB
    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes

    await user.save();

    // Construct frontend reset password URL
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const resetUrl = `${clientUrl}/reset-password?token=${resetToken}`;

    // Send email using branded HTML template
    let emailSent = false;
    try {
      const html = getPasswordResetTemplate({ name: user.fullName, resetUrl });
      await sendEmail({
        to: user.email,
        subject: 'Reset Your CampusMatrix Password',
        html,
        text: `Reset your CampusMatrix password using this link: ${resetUrl} (Valid for 10 minutes)`
      });
      emailSent = true;
    } catch (err) {
      console.warn('Email dispatch warning (SMTP might not be configured):', err.message);
    }

    const responsePayload = {
      success: true,
      message: 'If an account exists with that email, a password reset link has been sent.'
    };

    // Only expose the reset link/token outside production (local development convenience).
    if (!isProduction) {
      responsePayload.resetUrl = resetUrl;
      responsePayload.devResetToken = resetToken;
    }

    res.status(200).json(responsePayload);
  } catch (error) {
    console.error('FORGOT PASSWORD ERROR:', error);

    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'token and newPassword are required'
      });
    }

    // Hash incoming token to compare with DB value
    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token'
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);

    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    console.error('RESET PASSWORD ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// Change Password for authenticated user (FR.03 Manage Account)
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    console.error('CHANGE PASSWORD ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};



// Admin registration request (requires Super Admin approval)
export const registerAdminRequest = async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, message: 'fullName, email and password are required' });
    }

    const existingUser = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'User already exists with this email' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const admin = await User.create({
      fullName: String(fullName).trim(),
      email: String(email).toLowerCase().trim(),
      password: hashedPassword,
      role: 'Admin',
      status: 'Active',
      isSuperAdmin: false,
      adminApprovalStatus: 'pending'
    });

    let superAdmins = await User.find({ role: 'Admin', isSuperAdmin: true, status: 'Active' }).select('_id fullName email');
    // Fallback for legacy DBs where super admin flag wasn't set
    if (superAdmins.length === 0) {
      const adminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
      const fallbackFilter = { role: 'Admin', status: 'Active', adminApprovalStatus: 'approved' };
      if (adminEmail) fallbackFilter.email = adminEmail;
      superAdmins = await User.find(fallbackFilter).select('_id fullName email');
    }
    // Final fallback: notify any active approved admin
    if (superAdmins.length === 0) {
      superAdmins = await User.find({ role: 'Admin', status: 'Active', adminApprovalStatus: 'approved' }).select('_id fullName email');
    }
    if (superAdmins.length > 0) {
      await Notification.insertMany(superAdmins.map(sa => ({
        title: 'New admin access request',
        desc: `${admin.fullName} (${admin.email}) requested admin access. Review and approve or reject this request.`,
        time: 'Just now',
        type: 'Alert',
        read: false,
        userId: sa._id,
        meta: { kind: 'admin-request', adminId: admin._id.toString(), email: admin.email, name: admin.fullName }
      }))).catch(() => {});
    }

    await logSystemEvent({
      type: 'warning',
      title: 'Admin access requested',
      message: `${admin.fullName} (${admin.email}) requested admin access (pending approval)`,
      createdBy: admin._id
    });

    res.status(201).json({
      success: true,
      message: 'Admin request submitted. A Super Admin must approve your account before you can sign in.'
    });
  } catch (error) {
    console.error('ADMIN REGISTER REQUEST ERROR:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
