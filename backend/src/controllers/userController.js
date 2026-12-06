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
    const { fullName, degree, bio, avatar, currentGpa, totalCredits, semesterGoals, yearlyGoals, semester } = req.body;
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

    // Semester window used by the dashboard countdown
    if (semester && typeof semester === 'object') {
      if (!user.semester) {
        user.semester = { name: 'Spring 2026', startDate: null, endDate: null };
      }

      if (typeof semester.name === 'string' && semester.name.trim()) {
        user.semester.name = semester.name.trim();
      }

      const parseSemesterDate = (value) => {
        if (value === null || value === '') return null;
        if (value === undefined) return undefined;
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? undefined : parsed;
      };

      const nextStart = parseSemesterDate(semester.startDate);
      const nextEnd = parseSemesterDate(semester.endDate);

      if (nextStart === undefined || nextEnd === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Semester start and end must be valid dates'
        });
      }

      const finalStart = nextStart !== undefined ? nextStart : user.semester.startDate;
      const finalEnd = nextEnd !== undefined ? nextEnd : user.semester.endDate;

      if (finalStart && finalEnd && new Date(finalStart) >= new Date(finalEnd)) {
        return res.status(400).json({
          success: false,
          message: 'Semester start date must be before the end date'
        });
      }

      user.semester.startDate = finalStart;
      user.semester.endDate = finalEnd;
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
        yearlyGoals: user.yearlyGoals,
        semester: user.semester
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