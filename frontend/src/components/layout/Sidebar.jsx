import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, CheckSquare, CalendarDays, BookOpen, Bot, Settings, Diamond } from 'lucide-react';
import './Layout.css';
import { useSettings } from '../../context/SettingsContext';

function Sidebar() {
  const location = useLocation();
  const { t, isMobileMenuOpen, setIsMobileMenuOpen } = useSettings();

  const navItems = [
    { tKey: 'dashboard', path: '/dashboard', icon: LayoutDashboard },
    { tKey: 'tasks', path: '/tasks', icon: CheckSquare },
    { tKey: 'calendar', path: '/calendar', icon: CalendarDays },
    { tKey: 'studyTools', path: '/study-tools', icon: BookOpen },
    { tKey: 'aiAssistant', path: '/ai-assistant', icon: Bot },
    { tKey: 'settings', path: '/settings', icon: Settings },
  ];

  return (
    <>
      {isMobileMenuOpen && (
        <div className="mobile-overlay" onClick={() => setIsMobileMenuOpen(false)}></div>
      )}
      <div id="main-sidebar" className={`sidebar ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-logo">
          <span className="logo-icon" aria-hidden="true"><Diamond size={20} /></span>
          <h2>CampusMatrix</h2>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.tKey}
                to={item.path}
                className={`nav-item ${active ? 'active' : ''}`}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <span className="nav-icon" aria-hidden="true"><Icon size={20} /></span>
                <span>{t(item.tKey)}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}

export default Sidebar;
