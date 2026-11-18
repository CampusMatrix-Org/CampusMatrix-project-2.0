import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { useTasks } from '../context/TaskContext';
import api from '../services/api';
import './FocusTimerPage.css';
import './DashboardPage.css';

function FocusTimerPage() {
  const navigate = useNavigate();
  const { tasks, addTask } = useTasks();

  // Task Integration
  const [currentTask, setCurrentTask] = useState({
    title: 'Self-Directed Study Session',
    totalSessions: 4,
    completedSessions: 0
  });
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskSelectMode, setTaskSelectMode] = useState('existing'); // 'existing' or 'new'
  const [selectedExistingTaskId, setSelectedExistingTaskId] = useState('');
  const [customTaskTitle, setCustomTaskTitle] = useState('');
  const [customTaskSessions, setCustomTaskSessions] = useState(4);

  // Settings State
  const [settings, setSettings] = useState({
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
    autoFocus: false,
    autoBreak: false,
    sound: 'Bell'
  });

  // Timer State
  const [mode, setMode] = useState('focus'); // 'focus', 'shortBreak', 'longBreak'
  const [timeLeft, setTimeLeft] = useState(settings.focus * 60);
  const [isActive, setIsActive] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [tempSettings, setTempSettings] = useState({ ...settings });
  
  // Stats State
  const [stats, setStats] = useState({ totalFocused: '12h 45m', sessionsToday: 8, streakDays: 5 });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await api.get('/focus/stats');
        setStats(response.data || { totalFocused: '12h 45m', sessionsToday: 8, streakDays: 5 });
      } catch (err) {
        console.warn('Failed to fetch focus stats. Using fallback.', err);
      }
    };
    fetchStats();
  }, []);

  const handleModeSwitch = useCallback((newMode) => {
    setMode(newMode);
    setIsActive(false);
    if (newMode === 'focus') setTimeLeft(settings.focus * 60);
    if (newMode === 'shortBreak') setTimeLeft(settings.shortBreak * 60);
    if (newMode === 'longBreak') setTimeLeft(settings.longBreak * 60);
  }, [settings.focus, settings.shortBreak, settings.longBreak]);

  // Timer Countdown Logic
  useEffect(() => {
    let interval = null;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((time) => time - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsActive(false);
      // Play sound here in a real app
      alert(`${mode === 'focus' ? 'Focus session' : 'Break'} completed!`);
      
      // Auto-switch logic could go here
      if (mode === 'focus') {
        setCurrentTask(prev => ({
          ...prev,
          completedSessions: Math.min(prev.totalSessions, prev.completedSessions + 1)
        }));
      }
      if (mode === 'focus' && settings.autoBreak) {
        handleModeSwitch('shortBreak');
      } else if (mode !== 'focus' && settings.autoFocus) {
        handleModeSwitch('focus');
      }
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft, mode, settings, handleModeSwitch]);

  const toggleTimer = () => setIsActive(!isActive);

  const resetTimer = () => {
    setIsActive(false);
    if (mode === 'focus') setTimeLeft(settings.focus * 60);
    if (mode === 'shortBreak') setTimeLeft(settings.shortBreak * 60);
    if (mode === 'longBreak') setTimeLeft(settings.longBreak * 60);
  };

  const handleSaveTaskSelection = (e) => {
    e.preventDefault();
    if (taskSelectMode === 'existing') {
      const found = tasks.find(t => (t.id || t._id)?.toString() === selectedExistingTaskId);
      if (found) {
        setCurrentTask({
          title: found.title,
          totalSessions: parseInt(customTaskSessions) || 4,
          completedSessions: 0
        });
      }
    } else {
      if (!customTaskTitle.trim()) return;
      const title = customTaskTitle.trim();
      const sessionsCount = parseInt(customTaskSessions) || 4;
      setCurrentTask({
        title,
        totalSessions: sessionsCount,
        completedSessions: 0
      });
      try {
        addTask({
          title,
          description: 'Added from Focus Timer',
          priority: 'medium',
          type: 'task',
          status: 'in-progress'
        });
      } catch (err) {
        console.warn('Could not add task to TaskContext', err);
      }
      setCustomTaskTitle('');
    }
    setIsTaskModalOpen(false);
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Settings Handlers
  const openSettings = () => {
    setTempSettings({ ...settings });
    setIsSettingsOpen(true);
  };

  const saveSettings = () => {
    const newSettings = {
      ...tempSettings,
      focus: Math.max(1, parseInt(tempSettings.focus) || 25),
      shortBreak: Math.max(1, parseInt(tempSettings.shortBreak) || 5),
      longBreak: Math.max(1, parseInt(tempSettings.longBreak) || 15)
    };
    setSettings(newSettings);
    setIsSettingsOpen(false);
    // Reset current timer if settings changed
    setIsActive(false);
    if (mode === 'focus') setTimeLeft(newSettings.focus * 60);
    if (mode === 'shortBreak') setTimeLeft(newSettings.shortBreak * 60);
    if (mode === 'longBreak') setTimeLeft(newSettings.longBreak * 60);
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        
        <div className="page-content">
          <div className="timer-workspace">
            
            {/* Breadcrumbs */}
            <div className="study-breadcrumb">
              <span className="sb-link" onClick={() => navigate('/study-tools')}>Study Tools</span>
              <span className="sb-separator"> &gt; </span>
              <span className="sb-current">Focus Timer</span>
            </div>

            <div className="timer-main-card">
              
              {/* Tabs */}
              <div className="timer-tabs">
                <button className={`timer-tab ${mode === 'focus' ? 'active' : ''}`} onClick={() => handleModeSwitch('focus')}>Focus</button>
                <button className={`timer-tab ${mode === 'shortBreak' ? 'active' : ''}`} onClick={() => handleModeSwitch('shortBreak')}>Short Break</button>
                <button className={`timer-tab ${mode === 'longBreak' ? 'active' : ''}`} onClick={() => handleModeSwitch('longBreak')}>Long Break</button>
              </div>

              {/* Timer Circle */}
              <div className="timer-circle-wrapper">
                <div className={`timer-circle ${mode}`}>
                  <h1 className="time-display">{formatTime(timeLeft)}</h1>
                  <p className="time-status">{mode === 'focus' ? 'STAY FOCUSED' : 'TAKE A BREAK'}</p>
                </div>
              </div>

              {/* Controls */}
              <div className="timer-controls">
                <button className="control-btn icon-btn" onClick={resetTimer} title="Reset">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                </button>
                <button className={`control-btn start-btn ${isActive ? 'pause' : ''}`} onClick={toggleTimer}>
                  {isActive ? (
                    <><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg> Pause</>
                  ) : (
                    <><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> Start</>
                  )}
                </button>
                <button className="control-btn icon-btn" onClick={openSettings} title="Settings">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                </button>
              </div>

              {/* Task Label */}
              <div 
                className="timer-task-label" 
                onClick={() => setIsTaskModalOpen(true)}
                style={{ cursor: 'pointer', padding: '10px 18px', borderRadius: '12px' }}
                title="Click to select or add task"
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                  <span className="task-icon">💼</span>
                  <span style={{ fontWeight: 700 }}>{currentTask.title}</span>
                  <span style={{ fontSize: '0.8rem', color: '#FF7043', textDecoration: 'underline', marginLeft: '6px' }}>Change Task</span>
                </div>
                <div className="task-session">Session {currentTask.completedSessions + 1} of {currentTask.totalSessions}</div>
              </div>

            </div>

            {/* Stats Footer */}
            <div className="timer-stats-footer">
              <div className="stat-box">
                <span className="stat-title">TOTAL FOCUSED</span>
                <span className="stat-value">{stats.totalFocused}</span>
              </div>
              <div className="stat-box">
                <span className="stat-title">SESSIONS</span>
                <span className="stat-value">{stats.sessionsToday} today</span>
              </div>
              <div className="stat-box">
                <span className="stat-title">STREAK</span>
                <span className="stat-value">{stats.streakDays} Days</span>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="modal-overlay">
          <div className="modal-content settings-modal-box">
            <div className="settings-modal-header">
              <h3>Timer Settings</h3>
              <button className="close-btn" onClick={() => setIsSettingsOpen(false)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
            </div>
            
            <div className="settings-modal-body">
              {/* Duration Settings */}
              <div className="settings-group">
                <label className="settings-group-label">⏱ DURATION SETTINGS</label>
                <div className="duration-inputs">
                  <div className="d-input">
                    <label>Focus</label>
                    <input type="number" min="1" value={tempSettings.focus} onChange={(e) => setTempSettings({...tempSettings, focus: e.target.value})} />
                  </div>
                  <div className="d-input">
                    <label>Short Break</label>
                    <input type="number" min="1" value={tempSettings.shortBreak} onChange={(e) => setTempSettings({...tempSettings, shortBreak: e.target.value})} />
                  </div>
                  <div className="d-input">
                    <label>Long Break</label>
                    <input type="number" min="1" value={tempSettings.longBreak} onChange={(e) => setTempSettings({...tempSettings, longBreak: e.target.value})} />
                  </div>
                </div>
              </div>

              {/* Automation Settings */}
              <div className="settings-group">
                <label className="settings-group-label">⚙️ AUTOMATION</label>
                <div className="toggle-row">
                  <div>
                    <h4>Auto-start focus session</h4>
                    <p>Automatically start the next focus block</p>
                  </div>
                  <label className="switch">
                    <input type="checkbox" checked={tempSettings.autoFocus} onChange={(e) => setTempSettings({...tempSettings, autoFocus: e.target.checked})} />
                    <span className="slider round"></span>
                  </label>
                </div>
                <div className="toggle-row">
                  <div>
                    <h4>Auto-start break</h4>
                    <p>Jump right into recovery time</p>
                  </div>
                  <label className="switch">
                    <input type="checkbox" checked={tempSettings.autoBreak} onChange={(e) => setTempSettings({...tempSettings, autoBreak: e.target.checked})} />
                    <span className="slider round"></span>
                  </label>
                </div>
              </div>
            </div>

            <div className="settings-modal-footer">
              <button className="btn-cancel" onClick={() => setIsSettingsOpen(false)}>Cancel</button>
              <button className="btn-save" onClick={saveSettings}>Save Settings</button>
            </div>
          </div>
        </div>
      )}

      {/* Task Selection / Creation Modal */}
      {isTaskModalOpen && (
        <div className="modal-overlay" onClick={() => setIsTaskModalOpen(false)}>
          <div className="modal-content settings-modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="settings-modal-header">
              <h3>Select or Add Focus Task</h3>
              <button className="close-btn" onClick={() => setIsTaskModalOpen(false)}>✕</button>
            </div>
            
            <form onSubmit={handleSaveTaskSelection}>
              <div className="settings-modal-body">
                <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
                  <button 
                    type="button" 
                    className={`timer-tab ${taskSelectMode === 'existing' ? 'active' : ''}`}
                    onClick={() => setTaskSelectMode('existing')}
                    style={{ flex: 1, padding: '8px' }}
                  >
                    Pick Existing Task
                  </button>
                  <button 
                    type="button" 
                    className={`timer-tab ${taskSelectMode === 'new' ? 'active' : ''}`}
                    onClick={() => setTaskSelectMode('new')}
                    style={{ flex: 1, padding: '8px' }}
                  >
                    + Create New Task
                  </button>
                </div>

                {taskSelectMode === 'existing' ? (
                  <div className="settings-group">
                    <label className="settings-group-label">SELECT PENDING TASK</label>
                    {tasks.length === 0 ? (
                      <p style={{ color: '#888', fontSize: '0.9rem' }}>No existing tasks found. Switch to "+ Create New Task" above!</p>
                    ) : (
                      <select 
                        value={selectedExistingTaskId} 
                        onChange={(e) => setSelectedExistingTaskId(e.target.value)}
                        style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #EAEAEA', fontSize: '0.95rem' }}
                      >
                        <option value="">-- Choose a task to focus on --</option>
                        {tasks.filter(t => t.status !== 'completed').map(t => (
                          <option key={t.id || t._id} value={(t.id || t._id).toString()}>
                            {t.title} ({t.priority} priority)
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ) : (
                  <div className="settings-group">
                    <label className="settings-group-label">TASK TITLE</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Chapter 4 Algorithms Review" 
                      value={customTaskTitle} 
                      onChange={(e) => setCustomTaskTitle(e.target.value)}
                      style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #EAEAEA', fontSize: '0.95rem', marginBottom: '15px' }}
                      required={taskSelectMode === 'new'}
                    />
                  </div>
                )}

                <div className="settings-group" style={{ marginTop: '15px' }}>
                  <label className="settings-group-label">ESTIMATED POMODORO SESSIONS</label>
                  <div className="d-input" style={{ width: '120px' }}>
                    <input 
                      type="number" 
                      min="1" 
                      max="16" 
                      value={customTaskSessions} 
                      onChange={(e) => setCustomTaskSessions(e.target.value)} 
                    />
                  </div>
                </div>
              </div>

              <div className="settings-modal-footer">
                <button type="button" className="btn-cancel" onClick={() => setIsTaskModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-save">Set as Focus Task</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default FocusTimerPage;