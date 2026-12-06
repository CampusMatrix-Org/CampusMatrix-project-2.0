import React, { useState, useEffect } from 'react';
import { useTasks } from '../../context/TaskContext';
import TaskColumn from './TaskColumn';
import AddTaskModal from '../dashboard/AddTaskModal';
import { useSettings } from '../../context/SettingsContext';
import './TaskManager.css';

function TaskManager() {
  const { tasks, updateTaskStatus } = useTasks();
  const { t } = useSettings();
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Touch drag state — HTML5 drag events do not fire on touch devices, so we
  // run a small pointer-driven fallback that moves a card between columns.
  const [touchDrag, setTouchDrag] = useState(null);
  const [touchOverStatus, setTouchOverStatus] = useState(null);

  useEffect(() => {
    if (!touchDrag) return undefined;

    const statusAtPoint = (x, y) => {
      const el = document.elementFromPoint(x, y);
      const column = el && el.closest('.task-column');
      return column ? column.dataset.status : null;
    };

    const onTouchMove = (event) => {
      const touch = event.touches && event.touches[0];
      if (!touch) return;
      setTouchOverStatus(statusAtPoint(touch.clientX, touch.clientY));
      if (event.cancelable) event.preventDefault();
    };

    const finishDrag = () => {
      setTouchOverStatus((over) => {
        if (over && over !== touchDrag.status) {
          updateTaskStatus(touchDrag.taskId, over);
        }
        return null;
      });
      setTouchDrag(null);
    };

    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', finishDrag);
    document.addEventListener('touchcancel', finishDrag);

    return () => {
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', finishDrag);
      document.removeEventListener('touchcancel', finishDrag);
    };
  }, [touchDrag, updateTaskStatus]);

  // Column structure based on task status
  const columns = [
    { title: t('todo'), status: 'to-do', tasks: tasks.filter(t => t.status === 'to-do') },
    { title: t('inProgress'), status: 'in-progress', tasks: tasks.filter(t => t.status === 'in-progress') },
    { title: t('completed'), status: 'completed', tasks: tasks.filter(t => t.status === 'completed') },
  ];

  return (
    <div className={`task-manager ${touchDrag ? 'is-touch-dragging' : ''}`}>
      <div className="board-grid">
        {columns.map((column, index) => (
          <TaskColumn
            key={index}
            title={column.title}
            tasks={column.tasks}
            status={column.status}
            onDropTask={updateTaskStatus}
            onTouchDragStart={(taskId) => setTouchDrag({ taskId, status: column.status })}
            isTouchOver={touchOverStatus === column.status}
          />
        ))}
      </div>

      {/* Floating Add New Task Button */}
      <button className="fab-button" onClick={() => setIsModalOpen(true)}>+</button>

      {/* Reusable Add Task Modal */}
      <AddTaskModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
}

export default TaskManager;
