import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import './Layout.css';
import { useSettings } from '../../context/SettingsContext';
import { useTasks } from '../../context/TaskContext';
import { useAuth } from '../../context/AuthContext';
import { useFocusTimer, formatTimerSeconds } from '../../context/FocusTimerContext';
import api from '../../services/api';

function Header() {
  const { t, isMobileMenuOpen, setIsMobileMenuOpen } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const { tasks } = useTasks();
  const { user } = useAuth();
  const { isActive: isTimerActive, timeLeft: timerLeft, mode: timerMode } = useFocusTimer();
  const [searchTerm, setSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchUnread = async () => {
      try {
        const res = await api.get('/notifications');
        const list = Array.isArray(res.data) ? res.data : [];
        const unread = list.filter(n => !n.read && !n.isRead).length;
        if (!cancelled) setUnreadNotifCount(unread);
      } catch (err) {
        console.warn('Could not fetch unread notification count in Header', err);
      }
    };
    fetchUnread();
    const handleRefresh = () => fetchUnread();
    window.addEventListener('notifications-updated', handleRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener('notifications-updated', handleRefresh);
    };
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    if (value.trim() !== '') {
      setIsDropdownOpen(true);
    } else {
      setIsDropdownOpen(false);
    }
  };

  const handleResultClick = (task) => {
    setSearchTerm('');
    setIsDropdownOpen(false);
    if (task.type === 'exam') {
      navigate('/exam-countdown');
    } else {
      navigate('/task-manager');
    }
  };

  const filteredTasks = tasks.filter(t => 
    t.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (t.description && t.description.toLowerCase().includes(searchTerm.toLowerCase()))
  ).slice(0, 5);

  return (
    <header className="header">
      <button 
        className="hamburger-btn" 
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      >
        ☰
      </button>
      <div className="search-container" ref={searchRef}>
        <div className="search-bar">
          <span className="search-icon">🔍</span>
          <input 
            type="text" 
            placeholder={t('searchPlaceholder')} 
            value={searchTerm}
            onChange={handleSearchChange}
            onFocus={() => { if(searchTerm.trim() !== '') setIsDropdownOpen(true); }}
          />
        </div>

        {isDropdownOpen && searchTerm.trim() !== '' && (
          <div className="search-dropdown">
            {filteredTasks.length > 0 ? (
              filteredTasks.map(task => (
                <div key={task.id} className="search-result-item" onClick={() => handleResultClick(task)}>
                  <div className="result-icon">{task.type === 'exam' ? '📅' : task.type === 'lecture' ? '🏫' : '📝'}</div>
                  <div className="result-info">
                    <h4>{task.title}</h4>
                    <p>{task.type}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="search-no-results">No results found for "{searchTerm}"</div>
            )}
          </div>
        )}
      </div>

      <div className="header-right">
        {isTimerActive && location.pathname !== '/focus-timer' && (
          <button
            type="button"
            className={`header-timer-pill ${timerMode}`}
            onClick={() => navigate('/focus-timer')}
            title="Focus Timer running in background — click to view"
          >
            <span className="header-timer-dot" />
            <span>⏱️ {formatTimerSeconds(timerLeft)}</span>
          </button>
        )}
        <button className="notification-btn" onClick={() => navigate('/notifications')} title="Notifications">
          🔔 {unreadNotifCount > 0 && <span className="notification-dot">{unreadNotifCount > 9 ? '9+' : unreadNotifCount}</span>}
        </button>
        <div className="profile-section" onClick={() => navigate('/profile')} style={{ cursor: 'pointer' }}>
          <div className="profile-info">
            <h4 className="profile-name">{user?.fullName || 'Student'}</h4>
            <p className="profile-degree">{user?.degree || (user?.role === 'Admin' ? 'Administrator' : 'Student')}</p>
          </div>
          <div className="profile-avatar">
            <img 
              src={user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.fullName || 'Student')}&background=FF7043&color=fff`} 
              alt={user?.fullName || 'Profile'} 
            />
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;