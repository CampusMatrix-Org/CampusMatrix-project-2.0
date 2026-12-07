import React, { useState, useEffect } from 'react';
import { Bell, BellOff, AlertTriangle, BookOpen, Users, Settings, X } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import api from '../services/api';
import { formatRelativeTime } from '../utils/formatRelativeTime';
import './NotificationsPage.css';
import './DashboardPage.css';

const HOUR = 60 * 60 * 1000;

const NotifIcon = ({ tone }) => {
  if (tone === 'alert') return <AlertTriangle size={20} aria-hidden="true" />;
  if (tone === 'academic') return <BookOpen size={20} aria-hidden="true" />;
  if (tone === 'user') return <Users size={20} aria-hidden="true" />;
  return <Settings size={20} aria-hidden="true" />;
};

const deriveGroup = (n) => {
  if (n.group) return n.group;

  const created = n.createdAt ? new Date(n.createdAt) : null;
  if (created && !Number.isNaN(created.getTime())) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * HOUR;
    const timestamp = created.getTime();

    if (timestamp >= startOfToday) {
      return now.getTime() - timestamp < 12 * HOUR ? 'New' : 'Earlier Today';
    }
    if (timestamp >= startOfYesterday) return 'Yesterday';
    return 'Earlier';
  }

  const time = (n.time || '').toLowerCase();
  if (time.includes('just now') || time.includes('min') || (time.includes('hour') && parseInt(time, 10) < 12)) {
    return 'New';
  }
  if (time.includes('yesterday')) return 'Yesterday';
  if (time.includes('day')) return 'Earlier';
  return 'Earlier Today';
};

const matchesTab = (n, tab) => {
  if (tab === 'All') return true;
  if (tab === 'Unread') return !n.isRead;

  const type = (n.type || '').toLowerCase();
  if (tab === 'User Activity') return type.includes('user');
  return type === tab.toLowerCase();
};

function NotificationsPage() {
  const [activeTab, setActiveTab] = useState('All');
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    let cancelled = false;

    const fetchNotifications = async () => {
      try {
        const response = await api.get('/notifications');
        const payload = response.data;
        const list = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];

        // Normalize API fields: backend uses `read`, frontend uses `isRead`
        const normalized = list.map((n, index) => ({
          ...n,
          id: n.id || n._id || `notification-${index}`,
          isRead: n.isRead !== undefined ? n.isRead : !!n.read,
          tags: n.tags || [],
          group: deriveGroup(n)
        }));
        if (!cancelled) setNotifications(normalized);
      } catch (err) {
        console.warn('Failed to fetch notifications from API:', err);
        if (!cancelled) setNotifications([]);
      }
    };

    fetchNotifications();

    // Keep the open page in sync with actions elsewhere in the app (task
    // creation, mark-read from the header, admin approvals, etc.).
    const handleRefresh = () => fetchNotifications();
    window.addEventListener('notifications-updated', handleRefresh);
    const intervalId = setInterval(fetchNotifications, 60000);

    return () => {
      cancelled = true;
      window.removeEventListener('notifications-updated', handleRefresh);
      clearInterval(intervalId);
    };
  }, []);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(notifications.map(n => ({ ...n, isRead: true, read: true })));
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.warn('Failed to mark all as read in API:', err);
    }
  };

  const handleNotificationClick = async (id) => {
    try {
      await api.put(`/notifications/${id}`, { read: true, isRead: true });
      setNotifications(notifications.map(n => n.id === id ? { ...n, isRead: true, read: true } : n));
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.warn('Failed to mark notification as read in API:', err);
    }
  };

  const handleDeleteNotification = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications(notifications.filter(n => n.id !== id));
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.warn('Failed to delete notification in API:', err);
    }
  };

  // Filter Logic
  const filteredNotifications = notifications.filter((n) => matchesTab(n, activeTab));

  // Group Logic
  const groupedNotifications = filteredNotifications.reduce((acc, notif) => {
    if (!acc[notif.group]) acc[notif.group] = [];
    acc[notif.group].push(notif);
    return acc;
  }, {});

  const getNotifTone = (noti) => {
    const type = (noti.type || '').toLowerCase();
    if (type.includes('alert')) return 'alert';
    if (type.includes('academic') || type.includes('resource')) return 'academic';
    if (type.includes('user')) return 'user';
    return 'system';
  };

  return (
    <div className="dashboard-layout"> <Sidebar /> <div className="main-content"> <Header /> <div className="page-content notifications-page"> <div className="noti-container"> <section className="noti-hero"> <div className="noti-hero-orb noti-hero-orb-one" /> <div className="noti-hero-orb noti-hero-orb-two" /> <div className="noti-hero-main"> <div className="noti-hero-icon"><Bell size={26} aria-hidden="true" /></div> <div className="noti-hero-copy"> <span className="noti-eyebrow">Your inbox</span> <h1 className="noti-page-title">Notifications</h1> <p className="noti-hero-subtitle">Stay on top of every update, resource and campus moment.</p> </div> </div> <div className="noti-hero-actions">
                {unreadCount > 0 && <span className="noti-badge">{unreadCount} New</span>}
                <button className="noti-mark-read-btn" onClick={handleMarkAllRead}> <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  Mark all as read
                </button> </div> </section> <div className="noti-toolbar"> <div className="noti-tabs">
                {['All', 'Unread', 'Academic', 'Alert', 'System', 'User Activity'].map(tab => (
                  <button
                    key={tab}
                    className={`noti-tab ${activeTab === tab ? 'active' : ''}`}
                    onClick={() => setActiveTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div> </div> <div className="noti-list">
              {Object.keys(groupedNotifications).length === 0 ? (
                <div className="noti-empty"> <div className="noti-empty-icon"><BellOff size={40} aria-hidden="true" /></div> <h3>You're all caught up</h3> <p>No notifications match this view right now.</p> </div>
              ) : (
                Object.keys(groupedNotifications).map(group => (
                  <div key={group} className="noti-group"> <div className="noti-group-heading"> <h3 className="noti-group-title">{group}</h3> <span className="noti-group-count">{groupedNotifications[group].length}</span> </div> <div className="noti-group-items">
                      {groupedNotifications[group].map(noti => (
                        <div 
                          key={noti.id} 
                          className={`noti-card ${noti.isRead ? 'read' : 'unread'}`}
                          onClick={() => handleNotificationClick(noti.id)}
                        > <div className={`noti-icon ${getNotifTone(noti)}`}><NotifIcon tone={getNotifTone(noti)} /></div> <div className="noti-content"> <div className="noti-top"> <div className="noti-heading">
                                {!noti.isRead && <span className="noti-unread-dot" aria-hidden="true" />}
                                <h4>{noti.title}</h4> </div> <div className="noti-meta"> <span className="noti-time">{formatRelativeTime(noti.createdAt)}</span> <button 
                                  className="noti-del-btn"
                                  title="Dismiss notification"
                                  aria-label="Dismiss notification"
                                  onClick={(e) => handleDeleteNotification(noti.id, e)}
                                >
                                  <X size={14} aria-hidden="true" />
                                </button> </div> </div> <p>{noti.desc}</p> <div className="noti-tags"> <span className="noti-tag tag-system">{noti.type || 'Notice'}</span>
                              {(noti.tags || []).map(tag => (
                                <span key={tag} className={`noti-tag ${tag === 'SYSTEM' ? 'tag-system' : tag === 'USER ACTIVITY' ? 'tag-user' : 'tag-default'}`}>
                                  {tag}
                                </span>
                              ))}
                            </div> </div> </div>
                      ))}
                    </div> </div>
                ))
              )}
            </div> </div> </div> </div> </div>
  );
}

export default NotificationsPage;