import React from 'react';
import TaskCard from './TaskCard';
import './TaskManager.css';

function TaskColumn({ title, tasks, status, onDropTask, onTouchDragStart, isTouchOver }) {
  const onDragOver = (e) => {
    e.preventDefault();
  };

  const onDrop = (e) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('taskId');
    if (taskId) {
      onDropTask(taskId, status);
    }
  };

  return (
    <div
      className={`task-column ${isTouchOver ? 'touch-over' : ''}`}
      data-status={status}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="column-header">
        <h3>{title}</h3>
      </div>
      <div className="column-content scrollable">
        {tasks.map((task) => (
          <TaskCard
            key={task.id || task._id}
            task={task}
            onTouchDragStart={onTouchDragStart}
          />
        ))}
      </div>
    </div>
  );
}

export default TaskColumn;
