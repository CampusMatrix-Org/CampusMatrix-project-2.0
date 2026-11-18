import Analytics from '../models/Analytics.js';
import Task from '../models/Task.js';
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

    if (!stats) {
      stats = await Analytics.create({
        userId,
        gpa: user?.currentGpa || 3.65,
        credits: user?.totalCredits || 18,
        goals: (user?.semesterGoals && user.semesterGoals.length > 0) ? user.semesterGoals : [
          { title: "Complete Software Architecture", progress: "80%", color: "#3B82F6" },
          { title: "Review Network Security", progress: "50%", color: "#10B981" }
        ]
      });
    }

    const goals = (user?.semesterGoals && user.semesterGoals.length > 0) ? user.semesterGoals : (stats.goals || []);
    const yearlyGoals = (user?.yearlyGoals && user.yearlyGoals.length > 0) ? user.yearlyGoals : [
      { title: "Achieve Dean's List (> 3.8 GPA)", progress: "75%", color: "#FF7043" },
      { title: "Complete 36 Academic Credits", progress: "60%", color: "#00B894" },
      { title: "Publish Final Year Research Paper", progress: "40%", color: "#6C5CE7" },
      { title: "Summer Industry Internship", progress: "85%", color: "#0984E3" }
    ];

    res.status(200).json({
      gpa: user?.currentGpa || stats.gpa || 3.65,
      credits: user?.totalCredits || stats.credits || 18,
      pendingAssignments,
      goals,
      yearlyGoals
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
    let stats = await Analytics.findOne({ userId: req.user.id });

    if (!stats) {
      stats = await Analytics.create({
        userId: req.user.id,
        gpa: 3.65,
        gpaTrend: [
          { name: "Sem 1", gpa: 3.4 },
          { name: "Sem 2", gpa: 3.55 },
          { name: "Sem 3", gpa: 3.65 }
        ],
        studyDistribution: [
          { name: "Coding", hours: 25 },
          { name: "Theory", hours: 15 },
          { name: "Revision", hours: 10 }
        ],
        strengthsWeaknesses: [
          { title: "Data Structures", desc: "Strong performance", val: 88, color: "#10B981" },
          { title: "Mathematics", desc: "Needs attention", val: 62, color: "#EF4444" }
        ]
      });
    }

    res.status(200).json({
      overallGpa: stats.gpa,
      gpaTrend: stats.gpaTrend,
      studyDistribution: stats.studyDistribution,
      strengthsWeaknesses: stats.strengthsWeaknesses,
      workload: {
        deadlines: 4,
        intensity: "Moderate",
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
    let stats = await Analytics.findOne({ userId: req.user.id });

    res.status(200).json({
      totalFocused: stats?.totalFocusedHours || "12h 45m",
      sessionsToday: stats?.sessionsToday || 2,
      streakDays: stats?.streakDays || 4
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};