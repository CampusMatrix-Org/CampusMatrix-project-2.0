import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { useTasks } from '../../context/TaskContext';
import { useFocusTimer } from '../../context/FocusTimerContext';
import api from '../../services/api';

function SemesterGoals() {
  const navigate = useNavigate();
  const { t } = useSettings();
  const { user } = useAuth();
  const { tasks } = useTasks();
  const { stats: focusStats } = useFocusTimer();
  const [activeTab, setActiveTab] = useState('semester');
  const [goals, setGoals] = useState([]);
  const [yearlyGoals, setYearlyGoals] = useState([]);
  const [isAddingGoal, setIsAddingGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalProgress, setGoalProgress] = useState('0');
  const [editingGoalIdx, setEditingGoalIdx] = useState(null);
  const [editingProgress, setEditingProgress] = useState('0');
  const [savingGoal, setSavingGoal] = useState(false);
  const [semester, setSemester] = useState(null);
  const [isEditingSemester, setIsEditingSemester] = useState(false);
  const [semesterForm, setSemesterForm] = useState({ name: '', startDate: '', endDate: '' });
  const [semesterError, setSemesterError] = useState('');
  const [savingSemester, setSavingSemester] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchGoals = async () => {
      try {
        const response = await api.get('/dashboard/me');
        if (!cancelled && response.data) {
          setGoals(Array.isArray(response.data.goals) ? response.data.goals : []);
          setYearlyGoals(Array.isArray(response.data.yearlyGoals) ? response.data.yearlyGoals : []);
          setSemester(response.data.semester || null);
        }
      } catch (err) {
        console.warn('Failed to fetch semester goals:', err);
      }
    };
    fetchGoals();
    return () => { cancelled = true; };
  }, [user]);

  const saveGoalsList = async (nextList) => {
    await api.put('/users/me', activeTab === 'semester' ? { semesterGoals: nextList } : { yearlyGoals: nextList });
    if (activeTab === 'semester') setGoals(nextList);
    else setYearlyGoals(nextList);
  };

  const handleAddGoal = async (e) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const colors = ['#FF7043', '#0984E3', '#00B894', '#6C5CE7', '#FDCB6E'];
    const parsed = parseInt(goalProgress, 10);
    const pct = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(100, parsed));
    const currentList = activeTab === 'semester' ? goals : yearlyGoals;
    const newGoal = {
      title: goalTitle.trim(),
      progress: `${pct}%`,
      color: colors[currentList.length % colors.length]
    };
    const nextList = [...currentList, newGoal];
    try {
      await saveGoalsList(nextList);
      setGoalTitle('');
      setGoalProgress('0');
      setIsAddingGoal(false);
    } catch (err) {
      console.warn('Failed to save goal:', err);
    }
  };

  const handleStartEditGoal = (index, currentProgress) => {
    const numeric = parseInt(String(currentProgress || '0').replace('%', ''), 10);
    setEditingGoalIdx(index);
    setEditingProgress(String(Number.isNaN(numeric) ? 0 : Math.max(0, Math.min(100, numeric))));
  };

  const handleSaveGoalProgress = async (e, index) => {
    e.preventDefault();
    const parsed = parseInt(editingProgress, 10);
    const pct = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(100, parsed));
    const currentList = activeTab === 'semester' ? goals : yearlyGoals;
    const nextList = currentList.map((g, idx) => (idx === index ? { ...g, progress: `${pct}%` } : g));
    setSavingGoal(true);
    try {
      await saveGoalsList(nextList);
      setEditingGoalIdx(null);
    } catch (err) {
      console.warn('Failed to update goal progress:', err);
    } finally {
      setSavingGoal(false);
    }
  };

  const handleDeleteGoal = async (indexToDelete) => {
    const currentList = activeTab === 'semester' ? goals : yearlyGoals;
    const nextList = currentList.filter((_, idx) => idx !== indexToDelete);
    try {
      await saveGoalsList(nextList);
      if (editingGoalIdx === indexToDelete) setEditingGoalIdx(null);
    } catch (err) {
      console.warn('Failed to delete goal:', err);
    }
  };

  const displayedGoals = activeTab === 'semester' ? goals : yearlyGoals;
  const completedTasks = tasks.filter((task) => task.status === 'completed').length;
  const totalTasks = tasks.length;

  // --- Semester countdown ---
  const DAY_MS = 24 * 60 * 60 * 1000;
  const toDayStart = (value) => {
    const d = new Date(value);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  };
  const daysBetween = (later, earlier) => Math.round((later - earlier) / DAY_MS);
  const formatSemesterDate = (date) => date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  const toDateInputValue = (value) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  const semesterInfo = (() => {
    const start = semester?.startDate ? toDayStart(semester.startDate) : null;
    const end = semester?.endDate ? toDayStart(semester.endDate) : null;
    if (!start || !end) return { state: 'unset' };

    const today = toDayStart(new Date());
    const totalDays = daysBetween(end, start) + 1;

    if (today < start) {
      return { state: 'upcoming', days: daysBetween(start, today), start, end, totalDays };
    }
    if (today > end) {
      return { state: 'ended', days: daysBetween(today, end), start, end, totalDays };
    }

    const dayNumber = daysBetween(today, start) + 1;
    const daysLeft = daysBetween(end, today);
    const percent = Math.min(100, Math.max(0, (dayNumber / totalDays) * 100));
    return { state: 'active', dayNumber, daysLeft, percent, start, end, totalDays };
  })();

  const countdownText = (() => {
    if (semesterInfo.state === 'unset') {
      return 'Set the start & end dates to start the countdown';
    }
    if (semesterInfo.state === 'upcoming') {
      return `Starts in ${semesterInfo.days} day${semesterInfo.days === 1 ? '' : 's'} · ${formatSemesterDate(semesterInfo.start)}`;
    }
    if (semesterInfo.state === 'ended') {
      return `Ended ${semesterInfo.days} day${semesterInfo.days === 1 ? '' : 's'} ago · ${formatSemesterDate(semesterInfo.end)}`;
    }
    return `${formatSemesterDate(semesterInfo.start)} → ${formatSemesterDate(semesterInfo.end)}`;
  })();

  const openSemesterEditor = () => {
    setSemesterError('');
    setSemesterForm({
      name: semester?.name || t('spring2026'),
      startDate: toDateInputValue(semester?.startDate),
      endDate: toDateInputValue(semester?.endDate)
    });
    setIsEditingSemester(true);
  };

  const handleSaveSemester = async (e) => {
    e.preventDefault();
    setSemesterError('');

    if (semesterForm.startDate && semesterForm.endDate && semesterForm.startDate >= semesterForm.endDate) {
      setSemesterError('Start date must be before the end date.');
      return;
    }

    setSavingSemester(true);
    try {
      const response = await api.put('/users/me', {
        semester: {
          name: semesterForm.name,
          startDate: semesterForm.startDate || null,
          endDate: semesterForm.endDate || null
        }
      });
      const saved = response.data?.data?.semester;
      setSemester(saved || {
        name: semesterForm.name,
        startDate: semesterForm.startDate || null,
        endDate: semesterForm.endDate || null
      });
      setIsEditingSemester(false);
    } catch (err) {
      setSemesterError(err.response?.data?.message || 'Failed to save semester dates.');
    } finally {
      setSavingSemester(false);
    }
  };

  return (
    <div className="widget-card flex-col">
      <div className="widget-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '4px', background: '#F5F5F5', padding: '3px', borderRadius: '10px' }}>
          <button
            type="button"
            onClick={() => { setActiveTab('semester'); setEditingGoalIdx(null); }}
            style={{
              border: 'none',
              background: activeTab === 'semester' ? '#FF7043' : 'transparent',
              color: activeTab === 'semester' ? '#FFFFFF' : '#666',
              borderRadius: '8px',
              padding: '4px 10px',
              fontSize: '0.82rem',
              fontWeight: '700',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {t('semesterGoals')}
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('yearly'); setEditingGoalIdx(null); }}
            style={{
              border: 'none',
              background: activeTab === 'yearly' ? '#FF7043' : 'transparent',
              color: activeTab === 'yearly' ? '#FFFFFF' : '#666',
              borderRadius: '8px',
              padding: '4px 10px',
              fontSize: '0.82rem',
              fontWeight: '700',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Yearly Goals
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="subtitle-tag">{activeTab === 'semester' ? (semester?.name || t('spring2026')) : '2025/2026'}</span>
          <button
            type="button"
            onClick={() => setIsAddingGoal(v => !v)}
            title="Add Goal"
            style={{ border: '1px solid #EAEAEA', background: 'transparent', color: '#FF7043', borderRadius: '8px', padding: '2px 8px', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer' }}
          >
            +
          </button>
        </div>
      </div>

      <div className={`semester-countdown ${semesterInfo.state}`}>
        <div className="semester-countdown-row">
          <span className="semester-countdown-emoji">🗓️</span>
          <div className="semester-countdown-text">
            <strong>{semester?.name || t('spring2026')}</strong>
            <small>{countdownText}</small>
          </div>
          <button
            type="button"
            className="semester-edit-btn"
            onClick={() => (isEditingSemester ? setIsEditingSemester(false) : openSemesterEditor())}
            title="Set semester dates"
          >
            {isEditingSemester ? '✕' : '✎'}
          </button>
        </div>

        {semesterInfo.state === 'active' && (
          <>
            <div className="semester-progress">
              <span style={{ width: `${semesterInfo.percent}%` }} />
            </div>
            <div className="semester-countdown-meta">
              <span>Day {semesterInfo.dayNumber} of {semesterInfo.totalDays}</span>
              <span>{semesterInfo.daysLeft} day{semesterInfo.daysLeft === 1 ? '' : 's'} left</span>
            </div>
          </>
        )}

        {semesterInfo.state === 'upcoming' && (
          <div className="semester-countdown-meta">
            <span>Starts {formatSemesterDate(semesterInfo.start)}</span>
            <span>{semesterInfo.totalDays} days long</span>
          </div>
        )}

        {semesterInfo.state === 'ended' && (
          <div className="semester-countdown-meta">
            <span>Ended {formatSemesterDate(semesterInfo.end)}</span>
            <span>{semesterInfo.totalDays} days long</span>
          </div>
        )}

        {isEditingSemester && (
          <form className="semester-form" onSubmit={handleSaveSemester}>
            <label className="semester-form-name">
              Semester name
              <input
                type="text"
                value={semesterForm.name}
                onChange={(e) => setSemesterForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g. Spring 2026"
              />
            </label>
            <label>
              Start date
              <input
                type="date"
                value={semesterForm.startDate}
                onChange={(e) => setSemesterForm((prev) => ({ ...prev, startDate: e.target.value }))}
              />
            </label>
            <label>
              End date
              <input
                type="date"
                value={semesterForm.endDate}
                onChange={(e) => setSemesterForm((prev) => ({ ...prev, endDate: e.target.value }))}
              />
            </label>
            {semesterError && <div className="semester-form-error">{semesterError}</div>}
            <div className="semester-form-actions">
              <button type="button" className="semester-form-cancel" onClick={() => setIsEditingSemester(false)}>
                Cancel
              </button>
              <button type="submit" className="semester-form-save" disabled={savingSemester}>
                {savingSemester ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="widget-scroll-area">
        {isAddingGoal && (
          <form onSubmit={handleAddGoal} style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="Goal title..."
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              required
              style={{ flex: 2, minWidth: '120px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '0.82rem' }}
            />
            <input
              type="number"
              min="0"
              max="100"
              placeholder="%"
              value={goalProgress}
              onChange={(e) => setGoalProgress(e.target.value)}
              style={{ width: '58px', padding: '6px 8px', borderRadius: '8px', border: '1px solid #ddd', fontSize: '0.82rem' }}
            />
            <button type="submit" style={{ border: 'none', background: '#FF7043', color: '#fff', borderRadius: '8px', padding: '6px 10px', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer' }}>
              Add
            </button>
          </form>
        )}
        {displayedGoals.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#888', padding: '24px 10px', fontSize: '0.88rem' }}>
            No {activeTab === 'semester' ? 'semester' : 'yearly'} goals added yet.
          </div>
        ) : (
          displayedGoals.map((goal, index) => (
            <div className="goal-item" key={index}>
              <div className="goal-info">
                <span>{goal.title}</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => editingGoalIdx === index ? setEditingGoalIdx(null) : handleStartEditGoal(index, goal.progress)}
                    title="Click to update progress"
                    style={{
                      background: 'rgba(255, 112, 67, 0.1)',
                      border: '1px solid rgba(255, 112, 67, 0.25)',
                      color: '#FF7043',
                      borderRadius: '6px',
                      padding: '1px 7px',
                      fontSize: '0.78rem',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    {goal.progress} ✎
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteGoal(index)}
                    title="Remove goal"
                    style={{ background: 'none', border: 'none', color: '#aaa', cursor: 'pointer', fontSize: '0.75rem', padding: 0 }}
                  >
                    ✕
                  </button>
                </span>
              </div>
              {editingGoalIdx === index && (
                <form
                  onSubmit={(e) => handleSaveGoalProgress(e, index)}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}
                >
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={editingProgress}
                    onChange={(e) => setEditingProgress(e.target.value)}
                    style={{ flex: 1, accentColor: goal.color || '#FF7043', cursor: 'pointer' }}
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={editingProgress}
                    onChange={(e) => setEditingProgress(e.target.value)}
                    style={{ width: '50px', padding: '3px 6px', borderRadius: '6px', border: '1px solid var(--border-color)', fontSize: '0.78rem' }}
                  />
                  <button
                    type="submit"
                    disabled={savingGoal}
                    style={{ border: 'none', background: '#FF7043', color: '#fff', borderRadius: '6px', padding: '4px 8px', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer' }}
                  >
                    {savingGoal ? '...' : 'Save'}
                  </button>
                </form>
              )}
              <div className="progress-bg">
                <div 
                  className="progress-fill" 
                  style={{ width: goal.progress, background: goal.color }}
                ></div>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="widget-fixed-footer stats-footer">
        <div
          className="stat-box"
          onClick={() => navigate('/tasks')}
          style={{ cursor: 'pointer' }}
          title="View your tasks"
        >
          <h2>{completedTasks}/{totalTasks}</h2>
          <p>TASKS DONE</p>
        </div>
        <div
          className="stat-box border-left"
          onClick={() => navigate('/focus-timer')}
          style={{ cursor: 'pointer' }}
          title="Open Focus Timer"
        >
          <h2>{focusStats?.totalFocused || '0m'}</h2>
          <p>STUDY TIME</p>
        </div>
      </div>
    </div>
  );
}

export default SemesterGoals;