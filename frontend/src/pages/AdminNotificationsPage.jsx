import React, { useState, useEffect } from 'react';
import './AdminNotificationsPage.css';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import api from '../services/api';

const AdminNotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');

  const deriveGroup = (n) => {
    if (n.group) return n.group;
    const time = (n.time || '').toLowerCase();
    if (time.includes('just now') || time.includes('min') || (time.includes('hour') && parseInt(time, 10) < 12)) {
      return 'NEW';
    }
    if (time.includes('yesterday')) return 'YESTERDAY';
    return 'EARLIER TODAY';
  };

  const deriveIcon = (n) => {
    if (n.icon) return n.icon;
    const type = (n.type || '').toLowerCase();
    if (type.includes('user')) return '👤';
    if (type.includes('academic') || type.includes('resource')) return '📚';
    if (type.includes('alert')) return '⚠️';
    return '⚙️';
  };

  useEffect(() => {
    const fetchAdminNotifications = async () => {
      try {
        const response = await api.get('/notifications');
        const list = Array.isArray(response.data) ? response.data : [];
        const formatted = list.map(n => ({
          ...n,
          id: n.id || n._id,
          group: deriveGroup(n),
          icon: deriveIcon(n),
          isNew: n.isRead !== undefined ? !n.isRead : !n.read,
          description: n.desc || n.description || '',
          tags: n.tags || [{ text: (n.type || 'SYSTEM').toUpperCase(), color: 'blue' }]
        }));
        setNotifications(formatted);
      } catch (err) {
        console.warn('Failed to fetch admin notifications:', err);
        setNotifications([]);
      }
    };
    fetchAdminNotifications();
  }, []);

  const unreadCount = notifications.filter(n => n.isNew).length;

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(notifications.map(n => ({ ...n, isNew: false, read: true, isRead: true })));
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.warn('Failed to mark all as read:', err);
    }
  };

  // Filter Logic
  const filteredNotifications = notifications.filter(n => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Unread') return n.isNew;
    const typeLower = (n.type || '').toLowerCase();
    if (activeFilter === 'System') return typeLower === 'system';
    if (activeFilter === 'User Activity') return typeLower === 'user' || typeLower === 'user activity';
    return true;
  });

  return (
    <div className="dashboard-layout">
      <AdminSidebar />
      <div className="main-content">
        <AdminHeader />
        
        <div className="page-content notif-bg">
          <div className="admin-container">
            
            {/* Page Header */}
            <div className="notif-header-container">
              <div className="notif-title-row">
                <h1>Notifications</h1>
                {unreadCount > 0 && <span className="notif-badge">{unreadCount} New</span>}
              </div>
              <button className="mark-read-btn" onClick={handleMarkAllRead}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                Mark all as read
              </button>
            </div>

            {/* Filters */}
            <div className="notif-filters">
              {['All', 'Unread', 'System', 'User Activity'].map(filter => (
                <button 
                  key={filter} 
                  className={`notif-filter-btn ${activeFilter === filter ? 'active' : ''}`}
                  onClick={() => setActiveFilter(filter)}
                >
                  {filter}
                </button>
              ))}
            </div>

            {/* Notifications List */}
            <div className="notif-list-container">
              {filteredNotifications.length === 0 ? (
                <div className="no-notif-message">No notifications found.</div>
              ) : (
                ['NEW', 'EARLIER TODAY', 'YESTERDAY'].map(group => {
                  const groupNotifs = filteredNotifications.filter(n => n.group === group);
                  if (groupNotifs.length === 0) return null;

                  return (
                    <div key={group} className="notif-group-section">
                      <h4 className="notif-group-title">{group}</h4>
                      <div className="notif-cards-wrapper">
                        {groupNotifs.map(notif => (
                          <div key={notif.id} className={`notif-card ${notif.isNew ? 'unread' : ''}`}>
                            <div className="notif-icon-box">{notif.icon}</div>
                            <div className="notif-content">
                              <div className="notif-top-row">
                                <h3>{notif.title}</h3>
                                <span className="notif-time">{notif.time}</span>
                              </div>
                              <p className="notif-desc">{notif.description}</p>
                              <div className="notif-tags">
                                {notif.tags.map((tag, i) => (
                                  <span key={i} className={`n-tag tag-${tag.color}`}>{tag.text}</span>
                                ))}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminNotificationsPage;