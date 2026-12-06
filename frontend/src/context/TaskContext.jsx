/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const TaskContext = createContext();

export const useTasks = () => useContext(TaskContext);

// Normalize MongoDB _id -> id so all components work uniformly
const normalizeTask = (task) => ({
  ...task,
  id: task._id?.toString() || task.id,
});

export const TaskProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    if (authLoading || !user) {
      return;
    }

    let cancelled = false;
    const fetchTasks = async () => {
      try {
        const response = await api.get('/tasks');
        // Backend returns: { success: true, count: N, data: [...tasks] }
        const raw = response.data?.data ?? response.data;
        const list = Array.isArray(raw) ? raw.map(normalizeTask) : [];
        if (!cancelled) {
          setTasks(list);
        }
      } catch (error) {
        console.warn('Failed to fetch tasks from API:', error);
        if (!cancelled) {
          setTasks([]);
        }
      }
    };
    fetchTasks();
    return () => { cancelled = true; };
  }, [user, authLoading]);

  const addTask = async (newTask) => {
    const response = await api.post('/tasks', newTask);
    const created = response.data?.data ?? response.data;
    if (!created || typeof created !== 'object' || (!created._id && !created.id)) {
      throw new Error(response.data?.message || 'Unexpected response from server while creating task.');
    }
    const normalized = normalizeTask(created);
    setTasks((prevTasks) => [...prevTasks, normalized]);
    window.dispatchEvent(new Event('notifications-updated'));
    return normalized;
  };

  const getId = (task) => task._id?.toString() || task.id?.toString();

  // Mutations only touch local state after the API confirms the write. If the
  // request fails the UI stays consistent with the database instead of showing
  // an edit that silently disappears on the next refresh. They return a
  // boolean so callers can surface their own error message when needed.
  const updateTaskStatus = async (taskId, newStatus) => {
    const id = taskId?.toString();
    if (!id) return false;
    try {
      await api.patch(`/tasks/${id}`, { status: newStatus });
    } catch (error) {
      console.warn('Failed to update task status in API.', error);
      return false;
    }
    setTasks((prevTasks) =>
      prevTasks.map((task) => (getId(task) === id ? { ...task, status: newStatus } : task))
    );
    return true;
  };

  const updateTaskDate = async (taskId, newDate) => {
    const id = taskId?.toString();
    if (!id) return false;
    let iso;
    try {
      iso = newDate instanceof Date ? newDate.toISOString() : newDate;
    } catch {
      return false;
    }
    try {
      await api.patch(`/tasks/${id}`, { dueDate: iso });
    } catch (error) {
      console.warn('Failed to update task date in API.', error);
      return false;
    }
    setTasks((prevTasks) =>
      prevTasks.map((task) => (getId(task) === id ? { ...task, dueDate: iso } : task))
    );
    return true;
  };

  const updateTask = async (updatedTask) => {
    const id = getId(updatedTask);
    if (!id) return false;
    try {
      await api.put(`/tasks/${id}`, updatedTask);
    } catch (error) {
      console.warn('Failed to replace task in API.', error);
      return false;
    }
    setTasks((prevTasks) =>
      prevTasks.map((task) => (getId(task) === id ? { ...updatedTask, id } : task))
    );
    return true;
  };

  const deleteTask = async (taskId) => {
    const id = taskId?.toString();
    if (!id) return false;
    try {
      await api.delete(`/tasks/${id}`);
    } catch (error) {
      console.warn('Failed to delete task in API.', error);
      return false;
    }
    setTasks((prevTasks) => prevTasks.filter((task) => getId(task) !== id));
    return true;
  };

  const activeTasks = user ? tasks : [];

  return (
    <TaskContext.Provider value={{ tasks: activeTasks, addTask, updateTaskStatus, updateTaskDate, updateTask, deleteTask }}>
      {children}
    </TaskContext.Provider>
  );
};
