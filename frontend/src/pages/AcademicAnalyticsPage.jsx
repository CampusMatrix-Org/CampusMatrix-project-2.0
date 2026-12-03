import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './AcademicAnalyticsPage.css';

const FLASHCARD_COLORS = {
  New: '#B2BEC3',
  Learning: '#FDCB6E',
  Review: '#0984E3',
  Mastered: '#00B894'
};

const formatMinutes = (total) => {
  const minutes = Math.max(0, Math.round(Number(total) || 0));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
};

function AcademicAnalyticsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [analytics, setAnalytics] = useState({
    studyDistribution: [],
    strengthsWeaknesses: [],
    workload: { deadlines: 0, intensity: 'Light', difficulty: 'Medium' },
    taskStats: { total: 0, completed: 0, pending: 0, overdue: 0, completionRate: 0, byPriority: [], byType: [], completedByDay: [] },
    flashcardStats: { total: 0, mastered: 0, due: 0, decks: 0, masteryRate: 0, statusBreakdown: [] },
    focusStats: { totalMinutes: 0, weekMinutes: 0, sessions: 0, avgSessionMinutes: 0, byDay: [] }
  });

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchAnalytics = async () => {
      try {
        const response = await api.get('/analytics/me');
        if (!cancelled && response.data) {
          setAnalytics(response.data);
        }
      } catch (err) {
        console.warn('Failed to fetch analytics from API:', err);
      }
    };
    fetchAnalytics();
    return () => { cancelled = true; };
  }, [user]);

  const taskStats = analytics.taskStats || {};
  const flashcardStats = analytics.flashcardStats || {};
  const focusStats = analytics.focusStats || {};
  const workload = analytics.workload || { deadlines: 0, intensity: 'Light', difficulty: 'Medium' };

  const tasksByDay = taskStats.completedByDay || [];
  const focusByDay = focusStats.byDay || [];
  const flashcardBreakdown = flashcardStats.statusBreakdown || [];
  const studyDistribution = analytics.studyDistribution || [];

  const hasTaskActivity = tasksByDay.some((day) => day.completed > 0);
  const hasFocusActivity = focusByDay.some((day) => day.minutes > 0);
  const hasFlashcards = flashcardBreakdown.some((item) => item.value > 0);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="main-content">
        <Header />

        <div className="page-content">
          <div className="analytics-workspace">

            {/* Breadcrumbs */}
            <div className="analytics-breadcrumb">
              <span className="analytics-link" onClick={() => navigate('/study-tools')}>Study Tools</span>
              <span className="analytics-separator"> &gt; </span>
              <span className="analytics-current">Academic Analytics</span>
            </div>

            <p className="analytics-subtitle">Detailed insights into your academic journey and learning efficiency.</p>

            {/* Top Metrics Cards */}
            <div className="metrics-grid">
              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Task Completion</span>
                  <span className={`metric-trend ${taskStats.overdue > 0 ? 'warning' : 'positive'}`}>
                    {taskStats.overdue > 0 ? `${taskStats.overdue} overdue` : 'On track'}
                  </span>
                </div>
                <h2 className="metric-value">{taskStats.completionRate || 0}%</h2>
                <p className="metric-caption">
                  {taskStats.completed || 0} of {taskStats.total || 0} tasks completed
                </p>
                <div className="progress-bar-bg">
                  <div className="progress-bar-fill" style={{ width: `${Math.min(100, taskStats.completionRate || 0)}%` }}></div>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Flashcards Mastered</span>
                  <span className="metric-trend requirement">{flashcardStats.decks || 0} decks</span>
                </div>
                <h2 className="metric-value">{flashcardStats.masteryRate || 0}%</h2>
                <p className="metric-caption">
                  {flashcardStats.mastered || 0} of {flashcardStats.total || 0} cards mastered
                  {flashcardStats.due > 0 ? ` · ${flashcardStats.due} due` : ''}
                </p>
                <div className="progress-bar-bg">
                  <div className="progress-bar-fill" style={{ width: `${Math.min(100, flashcardStats.masteryRate || 0)}%`, background: '#00B894' }}></div>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Focus This Week</span>
                  <span className="metric-trend positive">{focusStats.sessions || 0} sessions</span>
                </div>
                <h2 className="metric-value">{formatMinutes(focusStats.weekMinutes)}</h2>
                <p className="metric-caption">
                  Last 7 days · avg {formatMinutes(focusStats.avgSessionMinutes)} per session
                </p>
                <div className="progress-bar-bg">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${Math.min(100, Math.round(((focusStats.weekMinutes || 0) / 600) * 100))}%`, background: '#6C5CE7' }}
                  ></div>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Open Tasks</span>
                  <span className="metric-trend requirement">{workload.deadlines || 0} pending</span>
                </div>
                <h2 className="metric-value">{taskStats.pending || 0}</h2>
                <p className="metric-caption">
                  {taskStats.overdue || 0} overdue · {taskStats.completed || 0} completed
                </p>
                <div className="progress-bar-bg">
                  <div
                    className="progress-bar-fill"
                    style={{
                      width: `${taskStats.total ? Math.min(100, Math.round(((taskStats.pending || 0) / taskStats.total) * 100)) : 0}%`,
                      background: '#FDCB6E'
                    }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Charts Section */}
            <div className="charts-grid">
              <div className="chart-card">
                <div className="chart-header">
                  <div>
                    <h3>Task Completion</h3>
                    <p>Tasks completed per day over the last 7 days</p>
                  </div>
                  <div className="chart-legend"><span className="legend-dot"></span> Completed</div>
                </div>
                <div className="chart-container">
                  {!hasTaskActivity ? (
                    <div className="chart-empty">
                      No tasks completed in the last 7 days.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={tasksByDay} margin={{ top: 10, right: 0, left: -20, bottom: 0 }} barSize={28}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} dy={10} />
                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} />
                        <Tooltip cursor={{ fill: '#FFF0EB' }} contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }} />
                        <Bar dataKey="completed" fill="#FF7043" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-header">
                  <div>
                    <h3>Focus Activity</h3>
                    <p>Focus minutes recorded over the last 7 days</p>
                  </div>
                  <div className="chart-legend"><span className="legend-dot" style={{ background: '#6C5CE7' }}></span> Focus time</div>
                </div>
                <div className="chart-container">
                  {!hasFocusActivity ? (
                    <div className="chart-empty">
                      No focus sessions recorded in the last 7 days.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={focusByDay} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorFocus" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6C5CE7" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#6C5CE7" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} dy={10} />
                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} />
                        <Tooltip
                          formatter={(value) => [`${value} min`, 'Focused']}
                          contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }}
                        />
                        <Area type="monotone" dataKey="minutes" stroke="#6C5CE7" strokeWidth={3} fillOpacity={1} fill="url(#colorFocus)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-header">
                  <div>
                    <h3>Flashcard Review Status</h3>
                    <p>Where your cards stand in the review cycle</p>
                  </div>
                  <div className="chart-legend">{flashcardStats.total || 0} cards</div>
                </div>
                <div className="chart-container">
                  {!hasFlashcards ? (
                    <div className="chart-empty">
                      No flashcards yet. Create a deck to start tracking reviews.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={flashcardBreakdown} margin={{ top: 10, right: 0, left: -20, bottom: 0 }} barSize={34}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} dy={10} />
                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} />
                        <Tooltip cursor={{ fill: '#F7F7F7' }} contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }} />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                          {flashcardBreakdown.map((entry) => (
                            <Cell key={entry.name} fill={FLASHCARD_COLORS[entry.name] || '#FFDDCB'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-header">
                  <div>
                    <h3>Study Distribution</h3>
                    <p>Hours spent across focus blocks and breaks</p>
                  </div>
                  <div className="chart-legend"><span className="legend-dot"></span> Active Week</div>
                </div>
                <div className="chart-container">
                  {studyDistribution.length === 0 ? (
                    <div className="chart-empty">
                      Complete focus sessions or add tasks to see study distribution.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={studyDistribution} margin={{ top: 10, right: 0, left: -20, bottom: 0 }} barSize={30}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#888', fontSize: 12 }} />
                        <Tooltip cursor={{ fill: '#FFF0EB' }} contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }} />
                        <Bar dataKey="hours" fill="#FF7043" radius={[4, 4, 0, 0]}>
                          {studyDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 2 ? '#FF7043' : '#FFDDCB'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Strengths & Weaknesses */}
            <div className="skills-section">
              <div className="skills-header">
                <h3>Strengths & Weaknesses</h3>
                <p>A breakdown of proficiency across core academic skills.</p>
              </div>
              {analytics.strengthsWeaknesses.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: '#888', fontSize: '0.9rem' }}>
                  No skill assessments recorded yet.
                </div>
              ) : (
                <div className="circular-skills-grid">
                  {analytics.strengthsWeaknesses.map((skill, idx) => (
                    <div className="circular-skill-card" key={idx}>
                      <div className="circular-progress" style={{ background: `conic-gradient(${skill.color} ${skill.val * 3.6}deg, #F0F0F0 0deg)` }}>
                        <div className="inner-circle"><span>{skill.val}%</span></div>
                      </div>
                      <h4>{skill.title}</h4>
                      <p>{skill.desc}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Workload & Stress Analysis */}
            <div className="workload-section">
              <div className="workload-info">
                <h3>Workload & Stress Analysis</h3>
                <p className="workload-desc">Real-time mental health and capacity monitoring calculated based on upcoming deadlines and active study sessions.</p>
                <div className="stress-tip">
                  <span className="tip-icon">💡</span>
                  <div>
                    <strong>STRESS TIP</strong>
                    <p>Consider a 15-minute mindfulness break to reset your focus.</p>
                  </div>
                </div>
              </div>

              <div className="stress-meter-box">
                <div className="stress-circle">
                  <span>{workload.deadlines > 5 ? 'HIGH' : workload.deadlines > 2 ? 'MODERATE' : 'LOW'}</span>
                  <strong>{workload.deadlines > 5 ? 'Elevated Risk' : workload.deadlines > 2 ? 'Balanced Load' : 'Manageable'}</strong>
                </div>
              </div>

              <div className="workload-bars">
                <div className="w-bar-row">
                  <div className="w-label"><span>UPCOMING DEADLINES</span> <span className="badge">{workload.deadlines} Tasks</span></div>
                </div>
                <div className="w-bar-row">
                  <div className="w-label"><span>STUDY INTENSITY</span> <span>{workload.intensity}</span></div>
                  <div className="w-bg"><div className="w-fill" style={{ width: `${workload.intensity === 'Heavy' ? 85 : workload.intensity === 'Moderate' ? 55 : 25}%`, background: '#FF7043' }}></div></div>
                </div>
                <div className="w-bar-row">
                  <div className="w-label"><span>COURSE DIFFICULTY</span> <span>{workload.difficulty}</span></div>
                  <div className="w-bg"><div className="w-fill" style={{ width: '50%', background: '#FDCB6E' }}></div></div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default AcademicAnalyticsPage;
