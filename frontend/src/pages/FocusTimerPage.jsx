import React, { useState } from 'react';
import { TimerReset, Pause, Play, Settings2, PartyPopper, X, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { useTasks } from '../context/TaskContext';
import { useFocusTimer, formatTimerSeconds } from '../context/FocusTimerContext';
import './FocusTimerPage.css';
import './DashboardPage.css';

function FocusTimerPage() {
  const navigate = useNavigate();
  const { tasks, addTask } = useTasks();
  const {
    settings,
    updateSettings,
    mode,
    timeLeft,
    isActive,
    currentTask,
    setCurrentTask,
    stats,
    completionBanner,
    setCompletionBanner,
    toggleTimer,
    resetTimer,
    handleModeSwitch
  } = useFocusTimer();

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskSelectMode, setTaskSelectMode] = useState('existing'); // 'existing' or 'new'
  const [selectedExistingTaskId, setSelectedExistingTaskId] = useState('');
  const [customTaskTitle, setCustomTaskTitle] = useState('');
  const [customTaskSessions, setCustomTaskSessions] = useState(4);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [tempSettings, setTempSettings] = useState({ ...settings });

  const handleSaveTaskSelection = async (e) => {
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
        await addTask({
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
    updateSettings(newSettings);
    setIsSettingsOpen(false);
  };

  return (
    <div className="dashboard-layout"> <Sidebar /> <div className="main-content"> <Header /> <div className="page-content"> <div className="timer-workspace">
            
            {/* Breadcrumbs */}
            <div className="study-breadcrumb"> <span className="sb-link" onClick={() => navigate('/study-tools')}>Study Tools</span> <span className="sb-separator"> &gt; </span> <span className="sb-current">Focus Timer</span> </div>

            {completionBanner && (
              <div className="timer-completion-banner"> <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><PartyPopper size={18} aria-hidden="true" /> {completionBanner}</span> <button type="button" onClick={() => setCompletionBanner('')} aria-label="Dismiss"><X size={16} /></button> </div>
            )}

            <div className="timer-main-card">
              
              {/* Tabs */}
              <div className="timer-tabs"> <button className={`timer-tab ${mode === 'focus' ? 'active' : ''}`} onClick={() => handleModeSwitch('focus')}>Focus</button> <button className={`timer-tab ${mode === 'shortBreak' ? 'active' : ''}`} onClick={() => handleModeSwitch('shortBreak')}>Short Break</button> <button className={`timer-tab ${mode === 'longBreak' ? 'active' : ''}`} onClick={() => handleModeSwitch('longBreak')}>Long Break</button> </div>

              {/* Timer Circle */}
              <div className="timer-circle-wrapper"> <div className={`timer-circle ${mode}`}> <h1 className="time-display">{formatTimerSeconds(timeLeft)}</h1> <p className="time-status">{mode === 'focus' ? 'STAY FOCUSED' : 'TAKE A BREAK'}</p> </div> </div>

              {/* Controls */}
              <div className="timer-controls"> <button className="control-btn icon-btn" onClick={resetTimer} title="Reset"> <TimerReset size={20} /> </button> <button className={`control-btn start-btn ${isActive ? 'pause' : ''}`} onClick={toggleTimer}>
                  {isActive ? (
                    <><Pause size={20} /> Pause</>
                  ) : (
                    <><Play size={20} /> Start</>
                  )}
                </button> <button className="control-btn icon-btn" onClick={openSettings} title="Settings"> <Settings2 size={20} /> </button> </div>

              {/* Task Label */}
              <div 
                className="timer-task-label" 
                onClick={() => setIsTaskModalOpen(true)}
                style={{ cursor: 'pointer', padding: '10px 18px', borderRadius: '12px' }}
                title="Click to select or add task"
              > <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}> <span className="task-icon"><Clock size={18} aria-hidden="true" /></span> <span style={{ fontWeight: 700 }}>{currentTask.title}</span> <span style={{ fontSize: '0.8rem', color: '#FF7043', textDecoration: 'underline', marginLeft: '6px' }}>Change Task</span> </div> <div className="task-session">Session {currentTask.completedSessions + 1} of {currentTask.totalSessions}</div> </div> </div>

            {/* Stats Footer */}
            <div className="timer-stats-footer"> <div className="stat-box"> <span className="stat-title">TOTAL FOCUSED</span> <span className="stat-value">{stats.totalFocused}</span> </div> <div className="stat-box"> <span className="stat-title">SESSIONS</span> <span className="stat-value">{stats.sessionsToday} today</span> </div> <div className="stat-box"> <span className="stat-title">STREAK</span> <span className="stat-value">{stats.streakDays} Days</span> </div> </div> </div> </div> </div>

      {/* Settings Modal */}
      {isSettingsOpen && (
        <div className="modal-overlay"> <div className="modal-content settings-modal-box"> <div className="settings-modal-header"> <h3>Timer Settings</h3> <button className="close-btn" onClick={() => setIsSettingsOpen(false)} aria-label="Close timer settings"><X size={20} /></button> </div> <div className="settings-modal-body">
              {/* Duration Settings */}
              <div className="settings-group"> <label className="settings-group-label"><TimerReset size={16} /> DURATION SETTINGS</label> <div className="duration-inputs"> <div className="d-input"> <label>Focus</label> <input type="number" min="1" value={tempSettings.focus} onChange={(e) => setTempSettings({...tempSettings, focus: e.target.value})} /> </div> <div className="d-input"> <label>Short Break</label> <input type="number" min="1" value={tempSettings.shortBreak} onChange={(e) => setTempSettings({...tempSettings, shortBreak: e.target.value})} /> </div> <div className="d-input"> <label>Long Break</label> <input type="number" min="1" value={tempSettings.longBreak} onChange={(e) => setTempSettings({...tempSettings, longBreak: e.target.value})} /> </div> </div> </div>

              {/* Automation Settings */}
              <div className="settings-group"> <label className="settings-group-label"><Settings2 size={16} /> AUTOMATION</label> <div className="toggle-row"> <div> <h4>Auto-start focus session</h4> <p>Automatically start the next focus block</p> </div> <label className="switch"> <input type="checkbox" checked={tempSettings.autoFocus} onChange={(e) => setTempSettings({...tempSettings, autoFocus: e.target.checked})} /> <span className="slider round"></span> </label> </div> <div className="toggle-row"> <div> <h4>Auto-start break</h4> <p>Jump right into recovery time</p> </div> <label className="switch"> <input type="checkbox" checked={tempSettings.autoBreak} onChange={(e) => setTempSettings({...tempSettings, autoBreak: e.target.checked})} /> <span className="slider round"></span> </label> </div> </div> </div> <div className="settings-modal-footer"> <button className="btn-cancel" onClick={() => setIsSettingsOpen(false)}>Cancel</button> <button className="btn-save" onClick={saveSettings}>Save Settings</button> </div> </div> </div>
      )}

      {/* Task Selection / Creation Modal */}
      {isTaskModalOpen && (
        <div className="modal-overlay" onClick={() => setIsTaskModalOpen(false)}> <div className="modal-content settings-modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}> <div className="settings-modal-header"> <h3>Select or Add Focus Task</h3> <button className="close-btn" onClick={() => setIsTaskModalOpen(false)}><X size={18} /></button> </div> <form onSubmit={handleSaveTaskSelection}> <div className="settings-modal-body"> <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}> <button 
                    type="button" 
                    className={`timer-tab ${taskSelectMode === 'existing' ? 'active' : ''}`}
                    onClick={() => setTaskSelectMode('existing')}
                    style={{ flex: 1, padding: '8px' }}
                  >
                    Pick Existing Task
                  </button> <button 
                    type="button" 
                    className={`timer-tab ${taskSelectMode === 'new' ? 'active' : ''}`}
                    onClick={() => setTaskSelectMode('new')}
                    style={{ flex: 1, padding: '8px' }}
                  >
                    + Create New Task
                  </button> </div>

                {taskSelectMode === 'existing' ? (
                  <div className="settings-group"> <label className="settings-group-label">SELECT PENDING TASK</label>
                    {tasks.length === 0 ? (
                      <p className="timer-empty-task-msg">No existing tasks found. Switch to "+ Create New Task" above!</p>
                    ) : (
                      <select 
                        className="timer-task-select"
                        value={selectedExistingTaskId} 
                        onChange={(e) => setSelectedExistingTaskId(e.target.value)}
                      > <option value="">-- Choose a task to focus on --</option>
                        {tasks.filter(t => t.status !== 'completed').map(t => (
                          <option key={t.id || t._id} value={(t.id || t._id).toString()}>
                            {t.title} ({t.priority} priority)
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ) : (
                  <div className="settings-group"> <label className="settings-group-label">TASK TITLE</label> <input 
                      type="text" 
                      className="timer-task-input"
                      placeholder="e.g. Chapter 4 Algorithms Review" 
                      value={customTaskTitle} 
                      onChange={(e) => setCustomTaskTitle(e.target.value)}
                      required={taskSelectMode === 'new'}
                    /> </div>
                )}

                <div className="settings-group" style={{ marginTop: '15px' }}> <label className="settings-group-label">ESTIMATED POMODORO SESSIONS</label> <div className="d-input" style={{ width: '120px' }}> <input 
                      type="number" 
                      min="1" 
                      max="16" 
                      value={customTaskSessions} 
                      onChange={(e) => setCustomTaskSessions(e.target.value)} 
                    /> </div> </div> </div> <div className="settings-modal-footer"> <button type="button" className="btn-cancel" onClick={() => setIsTaskModalOpen(false)}>Cancel</button> <button type="submit" className="btn-save">Set as Focus Task</button> </div> </form> </div> </div>
      )}

    </div>
  );
}

export default FocusTimerPage;