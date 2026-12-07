import React, { useState } from 'react';
import { X, CalendarDays, FileText, Pin, CheckCircle2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop';

// Vite-safe modern imports for date-fns
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale'; 

import { useTasks } from '../../context/TaskContext';

// CSS imports
import 'react-big-calendar/lib/css/react-big-calendar.css';
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css';
import './Calendar.css';
import '../dashboard/Modal.css'; 

const locales = { 'en-US': enUS };

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

const dragAndDropFn = typeof withDragAndDrop === 'function' ? withDragAndDrop : withDragAndDrop.default;
const DragAndDropCalendar = dragAndDropFn(Calendar);

const CustomToolbar = (toolbar) => {
  const goToView = (view) => {
    toolbar.onView(view);
  };

  const goToBack = () => {
    toolbar.onNavigate('PREV');
  };

  const goToNext = () => {
    toolbar.onNavigate('NEXT');
  };

  const goToCurrent = () => {
    toolbar.onNavigate('TODAY');
  };

  return (
    <div className="rbc-toolbar"> <div className="rbc-nav-group" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}> <button type="button" onClick={goToBack} title="Previous">&lt;</button> <button type="button" onClick={goToCurrent}>Today</button> <button type="button" onClick={goToNext} title="Next">&gt;</button> </div> <span className="rbc-toolbar-label" style={{ fontWeight: '800', fontSize: '1.2rem' }}>
        {toolbar.label}
      </span> <span className="rbc-btn-group"> <button className={toolbar.view === 'month' ? 'rbc-active' : ''} onClick={() => goToView('month')}>Month</button> <button className={toolbar.view === 'week' ? 'rbc-active' : ''} onClick={() => goToView('week')}>Week</button> <button className={toolbar.view === 'day' ? 'rbc-active' : ''} onClick={() => goToView('day')}>Day</button> <button className={toolbar.view === 'agenda' ? 'rbc-active' : ''} onClick={() => goToView('agenda')}>Agenda</button> </span> </div>
  );
};

function CalendarWidget() {
  const { tasks, updateTaskDate, updateTaskStatus } = useTasks();
  const [currentView, setCurrentView] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth <= 768 ? 'agenda' : 'month'
  );
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [rescheduleError, setRescheduleError] = useState('');

  const toDateInputValue = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  };

  const events = tasks
    .filter(task => {
      if (!task.dueDate) return false;
      const parsed = new Date(task.dueDate);
      return !Number.isNaN(parsed.getTime());
    })
    .map(task => {
      const start = new Date(task.dueDate);
      // If task has dueTime (e.g., "14:30") or non-midnight hour, assign accurate time
      if (task.dueTime && typeof task.dueTime === 'string' && task.dueTime.includes(':')) {
        const [hours, minutes] = task.dueTime.split(':');
        start.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
      }
      const end = new Date(start.getTime() + 60 * 60 * 1000); // 1-hour block
      const hasSpecificTime = Boolean(task.dueTime) || (start.getHours() !== 0 || start.getMinutes() !== 0);

      return {
        ...task, 
        start,
        end,
        allDay: !hasSpecificTime
      };
    });

  const onEventDrop = ({ event, start }) => {
    updateTaskDate(event.id, start);
  };


  const onSelectEvent = (event) => {
    setRescheduleError('');
    setSelectedEvent(event);
  };

  const handleReschedule = async (e) => {
    const value = e.target.value;
    if (!value || !selectedEvent) return;
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) return;

    const previous = new Date(selectedEvent.start);
    const next = new Date(year, month - 1, day, 0, 0, 0, 0);
    if (!Number.isNaN(previous.getTime()) && !selectedEvent.allDay) {
      next.setHours(previous.getHours(), previous.getMinutes(), 0, 0);
    }

    setRescheduleError('');
    const saved = await updateTaskDate(selectedEvent.id, next);
    if (saved) {
      setSelectedEvent((prev) => (prev ? { ...prev, start: next, end: new Date(next.getTime() + 60 * 60 * 1000) } : prev));
    } else {
      setRescheduleError('Could not move this task. Please try again.');
    }
  };


  const handleMarkDone = () => {
    if (selectedEvent) {
      updateTaskStatus(selectedEvent.id, 'completed');
      setSelectedEvent(null); 
    }
  };

  const eventStyleGetter = (event) => {
    let backgroundColor = '#4CAF50'; 
    if (event.type === 'exam') backgroundColor = '#FF5252'; 
    if (event.type === 'lecture') backgroundColor = '#2196F3'; 

    const isCompleted = event.status === 'completed';

    return {
      style: {
        backgroundColor,
        borderRadius: '8px',
        opacity: isCompleted ? 0.5 : 0.9, 
        textDecoration: isCompleted ? 'line-through' : 'none', 
        color: 'white',
        border: 'none',
        display: 'block',
        fontSize: '0.8rem',
        fontWeight: '600',
        padding: '2px 5px'
      }
    };
  };

  return (
    <div className="widget-card flex-col calendar-widget-card"> <div className="widget-header"> <h3>Visualizing your academic success</h3> </div> <div className="calendar-container"> <DragAndDropCalendar
          localizer={localizer}
          events={events}
          date={currentDate}
          onNavigate={(newDate) => setCurrentDate(newDate)}
          onEventDrop={onEventDrop}
          onSelectEvent={onSelectEvent} 
          resizable={false}
          style={{ height: '100%' }}
          eventPropGetter={eventStyleGetter}
          view={currentView}
          onView={setCurrentView}
          views={['month', 'week', 'day', 'agenda']}
          components={{
            toolbar: CustomToolbar
          }}
        /> </div> <div className="calendar-legend"> <span className="legend-item"><div className="color-box blue"></div> Lectures</span> <span className="legend-item"><div className="color-box red"></div> Exams</span> <span className="legend-item"><div className="color-box green"></div> Personal Study</span> </div>

      {selectedEvent && createPortal(
        <div className="modal-overlay" onClick={() => setSelectedEvent(null)}> <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ width: 'min(380px, 92vw)' }}> <button className="modal-close" onClick={() => setSelectedEvent(null)} aria-label="Close"><X size={18} /></button> <div className="modal-header"> <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}> <div className={`color-box ${selectedEvent.type === 'exam' ? 'red' : selectedEvent.type === 'lecture' ? 'blue' : 'green'}`}></div> <span style={{ fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', color: '#888' }}>
                  {selectedEvent.type}
                </span> </div> <h2 style={{ fontSize: '1.4rem', margin: '0' }}>{selectedEvent.title}</h2> </div> <div style={{ marginBottom: '25px', color: '#636E72', fontSize: '0.9rem', lineHeight: '1.6' }}> <p style={{ margin: '8px 0' }}><strong><CalendarDays size={14} aria-hidden="true" /> Date:</strong> {new Date(selectedEvent.start).toLocaleDateString()}</p> <p style={{ margin: '8px 0' }}><strong><FileText size={14} aria-hidden="true" /> Details:</strong> {selectedEvent.description}</p> <p style={{ margin: '8px 0' }}><strong><Pin size={14} aria-hidden="true" /> Status:</strong> <span style={{ textTransform: 'capitalize' }}>{selectedEvent.status}</span></p> <div className="calendar-reschedule"> <label htmlFor="calendar-reschedule-date"><CalendarDays size={14} aria-hidden="true" /> Move to another day</label> <input id="calendar-reschedule-date" type="date" value={toDateInputValue(selectedEvent.start)} onChange={handleReschedule} /> {rescheduleError && <p className="calendar-reschedule-error">{rescheduleError}</p>} <p className="calendar-reschedule-hint">On desktop you can also drag tasks between days.</p> </div> </div>

            {selectedEvent.status !== 'completed' ? (
              <button className="btn-primary" onClick={handleMarkDone} style={{ backgroundColor: '#4CAF50' }}>
                Mark Done
              </button>
            ) : (
              <div style={{ textAlign: 'center', padding: '12px', background: '#E8F5E9', color: '#2E7D32', borderRadius: '12px', fontWeight: '700' }}>
                <CheckCircle2 size={16} aria-hidden="true" /> Task is Completed
              </div>
            )}
          </div> </div>,
        document.body
      )}
    </div>
  );
}

export default CalendarWidget;