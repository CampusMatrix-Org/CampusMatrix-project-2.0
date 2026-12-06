/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';
import { showDesktopNotification } from '../utils/desktopNotifications';

const FocusTimerContext = createContext();

export const useFocusTimer = () => useContext(FocusTimerContext);

const STORAGE_KEY = 'cm_focus_timer_state';

const DEFAULT_SETTINGS = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
  autoFocus: false,
  autoBreak: false,
  sound: 'Bell'
};

const DEFAULT_TASK = {
  title: 'Self-Directed Study Session',
  totalSessions: 4,
  completedSessions: 0
};

export const formatTimerSeconds = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const getModeDurationSeconds = (mode, settings) => {
  if (mode === 'shortBreak') return settings.shortBreak * 60;
  if (mode === 'longBreak') return settings.longBreak * 60;
  return settings.focus * 60;
};

const playTimerChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);
      gain.gain.setValueAtTime(0.001, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.46);
    });
  } catch {
    // Ignore audio context errors when browser blocks autoplay
  }
};

export const FocusTimerProvider = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id || user?._id || null;

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [mode, setMode] = useState('focus');
  const [timeLeft, setTimeLeft] = useState(DEFAULT_SETTINGS.focus * 60);
  const [isActive, setIsActive] = useState(false);
  const [endTime, setEndTime] = useState(null);
  const [currentTask, setCurrentTask] = useState(DEFAULT_TASK);
  const [stats, setStats] = useState({ totalFocused: '0m', sessionsToday: 0, streakDays: 0 });
  const [completionBanner, setCompletionBanner] = useState('');

  const completingRef = useRef(false);
  const hydratedUserRef = useRef(null);

  const fetchStats = useCallback(async () => {
    if (!userId) return;
    try {
      const response = await api.get('/focus/stats');
      const payload = response.data?.data || response.data;
      if (payload && payload.totalFocused !== undefined) {
        setStats(payload);
      }
    } catch (err) {
      console.warn('Failed to fetch focus stats:', err);
    }
  }, [userId]);

  // Restore saved background timer state for the logged-in user (or reset on logout)
  useEffect(() => {
    if (!userId) {
      hydratedUserRef.current = null;
      setIsActive(false);
      setEndTime(null);
      setMode('focus');
      setSettings(DEFAULT_SETTINGS);
      setTimeLeft(DEFAULT_SETTINGS.focus * 60);
      setCurrentTask(DEFAULT_TASK);
      setStats({ totalFocused: '0m', sessionsToday: 0, streakDays: 0 });
      localStorage.removeItem(STORAGE_KEY);
      return;
    }

    if (hydratedUserRef.current === userId) return;
    hydratedUserRef.current = userId;

    fetchStats();

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.userId !== userId) return;

      const restoredSettings = { ...DEFAULT_SETTINGS, ...(saved.settings || {}) };
      const restoredMode = saved.mode || 'focus';
      const restoredTask = { ...DEFAULT_TASK, ...(saved.currentTask || {}) };

      setSettings(restoredSettings);
      setMode(restoredMode);
      setCurrentTask(restoredTask);

      if (saved.isActive && saved.endTime) {
        const remaining = Math.max(0, Math.ceil((saved.endTime - Date.now()) / 1000));
        setTimeLeft(remaining);
        setEndTime(saved.endTime);
        setIsActive(true);
      } else {
        const fallbackSecs = getModeDurationSeconds(restoredMode, restoredSettings);
        setTimeLeft(typeof saved.timeLeft === 'number' ? saved.timeLeft : fallbackSecs);
        setEndTime(null);
        setIsActive(false);
      }
    } catch {
      // Ignore malformed localStorage state
    }
  }, [userId, fetchStats]);

  // Persist timer state whenever relevant fields change
  useEffect(() => {
    if (!userId || hydratedUserRef.current !== userId) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          userId,
          settings,
          mode,
          timeLeft,
          isActive,
          endTime,
          currentTask
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [userId, settings, mode, timeLeft, isActive, endTime, currentTask]);

  // Completion handler (runs once per completed countdown, even from background/tab switch)
  const completeCurrentSession = useCallback(async () => {
    if (completingRef.current) return;
    completingRef.current = true;

    const completedMode = mode;
    const durationMinutes =
      completedMode === 'focus'
        ? settings.focus
        : completedMode === 'shortBreak'
        ? settings.shortBreak
        : settings.longBreak;
    const apiMode =
      completedMode === 'shortBreak'
        ? 'short-break'
        : completedMode === 'longBreak'
        ? 'long-break'
        : 'focus';

    const endedAt = new Date();
    const startedAt = new Date(endedAt.getTime() - durationMinutes * 60 * 1000);

    playTimerChime();

    const title = completedMode === 'focus' ? 'Focus Session Complete!' : 'Break Complete!';
    const body =
      completedMode === 'focus'
        ? `Great work! Completed ${durationMinutes}m focus session on "${currentTask.title}".`
        : `Your ${durationMinutes}m break is over. Ready to focus?`;

    showDesktopNotification({ title, body, tag: 'cm-focus-timer' });
    setCompletionBanner(`${title} ${body}`);

    if (completedMode === 'focus') {
      setCurrentTask((prev) => ({
        ...prev,
        completedSessions: Math.min(prev.totalSessions, prev.completedSessions + 1)
      }));
    }

    if (completedMode === 'focus' && settings.autoBreak) {
      const nextSecs = settings.shortBreak * 60;
      setMode('shortBreak');
      setTimeLeft(nextSecs);
      setEndTime(Date.now() + nextSecs * 1000);
      setIsActive(true);
    } else if (completedMode !== 'focus' && settings.autoFocus) {
      const nextSecs = settings.focus * 60;
      setMode('focus');
      setTimeLeft(nextSecs);
      setEndTime(Date.now() + nextSecs * 1000);
      setIsActive(true);
    } else {
      setIsActive(false);
      setEndTime(null);
      setTimeLeft(0);
    }

    try {
      await api.post('/study-sessions', {
        mode: apiMode,
        durationMinutes,
        startedAt: startedAt.toISOString(),
        endedAt: endedAt.toISOString(),
        completed: true
      });
      await fetchStats();
    } catch (err) {
      console.warn('Could not record study session:', err);
    } finally {
      completingRef.current = false;
    }
  }, [mode, settings, currentTask.title, fetchStats]);

  // Wall-clock accurate background ticker (resistant to tab throttling & page switches)
  useEffect(() => {
    if (!isActive || !endTime) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining <= 0) {
        completeCurrentSession();
      }
    };

    tick();
    const interval = setInterval(tick, 500);
    const onVisibility = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isActive, endTime, completeCurrentSession]);

  // Reflect active countdown in browser tab title
  useEffect(() => {
    if (isActive && userId) {
      const label = mode === 'focus' ? 'Focus' : 'Break';
      document.title = `(${formatTimerSeconds(timeLeft)}) ${label} - CampusMatrix`;
    } else {
      document.title = 'CampusMatrix';
    }
    return () => {
      document.title = 'CampusMatrix';
    };
  }, [isActive, timeLeft, mode, userId]);

  const toggleTimer = () => {
    setCompletionBanner('');
    if (isActive) {
      const remaining = endTime
        ? Math.max(0, Math.ceil((endTime - Date.now()) / 1000))
        : timeLeft;
      setTimeLeft(remaining);
      setEndTime(null);
      setIsActive(false);
    } else {
      const baseSeconds = timeLeft > 0 ? timeLeft : getModeDurationSeconds(mode, settings);
      setTimeLeft(baseSeconds);
      setEndTime(Date.now() + baseSeconds * 1000);
      setIsActive(true);
    }
  };

  const resetTimer = () => {
    setCompletionBanner('');
    setIsActive(false);
    setEndTime(null);
    setTimeLeft(getModeDurationSeconds(mode, settings));
  };

  const handleModeSwitch = useCallback(
    (newMode) => {
      setCompletionBanner('');
      setMode(newMode);
      setIsActive(false);
      setEndTime(null);
      setTimeLeft(getModeDurationSeconds(newMode, settings));
    },
    [settings]
  );

  const updateSettings = (newSettings) => {
    setCompletionBanner('');
    setSettings(newSettings);
    setIsActive(false);
    setEndTime(null);
    setTimeLeft(getModeDurationSeconds(mode, newSettings));
  };

  return (
    <FocusTimerContext.Provider
      value={{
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
      }}
    >
      {children}
    </FocusTimerContext.Provider>
  );
};
