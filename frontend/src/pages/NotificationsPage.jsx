import React, { useState, useEffect } from 'react';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import api from '../services/api';
import './NotificationsPage.css';
import './DashboardPage.css';

// Dummy Data Fallback
const fallbackNotifications = [
  {
    id: 1, group: 'New', title: 'System Performance Alert',
    desc: 'Server latency detected in Western Hub. Automatic load balancing has been initiated to maintain stability.',
    time: '5 mins ago', type: 'System', tags: ['SYSTEM', 'HIGH LOAD'], isRead: false,
    icon: '⚙️'
  },
  {
    id: 2, group: 'New', title: 'New Student Registration',
    desc: 'Elena Rodriguez has completed the enrollment process for "Advanced Neural Computing".',
    time: '12 mins ago', type: 'User Activity', tags: ['USER ACTIVITY'], isRead: false,
    icon: '👤'
  },
  {
    id: 3, group: 'Earlier Today', title: 'Curriculum Update Uploaded',
    desc: 'Prof. Aria Thorne uploaded 4 new resources to "Foundations of Modern Ethics".',
    time: '4 hours ago', type: 'System', tags: ['RESOURCE'], isRead: true,
    icon: '📚'
  },
  {
    id: 4, group: 'Earlier Today', title: 'Database Backup Successful',
    desc: 'Daily snapshot completed successfully. Integrity check passed for all 2.4M student records.',
    time: '5 hours ago', type: 'System', tags: ['SYSTEM'], isRead: true,
    icon: '💾'
  },
  {
    id: 5, group: 'Yesterday', title: 'Scheduled Maintenance Reminder',
    desc: 'Portal will be offline for 15 minutes starting Sunday at 2:00 AM UTC.',
    time: 'Yesterday, 11:45 PM', type: 'System', tags: ['ANNOUNCEMENT'], isRead: true,
    icon: '🔧'
  }
];

function NotificationsPage() {
  const [activeTab, setActiveTab] = useState('All');
  const [notifications, setNotifications] = useState([]);

  // Helper to derive a group label from a notification
  const deriveGroup = (n) => {
    if (n.group) return n.group; // use if backend ever adds it
    const time = n.time || '';
    if (time.includes('min') || time.includes('h ago') && parseInt(time) < 12) return 'New';
    if (time.includes('Yesterday') || time.includes('yesterday')) return 'Yesterday';
    return 'Earlier Today';
  };

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const response = await api.get('/notifications');
        // Normalize API fields: backend uses `read`, frontend uses `isRead`
        const normalized = (response.data || []).map(n => ({
          ...n,
          isRead: n.isRead !== undefined ? n.isRead : !!n.read,
          tags: n.tags || [],
          group: deriveGroup(n)
        }));
        setNotifications(normalized);
      } catch (err) {
        console.warn('Failed to fetch notifications from API. Using fallback.', err);
        setNotifications(fallbackNotifications);
      }
    };
    fetchNotifications();
  }, []);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(notifications.map(n => ({ ...n, isRead: true, read: true })));
    } catch (err) {
      console.warn('Failed to mark all as read in API. Doing locally.', err);
      setNotifications(notifications.map(n => ({ ...n, isRead: true, read: true })));
    }
  };

  const handleNotificationClick = async (id) => {
    try {
      await api.put(`/notifications/${id}`, { read: true, isRead: true });
      setNotifications(notifications.map(n => n.id === id ? { ...n, isRead: true, read: true } : n));
    } catch (err) {
      console.warn('Failed to mark notification as read in API. Doing locally.', err);
      setNotifications(notifications.map(n => n.id === id ? { ...n, isRead: true, read: true } : n));
    }
  };

  const handleDeleteNotification = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications(notifications.filter(n => n.id !== id));
    } catch (err) {
      console.warn('Failed to delete notification in API. Doing locally.', err);
      setNotifications(notifications.filter(n => n.id !== id));
    }
  };

  // Filter Logic
  const filteredNotifications = notifications.filter(n => {
    if (activeTab === 'All') return true;
    if (activeTab === 'Unread') return !n.isRead;
    return (n.type || '').toLowerCase() === activeTab.toLowerCase();
  });

  // Group Logic
  const groupedNotifications = filteredNotifications.reduce((acc, notif) => {
    if (!acc[notif.group]) acc[notif.group] = [];
    acc[notif.group].push(notif);
    return acc;
  }, {});

  const getNotifIcon = (noti) => {
    if (noti.icon) return noti.icon;
    const type = (noti.type || '').toLowerCase();
    if (type.includes('alert')) return '⚠️';
    if (type.includes('academic') || type.includes('resource')) return '📚';
    if (type.includes('user')) return '👤';
    return '⚙️';
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        
        <div className="page-content">
          <div className="noti-container">
            
            <div className="noti-header-section">
              <div className="noti-title-wrapper">
                <h1 className="noti-page-title">Notifications</h1>
                {unreadCount > 0 && <span className="noti-badge">{unreadCount} New</span>}
              </div>
              <button className="noti-mark-read-btn" onClick={handleMarkAllRead}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                Mark all as read
              </button>
            </div>

            <div className="noti-tabs">
              {['All', 'Unread', 'Academic', 'Alert', 'System', 'User Activity'].map(tab => (
                <button 
                  key={tab} 
                  className={`noti-tab ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="noti-list">
              {Object.keys(groupedNotifications).length === 0 ? (
                <div className="noti-empty">No notifications found.</div>
              ) : (
                Object.keys(groupedNotifications).map(group => (
                  <div key={group} className="noti-group">
                    <h3 className="noti-group-title">{group}</h3>
                    <div className="noti-group-items">
                      {groupedNotifications[group].map(noti => (
                        <div 
                          key={noti.id} 
                          className={`noti-card ${noti.isRead ? 'read' : 'unread'}`}
                          onClick={() => handleNotificationClick(noti.id)}
                        >
                          <div className="noti-icon">{getNotifIcon(noti)}</div>
                          <div className="noti-content">
                            <div className="noti-top">
                              <h4>{noti.title}</h4>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="noti-time">{noti.time}</span>
                                <button 
                                  className="noti-del-btn"
                                  title="Dismiss notification"
                                  onClick={(e) => handleDeleteNotification(noti.id, e)}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '14px', color: '#888', padding: '2px' }}
                                >
                                  ✕
                                </button>
                              </div>
                            </div>
                            <p>{noti.desc}</p>
                            <div className="noti-tags">
                              <span className="noti-tag tag-system">{noti.type || 'Notice'}</span>
                              {(noti.tags || []).map(tag => (
                                <span key={tag} className={`noti-tag ${tag === 'SYSTEM' ? 'tag-system' : tag === 'USER ACTIVITY' ? 'tag-user' : 'tag-default'}`}>
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default NotificationsPage;