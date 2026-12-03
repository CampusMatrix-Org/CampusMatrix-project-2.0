import Analytics from '../models/Analytics.js';
import Task from '../models/Task.js';
import StudySession from '../models/StudySession.js';
import User from '../models/User.js';

/**
 * @desc    Get user dashboard stats
 * @route   GET /api/v1/dashboard/me
 */
export const getDashboardStats = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    let stats = await Analytics.findOne({ userId });
    const user = await User.findById(userId);

    const pendingAssignments = await Task.countDocuments({
      userId,
      status: { $ne: 'completed' }
    });

    const userGpa = typeof user?.currentGpa === 'number' ? user.currentGpa : 0;
    const userCredits = typeof user?.totalCredits === 'number' ? user.totalCredits : 0;

    if (!stats) {
      stats = await Analytics.create({
        userId,
        gpa: userGpa,
        credits: userCredits,
        goals: Array.isArray(user?.semesterGoals) ? user.semesterGoals : []
      });
    }

    const goals = Array.isArray(user?.semesterGoals) && user.semesterGoals.length > 0
      ? user.semesterGoals
      : [];
    const yearlyGoals = Array.isArray(user?.yearlyGoals) && user.yearlyGoals.length > 0
      ? user.yearlyGoals
      : [];

    const semester = {
      name: user?.semester?.name || 'Spring 2026',
      startDate: user?.semester?.startDate || null,
      endDate: user?.semester?.endDate || null
    };

    res.status(200).json({
      gpa: userGpa,
      credits: userCredits,
      pendingAssignments,
      goals,
      yearlyGoals,
      semester
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get user academic analytics
 * @route   GET /api/v1/analytics/me
 */
export const getAnalytics = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const [existingStats, user, deadlines, sessions, tasks] = await Promise.all([
      Analytics.findOne({ userId }),
      User.findById(userId),
      Task.countDocuments({ userId, status: { $ne: 'completed' } }),
      StudySession.find({ userId, completed: true }).select('mode durationMinutes'),
      Task.find({ userId }).select('type status')
    ]);

    const userGpa = typeof user?.currentGpa === 'number' ? user.currentGpa : 0;
    const userCredits = typeof user?.totalCredits === 'number' ? user.totalCredits : 0;

    let stats = existingStats;
    if (!stats) {
      stats = await Analytics.create({
        userId,
        gpa: userGpa,
        credits: userCredits,
        gpaTrend: [],
        studyDistribution: [],
        strengthsWeaknesses: []
      });
    }

    // Build real studyDistribution from StudySessions (or Task types if no sessions yet)
    let studyDistribution = stats.studyDistribution || [];
    if (sessions.length > 0) {
      const modeTotals = { focus: 0, 'short-break': 0, 'long-break': 0 };
      for (const s of sessions) {
        modeTotals[s.mode] = (modeTotals[s.mode] || 0) + (s.durationMinutes || 0);
      }
      studyDistribution = [
        { name: 'Focus', hours: Number((modeTotals.focus / 60).toFixed(1)) },
        { name: 'Short Break', hours: Number((modeTotals['short-break'] / 60).toFixed(1)) },
        { name: 'Long Break', hours: Number((modeTotals['long-break'] / 60).toFixed(1)) }
      ].filter(item => item.hours > 0);
    } else if (tasks.length > 0 && studyDistribution.length === 0) {
      const counts = { task: 0, exam: 0, lecture: 0 };
      for (const t of tasks) counts[t.type || 'task'] = (counts[t.type || 'task'] || 0) + 1;
      studyDistribution = [
        { name: 'Tasks', hours: counts.task },
        { name: 'Exams', hours: counts.exam },
        { name: 'Lectures', hours: counts.lecture }
      ].filter(item => item.hours > 0);
    }

    res.status(200).json({
      overallGpa: userGpa,
      totalCredits: userCredits,
      gpaTrend: stats.gpaTrend || [],
      studyDistribution,
      strengthsWeaknesses: stats.strengthsWeaknesses || [],
      workload: {
        deadlines,
        intensity: deadlines > 5 ? "Heavy" : deadlines > 2 ? "Moderate" : "Light",
        difficulty: "Medium"
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get focus timer stats
 * @route   GET /api/v1/focus/stats
 */
export const getFocusStats = async (req, res) => {
  try {
    const stats = await Analytics.findOne({ userId: req.user.id });

    res.status(200).json({
      totalFocused: stats?.totalFocusedHours || "0m",
      sessionsToday: stats?.sessionsToday || 0,
      streakDays: stats?.streakDays || 0
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};