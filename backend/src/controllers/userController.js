import User from '../models/User.js';

// GET /users/me/preferences
export const getMyPreferences = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('preferences');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.status(200).json(user.preferences);
  } catch (error) {
    console.error('GET PREFERENCES ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// PUT /users/me/preferences
export const updateMyPreferences = async (req, res) => {
  try {
    const { theme, language, emailNotifications, pushNotifications } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (!user.preferences) {
      user.preferences = {};
    }

    if (theme !== undefined) {
      user.preferences.theme = theme;
    }

    if (language !== undefined) {
      user.preferences.language = language;
    }

    if (emailNotifications !== undefined) {
      user.preferences.emailNotifications = emailNotifications;
    }

    if (pushNotifications !== undefined) {
      user.preferences.pushNotifications = pushNotifications;
    }

    await user.save();

    res.status(200).json({
      theme: user.preferences.theme,
      language: user.preferences.language,
      emailNotifications: user.preferences.emailNotifications,
      pushNotifications: user.preferences.pushNotifications
    });
  } catch (error) {
    console.error('UPDATE PREFERENCES ERROR:', error);

    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

// PUT /users/me
export const updateMyProfile = async (req, res) => {
  try {
    const { fullName, degree, bio, avatar, currentGpa, totalCredits, semesterGoals, yearlyGoals } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (fullName && fullName.trim()) {
      user.fullName = fullName.trim();
    }
    if (degree !== undefined) {
      user.degree = degree.trim();
    }
    if (bio !== undefined) {
      user.bio = bio.trim();
    }
    if (avatar !== undefined) {
      user.avatar = avatar;
    }
    if (currentGpa !== undefined && !isNaN(Number(currentGpa))) {
      user.currentGpa = Math.max(0, Math.min(4.0, Number(currentGpa)));
    }
    if (totalCredits !== undefined && !isNaN(Number(totalCredits))) {
      user.totalCredits = Math.max(0, Number(totalCredits));
    }
    if (Array.isArray(semesterGoals)) {
      user.semesterGoals = semesterGoals;
    }
    if (Array.isArray(yearlyGoals)) {
      user.yearlyGoals = yearlyGoals;
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        _id: user._id,
        fullName: user.fullName,
        email: user.email,
        degree: user.degree,
        bio: user.bio,
        avatar: user.avatar,
        role: user.role,
        currentGpa: user.currentGpa,
        totalCredits: user.totalCredits,
        semesterGoals: user.semesterGoals,
        yearlyGoals: user.yearlyGoals
      }
    });
  } catch (error) {
    console.error('UPDATE PROFILE ERROR:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};