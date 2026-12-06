import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  try {
    let token;

    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer ')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, no token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = await User.findById(decoded.id).select(
      '-password -resetPasswordToken -resetPasswordExpire'
    );

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    // Revoke access immediately for suspended accounts instead of waiting for the JWT to expire.
    if (req.user.status === 'Suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact support.'
      });
    }

    // Admin accounts must be approved by the Super Admin before they can use admin APIs.
    if (
      req.user.role === 'Admin' &&
      (req.user.adminApprovalStatus === 'pending' || req.user.adminApprovalStatus === 'rejected')
    ) {
      return res.status(403).json({
        success: false,
        message: req.user.adminApprovalStatus === 'pending'
          ? 'Your admin account is pending Super Admin approval.'
          : 'Your admin account request was rejected. Please contact the Super Admin.'
      });
    }

    next();
  } catch (error) {
    console.error('AUTH MIDDLEWARE ERROR:', error.message);

    return res.status(401).json({
      success: false,
      message: 'Not authorized, token failed'
    });
  }
};

export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized'
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Role '${req.user.role}' is not allowed`
      });
    }

    next();
  };
};