import Analytics from '../models/Analytics.js';
import Task from '../models/Task.js';
import StudySession from '../models/StudySession.js';
import User from '../models/User.js';
import Flashcard from '../models/Flashcard.js';
import FlashcardDeck from '../models/FlashcardDeck.js';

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
    const [existingStats, user, deadlines, sessions, tasks, flashcards, deckCount] = await Promise.all([
      Analytics.findOne({ userId }),
      User.findById(userId),
      Task.countDocuments({ userId, status: { $ne: 'completed' } }),
      StudySession.find({ userId, completed: true }).select('mode durationMinutes startedAt'),
      Task.find({ userId }).select('type status priority dueDate updatedAt'),
      Flashcard.find({ userId }).select('status nextReviewDate interval'),
      FlashcardDeck.countDocuments({ userId })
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

    // --- Task completion analytics ---
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const pendingTasks = totalTasks - completedTasks;
    const overdueTasks = tasks.filter(
      t => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < new Date()
    ).length;
    const completionRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const byPriority = [
      { key: 'high', name: 'High' },
      { key: 'medium', name: 'Medium' },
      { key: 'low', name: 'Low' }
    ].map(({ key, name }) => {
      const items = tasks.filter(t => (t.priority || 'medium') === key);
      return {
        name,
        total: items.length,
        completed: items.filter(t => t.status === 'completed').length
      };
    });

    const byType = [
      { key: 'task', name: 'Tasks' },
      { key: 'exam', name: 'Exams' },
      { key: 'lecture', name: 'Lectures' }
    ].map(({ key, name }) => {
      const items = tasks.filter(t => (t.type || 'task') === key);
      return {
        name,
        total: items.length,
        completed: items.filter(t => t.status === 'completed').length
      };
    });

    // --- Last 7 days buckets (local time) ---
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayKey = (value) => {
      const d = new Date(value);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const last7Days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(startOfToday);
      d.setDate(d.getDate() - i);
      last7Days.push({
        key: dayKey(d),
        name: d.toLocaleDateString('en-US', { weekday: 'short' }),
        date: d
      });
    }
    const weekStart = last7Days[0].date;

    const tasksCompletedByDay = last7Days.map(day => ({
      name: day.name,
      completed: tasks.filter(
        t => t.status === 'completed' && t.updatedAt && dayKey(t.updatedAt) === day.key
      ).length
    }));

    // --- Flashcard analytics ---
    const flashcardStatuses = ['New', 'Learning', 'Review', 'Mastered'];
    const flashcardStatusBreakdown = flashcardStatuses.map(status => ({
      name: status,
      value: flashcards.filter(c => (c.status || 'New') === status).length
    }));
    const totalFlashcards = flashcards.length;
    const masteredFlashcards = flashcards.filter(c => c.status === 'Mastered').length;
    const dueFlashcards = flashcards.filter(
      c => c.nextReviewDate && new Date(c.nextReviewDate) <= now
    ).length;
    const masteryRate = totalFlashcards ? Math.round((masteredFlashcards / totalFlashcards) * 100) : 0;

    // --- Focus / study time analytics ---
    const focusSessions = sessions.filter(s => s.mode === 'focus');
    const totalFocusMinutes = focusSessions.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
    const weekFocusMinutes = focusSessions
      .filter(s => s.startedAt && new Date(s.startedAt) >= weekStart)
      .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
    const focusByDay = last7Days.map(day => ({
      name: day.name,
      minutes: focusSessions
        .filter(s => s.startedAt && dayKey(s.startedAt) === day.key)
        .reduce((sum, s) => sum + (s.durationMinutes || 0), 0)
    }));
    const avgFocusSession = focusSessions.length
      ? Math.round(totalFocusMinutes / focusSessions.length)
      : 0;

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
      },
      taskStats: {
        total: totalTasks,
        completed: completedTasks,
        pending: pendingTasks,
        overdue: overdueTasks,
        completionRate,
        byPriority,
        byType,
        completedByDay: tasksCompletedByDay
      },
      flashcardStats: {
        total: totalFlashcards,
        mastered: masteredFlashcards,
        due: dueFlashcards,
        decks: deckCount,
        masteryRate,
        statusBreakdown: flashcardStatusBreakdown
      },
      focusStats: {
        totalMinutes: totalFocusMinutes,
        weekMinutes: weekFocusMinutes,
        sessions: focusSessions.length,
        avgSessionMinutes: avgFocusSession,
        byDay: focusByDay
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