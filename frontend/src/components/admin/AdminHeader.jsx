import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Bell, Sun, Moon } from 'lucide-react';
import '../layout/Layout.css';
import { useAdmin } from '../../context/AdminContext';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const staticNavSearch = [
  { id: 'page-settings', title: 'System Settings', type: 'Page', path: '/admin/settings' },
  { id: 'page-users', title: 'Student Management', type: 'Page', path: '/admin/users' },
  { id: 'page-resources', title: 'Resource Moderation', type: 'Page', path: '/admin/resources' },
  { id: 'page-notifs', title: 'Notifications', type: 'Page', path: '/admin/notifications' },
];

function AdminHeader() {
  const navigate = useNavigate();
  const { adminData, isMobileMenuOpen, setIsMobileMenuOpen } = useAdmin();
  const { isDarkMode, toggleTheme } = useTheme();
  const { user } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchData, setSearchData] = useState(staticNavSearch);
  const [hasUnreadAlerts, setHasUnreadAlerts] = useState(false);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!user || user.role !== 'Admin') return;
    let cancelled = false;

    const loadHeaderData = async () => {
      try {
        const [studentsRes, resourcesRes, notifsRes] = await Promise.allSettled([
          api.get('/admin/students'),
          api.get('/admin/resources'),
          api.get('/notifications')
        ]);

        if (cancelled) return;

        const dynamicItems = [...staticNavSearch];
        if (studentsRes.status === 'fulfilled' && Array.isArray(studentsRes.value.data)) {
          studentsRes.value.data.forEach(s => {
            dynamicItems.push({
              id: `stu-${s.id}`,
              title: `${s.name} (${s.studentId || s.email})`,
              type: 'Student',
              path: '/admin/users'
            });
          });
        }
        if (resourcesRes.status === 'fulfilled' && Array.isArray(resourcesRes.value.data)) {
          resourcesRes.value.data.forEach(r => {
            dynamicItems.push({
              id: `res-${r.id}`,
              title: r.title,
              type: 'Resource',
              path: '/admin/resources'
            });
          });
        }
        setSearchData(dynamicItems);

        if (notifsRes.status === 'fulfilled' && Array.isArray(notifsRes.value.data)) {
          setHasUnreadAlerts(notifsRes.value.data.some(n => !n.read && !n.isRead));
        }
      } catch (err) {
        console.warn('Could not load admin header search data:', err);
      }
    };

    loadHeaderData();
    const handleRefresh = () => loadHeaderData();
    window.addEventListener('notifications-updated', handleRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener('notifications-updated', handleRefresh);
    };
  }, [user]);

  const filteredResults = searchData.filter(item =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    if (e.target.value.trim().length > 0) {
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  const handleSuggestionClick = (path) => {
    navigate(path);
    setSearchQuery('');
    setShowSuggestions(false);
  };

  const getInitials = (name) => {
    if (!name || typeof name !== 'string') return 'AU';
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase() || 'AU';
  };

  return (
    <header className="header">
      <button
        className="hamburger-btn"
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        aria-label="Open menu"
      ><Menu size={22} /></button>
      <div className="search-container" ref={searchRef}>
        <div className="search-bar" style={{ position: 'relative' }}>
          <span className="search-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </span>
          <input
            type="text"
            placeholder="Search students, resources, pages..."
            value={searchQuery}
            onChange={handleSearchChange}
            onFocus={() => searchQuery.trim().length > 0 && setShowSuggestions(true)}
          />

          {showSuggestions && (
            <div className="search-suggestions-dropdown" style={{
              position: 'absolute',
              top: '110%',
              left: 0,
              width: '100%',
              backgroundColor: isDarkMode ? '#1E1E1E' : '#FFFFFF',
              border: isDarkMode ? '1px solid #333' : '1px solid #E0E0E0',
              borderRadius: '8px',
              boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
              zIndex: 1000,
              maxHeight: '300px',
              overflowY: 'auto'
            }}>
              {filteredResults.length > 0 ? (
                filteredResults.map(item => (
                  <div
                    key={item.id}
                    className="suggestion-item"
                    onClick={() => handleSuggestionClick(item.path)}
                    style={{
                      padding: '12px 15px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      borderBottom: isDarkMode ? '1px solid #333' : '1px solid #F0F0F0',
                      color: isDarkMode ? '#FFF' : '#333',
                      transition: 'background-color 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = isDarkMode ? '#2A2A2A' : '#F5F5F5'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <span style={{ fontSize: '14px', fontWeight: '500' }}>{item.title}</span>
                    <span style={{
                      fontSize: '11px',
                      padding: '3px 8px',
                      backgroundColor: isDarkMode ? '#333' : '#EAEAEA',
                      borderRadius: '12px',
                      color: isDarkMode ? '#AAA' : '#666',
                      fontWeight: '600',
                      textTransform: 'uppercase'
                    }}>
                      {item.type}
                    </span>
                  </div>
                ))
              ) : (
                <div style={{ padding: '15px', textAlign: 'center', color: '#888', fontSize: '14px' }}>
                  No results found for "{searchQuery}"
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="header-right">
        <button className="notification-btn" title="Notifications" aria-label="Notifications" onClick={() => navigate('/admin/notifications')}>
          <Bell size={20} />
          {hasUnreadAlerts && <span className="notification-dot" style={{ background: '#F5222D' }}></span>}
        </button>

        <button className="notification-btn admin-theme-toggle" title="Toggle Theme" aria-label="Toggle theme" onClick={toggleTheme}>
          {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <button
          type="button"
          className="profile-section admin-profile-trigger"
          onClick={() => navigate('/admin/profile')}
          title="View / edit admin profile"
          aria-label="Open admin profile"
          style={{ background: 'transparent', border: 'none', font: 'inherit' }}
        >
          <div className="profile-info" style={{ textAlign: 'right', marginRight: '12px' }}>
            <h4 className="profile-name" style={{ margin: 0, fontSize: '14px', color: isDarkMode ? '#FFF' : '#1A1A1A' }}>
              {adminData?.fullName || 'Admin User'}
            </h4>
            <p className="profile-degree" style={{ margin: 0, fontSize: '12px', color: '#888' }}>
              {adminData?.email || 'admin@campusmatrix.edu'}
            </p>
          </div>

          <div className="profile-avatar" style={{
            width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#FFE0E0',
            color: '#E64A19', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '14px',
            overflow: 'hidden'
          }}>
            {adminData?.profilePhoto ? (
              <img src={adminData.profilePhoto} alt="Admin" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              getInitials(adminData?.fullName)
            )}
          </div>
        </button>
      </div>
    </header>
  );
}

export default AdminHeader;
