import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu, Search, Bell, Sun, Moon, ClipboardList, GraduationCap, BookOpen } from 'lucide-react';
import './Layout.css';
import { useSettings } from '../../context/SettingsContext';
import { useTasks } from '../../context/TaskContext';
import { useAuth } from '../../context/AuthContext';
import { useFocusTimer, formatTimerSeconds } from '../../context/FocusTimerContext';
import api from '../../services/api';

function Header() {
  const { t, isMobileMenuOpen, setIsMobileMenuOpen, isDarkMode, setIsDarkMode } = useSettings();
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

  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredTasks = (Array.isArray(tasks) ? tasks : []).filter((task) => {
    if (!task) return false;
    const title = typeof task.title === 'string' ? task.title.toLowerCase() : '';
    const description = typeof task.description === 'string' ? task.description.toLowerCase() : '';
    return title.includes(normalizedSearch) || description.includes(normalizedSearch);
  }).slice(0, 5);

  const getInitials = (name) => {
    const parts = String(name || 'Student').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return (parts[0] || 'S').slice(0, 2).toUpperCase();
  };

  const getTaskIcon = (type) => {
    if (type === 'exam') return <GraduationCap size={16} />;
    if (type === 'lecture') return <BookOpen size={16} />;
    return <ClipboardList size={16} />;
  };

  return (
    <header className="header">
      <button
        className="hamburger-btn"
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={isMobileMenuOpen}
        aria-controls="main-sidebar"
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
      >
        <Menu size={22} aria-hidden="true" />
      </button>
      <div className="search-container" ref={searchRef} role="search">
        <div className="search-bar">
          <span className="search-icon" aria-hidden="true"><Search size={18} /></span>
          <input
            type="text"
            aria-label="Search tasks and exams"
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
                  <div className="result-icon">{getTaskIcon(task.type)}</div>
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
            title="Focus Timer running in background - click to view"
          >
            <span className="header-timer-dot" />
            <span>{formatTimerSeconds(timerLeft)}</span>
          </button>
        )}
        <button
          type="button"
          className="notification-btn user-theme-toggle"
          title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={() => setIsDarkMode(!isDarkMode)}
        >
          {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <button
          type="button"
          className="notification-btn"
          onClick={() => navigate('/notifications')}
          title="Notifications"
          aria-label={unreadNotifCount > 0 ? `Notifications, ${unreadNotifCount} unread` : 'Notifications'}
        >
          <Bell size={20} aria-hidden="true" />
          {unreadNotifCount > 0 && <span className="notification-dot" aria-hidden="true">{unreadNotifCount > 9 ? '9+' : unreadNotifCount}</span>}
        </button>
        <div
          className="profile-section"
          onClick={() => navigate('/profile')}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              navigate('/profile');
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Open your profile"
          style={{ cursor: 'pointer' }}
        >
          <div className="profile-info">
            <h4 className="profile-name">{user?.fullName || 'Student'}</h4>
            <p className="profile-degree">{user?.degree || (user?.role === 'Admin' ? 'Administrator' : 'Student')}</p>
          </div>
          <div className="profile-avatar">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.fullName || 'Profile'} />
            ) : (
              <span className="profile-initials-small">{getInitials(user?.fullName)}</span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
