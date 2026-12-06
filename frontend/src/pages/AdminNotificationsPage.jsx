import React, { useState, useEffect, useCallback } from 'react';
import { Bell, Users, BookOpen, AlertTriangle, Settings, CheckCircle2, Inbox, ShieldCheck, X, RefreshCw } from 'lucide-react';
import './AdminNotificationsPage.css';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import api from '../services/api';
import { useAdmin } from '../context/AdminContext';

const BASE_FILTERS = ['All', 'Unread', 'Academic', 'Alert', 'System', 'User Activity'];
const HOUR = 60 * 60 * 1000;

const deriveGroup = (n) => {
  if (n.group) return String(n.group).toUpperCase();
  const created = n.createdAt ? new Date(n.createdAt) : null;
  if (created && !Number.isNaN(created.getTime())) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * HOUR;
    const timestamp = created.getTime();
    if (timestamp >= startOfToday) return now.getTime() - timestamp < 12 * HOUR ? 'NEW' : 'EARLIER TODAY';
    if (timestamp >= startOfYesterday) return 'YESTERDAY';
    return 'EARLIER';
  }
  const time = (n.time || '').toLowerCase();
  if (time.includes('just now') || time.includes('min') || (time.includes('hour') && parseInt(time, 10) < 12)) return 'NEW';
  if (time.includes('yesterday')) return 'YESTERDAY';
  return 'EARLIER TODAY';
};

const deriveTone = (n) => {
  const type = (n.type || '').toLowerCase();
  if (type.includes('user')) return 'user';
  if (type.includes('academic') || type.includes('resource')) return 'academic';
  if (type.includes('alert')) return 'alert';
  return 'system';
};

const normalizeTags = (n) => {
  const rawTags = Array.isArray(n.tags) ? n.tags : [];
  const tags = rawTags
    .map((tag) => (typeof tag === 'string' ? { text: tag, color: 'gray' } : tag))
    .filter((tag) => tag && tag.text);
  if (tags.length > 0) return tags;
  const tone = deriveTone(n);
  const color = tone === 'alert' ? 'red' : tone === 'academic' ? 'blue' : tone === 'user' ? 'purple' : 'gray';
  return [{ text: n.type || 'SYSTEM', color }];
};

const isAdminRequestNotification = (n) => {
  if (n?.meta?.kind === 'admin-request') return true;
  const title = (n?.title || '').toLowerCase();
  const desc = (n?.desc || n?.description || '').toLowerCase();
  return title.includes('admin access request') || title.includes('admin request') || desc.includes('requested admin access');
};

const matchesFilter = (n, filter) => {
  if (filter === 'All') return true;
  if (filter === 'Unread') return n.isNew;
  if (filter === 'Admin Requests') return isAdminRequestNotification(n);
  const type = (n.type || '').toLowerCase();
  if (filter === 'User Activity') return type.includes('user');
  return type === filter.toLowerCase();
};

const IconWrap = ({ tone }) => {
  const p = { size: 20 };
  if (tone === 'user') return <Users {...p} />;
  if (tone === 'academic') return <BookOpen {...p} />;
  if (tone === 'alert') return <AlertTriangle {...p} />;
  return <Settings {...p} />;
};

const AdminNotificationsPage = () => {
  const { adminData } = useAdmin();
  const [notifications, setNotifications] = useState([]);
  const [adminRequests, setAdminRequests] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null); // {id,name,email,requestedAt,notificationId}
  const [canManageAdminRequests, setCanManageAdminRequests] = useState(!!adminData?.isSuperAdmin);
  const [loadError, setLoadError] = useState('');
  const [adminRequestAccessError, setAdminRequestAccessError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const isSuperAdmin = !!adminData?.isSuperAdmin || canManageAdminRequests;
  // Always show Admin Requests tab in admin notification UI.
  const filters = ['All', 'Unread', 'Admin Requests', 'Academic', 'Alert', 'System', 'User Activity'];

  const fetchAdminNotifications = useCallback(async () => {
    try {
      const response = await api.get('/notifications');
      const payload = response.data;
      const list = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
      const formatted = list.map((n, index) => ({
        ...n,
        id: n.id || n._id,
        _key: n.id || n._id || `notification-${index}`,
        group: deriveGroup(n),
        tone: deriveTone(n),
        isNew: n.isRead !== undefined ? !n.isRead : n.read !== undefined ? !n.read : true,
        description: n.desc || n.description || '',
        tags: normalizeTags(n),
        meta: n.meta || {}
      }));
      setNotifications(formatted);
      setLoadError('');
    } catch (err) {
      console.warn('Failed to fetch admin notifications:', err);
      setNotifications([]);
      setLoadError(err?.response?.data?.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAdminRequests = useCallback(async () => {
    try {
      const res = await api.get('/admin/admin-requests?status=pending');
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setAdminRequests(list);
      setCanManageAdminRequests(true);
      setAdminRequestAccessError('');
    } catch (err) {
      setAdminRequests([]);
      const status = err?.response?.status;
      if (status === 403) {
        setCanManageAdminRequests(false);
        setAdminRequestAccessError('Only the Super Admin account can approve or reject admin requests. Please sign in as the Super Admin (seed admin).');
      } else {
        setCanManageAdminRequests(!!adminData?.isSuperAdmin);
        setAdminRequestAccessError(err?.response?.data?.message || 'Could not load admin requests.');
      }
    }
  }, [adminData?.isSuperAdmin]);

  useEffect(() => {
    fetchAdminNotifications();
    fetchAdminRequests();
  }, [fetchAdminNotifications, fetchAdminRequests]);

  const unreadCount = notifications.filter((n) => n.isNew).length;
  const pendingRequestCount = adminRequests.length;
  const filteredNotifications = notifications.filter((n) => matchesFilter(n, activeFilter));
  // Avoid duplicate cards: pending admin requests are shown as actionable cards.
  const listNotifications = (activeFilter === 'Admin Requests')
    ? filteredNotifications
    : filteredNotifications.filter((n) => !(isAdminRequestNotification(n) && (isSuperAdmin || pendingRequestCount > 0)));
  const visibleGroups = [...new Set(listNotifications.map((n) => n.group))];

  const broadcastUpdate = () => window.dispatchEvent(new Event('notifications-updated'));

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all([fetchAdminNotifications(), fetchAdminRequests()]);
    } finally {
      setRefreshing(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    try {
      await api.put('/notifications/read-all');
      setNotifications((current) => current.map((n) => ({ ...n, isNew: false, read: true, isRead: true })));
      broadcastUpdate();
    } catch (err) {
      console.warn('Failed to mark all as read:', err);
    }
  };

  const markNotificationReadLocal = (notificationId) => {
    if (!notificationId) return;
    setNotifications((current) => current.map((n) => (n.id === notificationId ? { ...n, isNew: false, read: true, isRead: true } : n)));
  };

  const pendingForNotification = (notif) => {
    const adminId = notif?.meta?.adminId;
    if (!adminId || notif?.meta?.kind !== 'admin-request') return null;
    return adminRequests.find((r) => r.id === adminId) || null;
  };

  const handleNotificationClick = async (notification) => {
    // If this is an admin request notification, open approval modal
    if (isAdminRequestNotification(notification)) {
      const pendingReq = pendingForNotification(notification);
      const meta = notification.meta || {};
      if (pendingReq) {
        setSelectedRequest({ ...pendingReq, notificationId: notification.id, handled: false });
      } else if (meta.adminId) {
        // The request is no longer pending (already approved/rejected), so don't
        // offer actions that would 404. Show it as handled instead.
        setSelectedRequest({
          id: meta.adminId,
          name: meta.name || 'Admin user',
          email: meta.email || '-',
          requestedAt: notification.createdAt || null,
          notificationId: notification.id,
          handled: true,
        });
      } else {
        setSelectedRequest({
          id: null,
          name: meta.name || 'Admin user',
          email: meta.email || '-',
          requestedAt: notification.createdAt || null,
          notificationId: notification.id,
          handled: true,
        });
      }
      if (notification.isNew && notification.id) {
        try {
          await api.put(`/notifications/${notification.id}`, { read: true, isRead: true });
          markNotificationReadLocal(notification.id);
          broadcastUpdate();
        } catch { /* ignore */ }
      }
      return;
    }

    if (!notification.isNew || !notification.id) return;
    try {
      await api.put(`/notifications/${notification.id}`, { read: true, isRead: true });
      markNotificationReadLocal(notification.id);
      broadcastUpdate();
    } catch (err) {
      console.warn('Failed to mark admin notification as read:', err);
    }
  };

  const handleDeleteNotification = async (event, notification) => {
    event.stopPropagation();
    if (!notification.id) return;
    try {
      await api.delete(`/notifications/${notification.id}`);
      setNotifications((current) => current.filter((n) => n.id !== notification.id));
      broadcastUpdate();
    } catch (err) {
      console.warn('Failed to dismiss admin notification:', err);
    }
  };

  const handleApproveRequest = async (requestId, notificationId) => {
    setActionLoadingId(requestId);
    try {
      await api.patch(`/admin/admin-requests/${requestId}/approve`);
      setAdminRequests((prev) => prev.filter((r) => r.id !== requestId));
      setNotifications((prev) => prev.map((n) => ((n?.meta?.adminId === requestId && n?.meta?.kind === 'admin-request') || n.id === notificationId ? { ...n, isNew: false, read: true, isRead: true } : n)));
      if (notificationId) {
        // mark read server-side (best effort)
        api.put(`/notifications/${notificationId}`, { read: true, isRead: true }).catch(() => {});
      }
      setSelectedRequest(null);
      broadcastUpdate();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve admin request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRejectRequest = async (requestId, notificationId) => {
    setActionLoadingId(requestId);
    try {
      await api.patch(`/admin/admin-requests/${requestId}/reject`);
      setAdminRequests((prev) => prev.filter((r) => r.id !== requestId));
      setNotifications((prev) => prev.map((n) => ((n?.meta?.adminId === requestId && n?.meta?.kind === 'admin-request') || n.id === notificationId ? { ...n, isNew: false, read: true, isRead: true } : n)));
      if (notificationId) {
        api.put(`/notifications/${notificationId}`, { read: true, isRead: true }).catch(() => {});
      }
      setSelectedRequest(null);
      broadcastUpdate();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reject admin request.');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCardKeyDown = (event, notification) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleNotificationClick(notification);
    }
  };



  return (
    <div className="dashboard-layout"> <AdminSidebar /> <div className="main-content"> <AdminHeader /> <div className="page-content notif-bg admin-noti-page"> <div className="admin-noti-container"> <section className="admin-noti-hero"> <div className="admin-noti-orb admin-noti-orb-one" /> <div className="admin-noti-orb admin-noti-orb-two" /> <div className="admin-noti-hero-main"> <div className="admin-noti-hero-icon"><Bell size={26} aria-hidden="true" /></div> <div className="admin-noti-hero-copy"> <span className="admin-noti-eyebrow">Admin command center</span> <h1>Notifications</h1> <p>Monitor approvals, alerts and campus activity from one place.</p> </div> </div> <div className="admin-noti-hero-actions">
                {unreadCount > 0 && <span className="admin-noti-badge">{unreadCount} New</span>}{pendingRequestCount > 0 && <span className="admin-noti-badge" style={{background:'#FFF7ED', color:'#C2410C', border:'1px solid #FED7AA'}}>{pendingRequestCount} Pending request{pendingRequestCount>1?'s':''}</span>}
                <button
                  type="button"
                  className="admin-noti-refresh"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  aria-label="Refresh notifications"
                  title="Refresh notifications"
                >
                  <RefreshCw size={16} className={refreshing ? 'admin-noti-spin' : ''} aria-hidden="true" />
                  <span>Refresh</span>
                </button>
                <button className="admin-noti-mark-read" onClick={handleMarkAllRead}> <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  Mark all as read
                </button> </div> </section>

            {activeFilter !== 'Admin Requests' && (isSuperAdmin || pendingRequestCount > 0) && (
              <section style={{ marginBottom: 20 }}> <div className="admin-noti-group-heading" style={{ marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}> <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}> <h2 className="admin-noti-group-title">ADMIN ACCESS REQUESTS</h2> <span className="admin-noti-group-count">{pendingRequestCount}</span>
                    {!isSuperAdmin && <span style={{ fontSize: 12, color: '#B45309', fontWeight: 600 }}>Super Admin access required</span>}
                  </div> <button type="button" className="admin-noti-mark-read" onClick={() => { fetchAdminRequests(); fetchAdminNotifications(); }}>Refresh</button> </div>
                {adminRequests.length === 0 ? (
                  <div className="admin-noti-card read tone-system" style={{ cursor: 'default' }}> <div className="admin-noti-icon system"><CheckCircle2 size={20} aria-hidden="true" /></div> <div className="admin-noti-content"> <div className="admin-noti-top"> <div className="admin-noti-heading"><h3>No pending admin requests</h3></div> </div> <p className="admin-noti-desc">When someone requests admin access, it will appear here. Click a request to approve or reject.</p> </div> </div>
                ) : (
                  <div className="admin-noti-group-items">
                    {adminRequests.map((req) => (
                      <article
                        key={req.id}
                        className="admin-noti-card unread tone-alert"
                        onClick={() => setSelectedRequest({ ...req, handled: false })}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedRequest({ ...req, handled: false }); } }}
                        role="button"
                        tabIndex={0}
                        aria-label={`Review admin request from ${req.name}`}
                        style={{ cursor: 'pointer' }}
                      > <div className="admin-noti-icon alert"><ShieldCheck size={20} aria-hidden="true" /></div> <div className="admin-noti-content"> <div className="admin-noti-top"> <div className="admin-noti-heading"> <span className="admin-noti-unread-dot" aria-hidden="true" /> <h3>Admin access request</h3> </div> <span className="admin-noti-time">{req.requestedAt ? new Date(req.requestedAt).toLocaleString() : 'Just now'}</span> </div> <p className="admin-noti-desc"><strong>{req.name}</strong> ({req.email}) requested admin access.</p> <div className="admin-noti-tags"> <span className="admin-noti-tag tone-red">PENDING APPROVAL</span> <span className="admin-noti-tag tone-gray">Click to approve / reject</span> </div> </div> </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            <div className="admin-noti-toolbar"> <div className="admin-noti-filters" role="tablist" aria-label="Filter notifications">
                {filters.map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === filter}
                    className={`admin-noti-filter ${activeFilter === filter ? 'active' : ''}`}
                    onClick={() => {
                      setActiveFilter(filter);
                      if (filter === 'Admin Requests') {
                        fetchAdminRequests();
                        fetchAdminNotifications();
                      }
                    }}
                  >
                    {filter}
                    {filter === 'Unread' && unreadCount > 0 && <span className="admin-noti-filter-count">{unreadCount}</span>}
                    {filter === 'Admin Requests' && (pendingRequestCount > 0 || notifications.some(n => isAdminRequestNotification(n) && n.isNew)) && <span className="admin-noti-filter-count">{pendingRequestCount || notifications.filter(n => isAdminRequestNotification(n) && n.isNew).length}</span>}
                  </button>
                ))}
              </div> <span className="admin-noti-result-count">{listNotifications.length} {listNotifications.length === 1 ? 'update' : 'updates'}</span> </div>

            {loadError && (
              <div className="admin-noti-card read tone-alert" style={{ marginBottom: 16, cursor: 'default' }}> <div className="admin-noti-icon alert"><AlertTriangle size={20} aria-hidden="true" /></div> <div className="admin-noti-content"> <div className="admin-noti-top"> <div className="admin-noti-heading"><h3>Could not load notifications</h3></div> </div> <p className="admin-noti-desc">{loadError}</p> </div> </div>
            )}

            <div className="admin-noti-list">
              {activeFilter === 'Admin Requests' ? (
                <> <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}> <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}> <h2 className="admin-noti-group-title" style={{ margin: 0 }}>ADMIN ACCESS REQUESTS</h2> <span className="admin-noti-group-count">{pendingRequestCount}</span> </div> <button
                      type="button"
                      className="admin-noti-mark-read"
                      onClick={() => { fetchAdminRequests(); fetchAdminNotifications(); }}
                    >
                      Refresh
                    </button> </div>

                  {adminRequestAccessError && (
                    <div className="admin-noti-card read tone-alert" style={{ marginBottom: 16, cursor: 'default' }}> <div className="admin-noti-icon alert"><AlertTriangle size={20} aria-hidden="true" /></div> <div className="admin-noti-content"> <div className="admin-noti-top"> <div className="admin-noti-heading"><h3>Super Admin access required</h3></div> </div> <p className="admin-noti-desc">Only the Super Admin account can review and approve admin requests.</p> <p className="admin-noti-desc" style={{ marginTop: 8 }}>
                          Signed in as: <strong>{adminData?.email || 'unknown'}</strong> </p> </div> </div>
                  )}

                  {adminRequests.length > 0 ? (
                    <section className="admin-noti-group"> <div className="admin-noti-group-items">
                        {adminRequests.map((req) => (
                          <article
                            key={req.id}
                            className="admin-noti-card unread tone-alert"
                            onClick={() => setSelectedRequest({ ...req, handled: false })}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedRequest({ ...req, handled: false }); } }}
                            role="button"
                            tabIndex={0}
                            aria-label={`Review admin request from ${req.name}`}
                            style={{ cursor: 'pointer' }}
                          > <div className="admin-noti-icon alert"><ShieldCheck size={20} aria-hidden="true" /></div> <div className="admin-noti-content"> <div className="admin-noti-top"> <div className="admin-noti-heading"> <span className="admin-noti-unread-dot" aria-hidden="true" /> <h3>Admin access request</h3> </div> <span className="admin-noti-time">{req.requestedAt ? new Date(req.requestedAt).toLocaleString() : 'Just now'}</span> </div> <p className="admin-noti-desc"><strong>{req.name}</strong> ({req.email}) requested admin access.</p> <div className="admin-noti-tags"> <span className="admin-noti-tag tone-red">PENDING APPROVAL</span> <span className="admin-noti-tag tone-gray">Click to approve / reject</span> </div> </div> </article>
                        ))}
                      </div> </section>
                  ) : !adminRequestAccessError ? (
                    <div className="admin-noti-empty"> <div className="admin-noti-empty-icon"><CheckCircle2 size={40} aria-hidden="true" /></div> <h3>No pending admin requests</h3> <p>When someone requests admin access, it will appear here for approval.</p> </div>
                  ) : null}
                </>
              ) : loading ? (
                <div className="admin-noti-skeletons" aria-label="Loading notifications">
                  {[1, 2, 3].map((item) => (
                    <div key={item} className="admin-noti-skeleton"> <div className="admin-noti-skeleton-icon" /> <div className="admin-noti-skeleton-copy"><span /><span /><span /></div> </div>
                  ))}
                </div>
              ) : listNotifications.length === 0 ? (
                <div className="admin-noti-empty"> <div className="admin-noti-empty-icon"><Inbox size={40} aria-hidden="true" /></div> <h3>Nothing needs your attention</h3> <p>New approvals and system alerts will appear here.</p> </div>
              ) : (
                visibleGroups.map((group) => {
                  const groupNotifs = listNotifications.filter((n) => n.group === group);
                  return (
                    <section key={group} className="admin-noti-group"> <div className="admin-noti-group-heading"> <h2 className="admin-noti-group-title">{group}</h2> <span className="admin-noti-group-count">{groupNotifs.length}</span> </div> <div className="admin-noti-group-items">
                        {groupNotifs.map((notif) => {
                          const pendingReq = isSuperAdmin ? pendingForNotification(notif) : null;
                          const isRequestNotif = isSuperAdmin && isAdminRequestNotification(notif);
                          return (
                            <article
                              key={notif._key}
                              className={`admin-noti-card ${notif.isNew ? 'unread' : 'read'} tone-${notif.tone}`}
                              onClick={() => handleNotificationClick(notif)}
                              onKeyDown={(event) => handleCardKeyDown(event, notif)}
                              role="button"
                              tabIndex={0}
                              aria-label={`${notif.isNew ? 'Unread: ' : ''}${notif.title || 'Notification'}`}
                              style={{ cursor: 'pointer' }}
                            > <div className={`admin-noti-icon ${notif.tone}`}>{isRequestNotif ? <ShieldCheck size={20} aria-hidden="true" /> : <IconWrap tone={notif.tone} />}</div> <div className="admin-noti-content"> <div className="admin-noti-top"> <div className="admin-noti-heading">
                                    {notif.isNew && <span className="admin-noti-unread-dot" aria-hidden="true" />}
                                    <h3>{notif.title || 'Notification'}</h3> </div> <div className="admin-noti-meta"> <span className="admin-noti-time">{notif.time || 'Recently'}</span> <button type="button" className="admin-noti-dismiss" title="Dismiss notification" aria-label={`Dismiss ${notif.title || 'notification'}`} onClick={(event) => handleDeleteNotification(event, notif)}><X size={14} aria-hidden="true" /></button> </div> </div>
                                {notif.description && <p className="admin-noti-desc">{notif.description}</p>}
                                <div className="admin-noti-tags">
                                  {notif.tags.map((tag, index) => (
                                    <span key={`${tag.text}-${index}`} className={`admin-noti-tag tone-${tag.color || 'gray'}`}>{tag.text}</span>
                                  ))}
                                  {isRequestNotif && pendingReq && <span className="admin-noti-tag tone-red">ACTION REQUIRED</span>}
                                  {isRequestNotif && !pendingReq && <span className="admin-noti-tag tone-gray">HANDLED</span>}
                                </div>
                                {isRequestNotif && pendingReq && (
                                  <p style={{ marginTop: 8, fontSize: '0.78rem', color: '#b45309', fontWeight: 600 }}>Click this notification to approve or reject.</p>
                                )}
                              </div> </article>
                          );
                        })}
                      </div> </section>
                  );
                })
              )}
            </div> </div> </div> </div>

      {selectedRequest && (
        <div
          className="admin-confirm-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Review admin request"
          onClick={() => !actionLoadingId && setSelectedRequest(null)}
        > <div className="admin-confirm-modal" style={{ maxWidth: 460, textAlign: 'left' }} onClick={(e) => e.stopPropagation()}> <div className="admin-confirm-icon-wrap" style={{ margin: '0 0 16px 0' }}> <span style={{ fontSize: 28 }}></span> </div> <h3 style={{ marginBottom: 6 }}>Review Admin Request</h3> <p style={{ marginBottom: 16 }}>{selectedRequest.handled ? 'This admin request was already handled.' : adminRequestAccessError ? 'This request can only be approved/rejected by the Super Admin account.' : 'Approve this user as an admin, or reject the request.'}</p> <div style={{ background: '#F8FAFC', border: '1px solid #E5E7EB', borderRadius: 12, padding: 14, marginBottom: 18 }}> <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 4, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Requested by</div> <div style={{ fontSize: 15, fontWeight: 700, color: '#111827' }}>{selectedRequest.name || 'Unknown'}</div> <div style={{ fontSize: 13, color: '#4B5563', marginTop: 2 }}>{selectedRequest.email || '-'}</div> <div style={{ fontSize: 12, color: '#6B7280', marginTop: 8 }}>
                Requested: {selectedRequest.requestedAt ? new Date(selectedRequest.requestedAt).toLocaleString() : 'Just now'}
              </div> </div> <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}> <button
                type="button"
                className="admin-confirm-btn cancel"
                style={{ width: 'auto', minWidth: 110 }}
                onClick={() => setSelectedRequest(null)}
                disabled={!!actionLoadingId}
              >
                Close
              </button>
              {!selectedRequest.handled && selectedRequest.id && !adminRequestAccessError && (
                <> <button
                    type="button"
                    className="admin-confirm-btn"
                    style={{ width: 'auto', minWidth: 110, background: '#FEE2E2', color: '#B91C1C', border: '1px solid #FECACA' }}
                    onClick={() => handleRejectRequest(selectedRequest.id, selectedRequest.notificationId)}
                    disabled={!!actionLoadingId}
                  >
                    {actionLoadingId === selectedRequest.id ? 'Processing...' : 'Reject'}
                  </button> <button
                    type="button"
                    className="admin-confirm-btn danger"
                    style={{ width: 'auto', minWidth: 110, background: '#16A34A' }}
                    onClick={() => handleApproveRequest(selectedRequest.id, selectedRequest.notificationId)}
                    disabled={!!actionLoadingId}
                  >
                    {actionLoadingId === selectedRequest.id ? 'Processing...' : 'Approve'}
                  </button> </>
              )}
            </div> </div> </div>
      )}
    </div>
  );
};

export default AdminNotificationsPage;
