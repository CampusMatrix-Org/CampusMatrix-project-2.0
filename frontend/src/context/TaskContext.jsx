/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const TaskContext = createContext();

export const useTasks = () => useContext(TaskContext);

const fallbackTasks = [
  { id: 1, title: 'B-Tree Implementation', description: 'Advanced Algorithms', status: 'to-do', priority: 'high', dueDate: '2026-04-10T10:00:00Z', type: 'task' },
  { id: 2, title: 'Normalization Report', description: 'Database Systems', status: 'to-do', priority: 'medium', dueDate: '2026-04-12T14:00:00Z', type: 'task' },
  { id: 3, title: 'Midterm Exam: Macroeconomics', description: 'Hall B', status: 'to-do', priority: 'high', dueDate: '2026-04-15T09:00:00Z', type: 'exam', target: 'A' },
  { id: 4, title: 'Lecture: CS501', description: 'Main Auditorium', status: 'completed', priority: 'low', dueDate: '2026-04-06T08:00:00Z', type: 'lecture' },
  { id: 5, title: 'Library Session', description: 'Group Work', status: 'to-do', priority: 'medium', dueDate: '2026-04-08T11:00:00Z', type: 'lecture' },
  { id: 6, title: 'Lab: React Basics', description: 'Computer Lab 3', status: 'in-progress', priority: 'medium', dueDate: '2026-04-14T13:00:00Z', type: 'lecture' },
];

// Normalize MongoDB _id -> id so all components work uniformly
const normalizeTask = (task) => ({
  ...task,
  id: task._id?.toString() || task.id,
});

export const TaskProvider = ({ children }) => {
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const response = await api.get('/tasks');
        // Backend returns: { success: true, count: N, data: [...tasks] }
        const raw = response.data?.data ?? response.data;
        const list = Array.isArray(raw) ? raw.map(normalizeTask) : [];
        setTasks(list.length > 0 ? list : fallbackTasks);
      } catch (error) {
        console.warn('Failed to fetch tasks from API. Loading fallback data.', error);
        setTasks(fallbackTasks);
      }
    };
    fetchTasks();
  }, []);

  const addTask = async (newTask) => {
    try {
      const response = await api.post('/tasks', newTask);
      // Backend returns: { success: true, data: task }
      const created = response.data?.data ?? response.data;
      setTasks((prevTasks) => [...prevTasks, normalizeTask(created)]);
    } catch (error) {
      console.warn('Failed to add task to API. Adding locally.', error);
      const taskWithId = { ...newTask, id: Date.now(), type: newTask.type || 'task' };
      setTasks((prevTasks) => [...prevTasks, taskWithId]);
    }
  };

  const getId = (task) => task._id?.toString() || task.id?.toString();

  const updateTaskStatus = async (taskId, newStatus) => {
    const id = taskId?.toString();
    try {
      await api.patch(`/tasks/${id}`, { status: newStatus });
    } catch (error) {
      console.warn('Failed to update task status in API. Updating locally.', error);
    }
    setTasks((prevTasks) =>
      prevTasks.map((task) => (getId(task) === id ? { ...task, status: newStatus } : task))
    );
  };

  const updateTaskDate = async (taskId, newDate) => {
    const id = taskId?.toString();
    const iso = newDate instanceof Date ? newDate.toISOString() : newDate;
    try {
      await api.patch(`/tasks/${id}`, { dueDate: iso });
    } catch (error) {
      console.warn('Failed to update task date in API. Updating locally.', error);
    }
    setTasks((prevTasks) =>
      prevTasks.map((task) => (getId(task) === id ? { ...task, dueDate: iso } : task))
    );
  };

  const updateTask = async (updatedTask) => {
    const id = getId(updatedTask);
    try {
      await api.put(`/tasks/${id}`, updatedTask);
    } catch (error) {
      console.warn('Failed to replace task in API. Updating locally.', error);
    }
    setTasks((prevTasks) =>
      prevTasks.map((task) => (getId(task) === id ? { ...updatedTask, id } : task))
    );
  };

  const deleteTask = async (taskId) => {
    const id = taskId?.toString();
    try {
      await api.delete(`/tasks/${id}`);
    } catch (error) {
      console.warn('Failed to delete task in API. Deleting locally.', error);
    }
    setTasks((prevTasks) => prevTasks.filter((task) => getId(task) !== id));
  };

  return (
    <TaskContext.Provider value={{ tasks, addTask, updateTaskStatus, updateTaskDate, updateTask, deleteTask }}>
      {children}
    </TaskContext.Provider>
  );
};
