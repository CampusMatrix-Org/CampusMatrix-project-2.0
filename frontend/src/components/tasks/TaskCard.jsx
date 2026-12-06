import React from 'react';
import { CalendarDays, GripVertical, Clock } from 'lucide-react';
import './TaskManager.css';

function TaskCard({ task, onTouchDragStart }) {
  const taskId = (task.id || task._id)?.toString();

  const onDragStart = (e) => {
    e.dataTransfer.setData('taskId', taskId);
  };

  const onHandleTouchStart = (e) => {
    // Start a touch drag only from the dedicated handle so vertical scrolling
    // over the rest of the card keeps working normally.
    if (e.touches && e.touches.length === 1) {
      e.stopPropagation();
      onTouchDragStart?.(taskId);
    }
  };

  const priorityText = `${task.priority} Priority`.toUpperCase();

  const formattedDate = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : 'No Date';

  return (
    <div
      className={`task-card ${task.priority} ${task.status === 'completed' ? 'completed-card' : ''}`}
      draggable
      onDragStart={onDragStart}
    >
      <span className="task-drag-handle"
        role="button"
        aria-label="Drag task to another column"
        title="Drag to move"
        onTouchStart={onHandleTouchStart}
      ><GripVertical size={14} /></span>
      <span className={`badge badge-${task.priority}`}>{priorityText}</span>
      <h4>{task.title}</h4>
      {task.description && <p className="task-desc">{task.description}</p>}

      <div className="task-date">
        <span className="date-icon"><CalendarDays size={14} aria-hidden="true" /></span> {formattedDate} {task.dueTime ? <span className="task-time" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}><Clock size={13} aria-hidden="true" /> {task.dueTime}</span> : ''}
      </div>
    </div>
  );
}

export default TaskCard;
