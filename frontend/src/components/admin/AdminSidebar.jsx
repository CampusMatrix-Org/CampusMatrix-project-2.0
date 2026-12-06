import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, FolderCheck, Settings, LogOut, Diamond, UserRound } from 'lucide-react';
import './AdminSidebar.css';
import { useAdmin } from '../../context/AdminContext';
import { useAuth } from '../../context/AuthContext';

function AdminSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { adminData, isMobileMenuOpen, setIsMobileMenuOpen } = useAdmin();
  const { logout } = useAuth();
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);

  const adminNavItems = [
    { title: 'Dashboard', path: '/admin', icon: LayoutDashboard },
    { title: 'Student Management', path: '/admin/users', icon: Users },
    { title: 'Resource Moderation', path: '/admin/resources', icon: FolderCheck },
    { title: 'System Settings', path: '/admin/settings', icon: Settings },
    { title: 'My Profile', path: '/admin/profile', icon: UserRound },
  ];

  const getInitials = (name) => {
    if (!name) return 'AU';
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const handleLogout = () => setIsSignOutModalOpen(true);

  const confirmLogout = () => {
    setIsSignOutModalOpen(false);
    if (isMobileMenuOpen) setIsMobileMenuOpen(false);
    logout();
    navigate('/admin/login');
  };

  const closeLogoutModal = () => setIsSignOutModalOpen(false);

  const isActive = (path) => {
    if (path === '/admin') return location.pathname === '/admin';
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  return (
    <>
      {isMobileMenuOpen && (
        <div className="mobile-overlay" onClick={() => setIsMobileMenuOpen(false)}></div>
      )}

      <aside className={`sidebar admin-sidebar ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-logo admin-sidebar-logo">
          <Link to="/admin" className="admin-logo-link" onClick={() => setIsMobileMenuOpen(false)}>
            <span className="logo-icon" aria-hidden="true"><Diamond size={20} /></span>
            <h2>CampusMatrix</h2>
          </Link>
        </div>
        <div className="admin-sidebar-badge-wrap">
          <span className="admin-badge">{adminData?.isSuperAdmin ? 'SUPER ADMIN' : 'ADMIN'}</span>
        </div>

        <nav className="sidebar-nav admin-nav">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <span className="nav-icon" aria-hidden="true"><Icon size={20} /></span>
                <span className="nav-title">{item.title}</span>
              </Link>
            );
          })}
        </nav>

        <div className="admin-profile-widget">
          <div className="admin-profile-top">
            <Link
              to="/admin/profile"
              className="admin-profile-info admin-profile-link"
              title="View / edit profile"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {adminData?.profilePhoto ? (
                <img src={adminData.profilePhoto} alt="Admin" className="admin-avatar" />
              ) : (
                <div className="admin-avatar">{getInitials(adminData?.fullName || 'Admin')}</div>
              )}
              <div className="admin-details">
                <h4 title={adminData?.fullName || 'Admin'}>{adminData?.fullName || 'Admin'}</h4>
                <p>{adminData?.isSuperAdmin ? 'Super Administrator' : (adminData?.role || 'Administrator')}</p>
              </div>
            </Link>
            <button className="admin-logout-btn" title="Sign out" aria-label="Sign out" onClick={handleLogout}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {isSignOutModalOpen && createPortal(
        <div className="admin-confirm-overlay" role="dialog" aria-modal="true" aria-label="Sign out confirmation" onClick={closeLogoutModal}>
          <div className="admin-confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-confirm-icon-wrap">
              <LogOut size={24} />
            </div>
            <h3>Sign out of CampusMatrix?</h3>
            <p>You can sign back in anytime with your administrator account.</p>
            <div className="admin-confirm-actions">
              <button type="button" className="admin-confirm-btn cancel" onClick={closeLogoutModal}>Cancel</button>
              <button type="button" className="admin-confirm-btn danger" onClick={confirmLogout}>Sign out</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default AdminSidebar;
