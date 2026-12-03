import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
    { title: 'Dashboard', path: '/admin', icon: '📊' },
    { title: 'Student Management', path: '/admin/users', icon: '👨‍🎓' },
    { title: 'Resource Moderation', path: '/admin/resources', icon: '🛡️' },
    { title: 'System Settings', path: '/admin/settings', icon: '⚙️' },
  ];

  const getInitials = (name) => {
    if (!name) return 'AU';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  
  const handleLogout = () => {
    setIsSignOutModalOpen(true);
  };

  const confirmLogout = () => {
    logout();
    setIsSignOutModalOpen(false);
    navigate('/admin/login');
  };

  return (
    <>
      {isMobileMenuOpen && (
        <div className="mobile-overlay" onClick={() => setIsMobileMenuOpen(false)}></div>
      )}
      <aside className={`admin-sidebar ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="admin-logo">
          <span className="logo-icon">🏛️</span>
          <h2>CampusMatrix</h2>
        </div>

      <nav className="admin-nav">
        {adminNavItems.map((item) => (
          <Link 
            key={item.path} 
            to={item.path} 
            className={`admin-nav-item ${location.pathname === item.path ? 'active' : ''}`}
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.title}
          </Link>
        ))}
      </nav>

      <div className="admin-sidebar-footer">
        <div className="admin-bottom-profile">
          
          {/* Avatar Area */}
          <div className="admin-avatar-small" style={{ overflow: 'hidden' }}>
            {adminData.profilePhoto ? (
              <img src={adminData.profilePhoto} alt="Admin" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              getInitials(adminData?.fullName || 'Admin User')
            )}
          </div>
          
          <div className="admin-bottom-info">
            <h4>{adminData?.fullName || 'Admin User'}</h4>
            <p>{adminData?.email || 'admin@campusmatrix.edu'}</p>
          </div>
          
          
          <button className="logout-btn" title="Logout" onClick={handleLogout} style={{ color: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </button>
          
        </div>
      </div>
    </aside>

    {isSignOutModalOpen && createPortal(
      <div className="admin-signout-overlay" onClick={() => setIsSignOutModalOpen(false)}>
        <div className="admin-signout-modal" onClick={(e) => e.stopPropagation()}>
          <div className="admin-signout-icon-wrapper">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FF7043" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </div>
          <h2>Sign Out</h2>
          <p>Are you sure you want to sign out?</p>
          <div className="admin-signout-actions">
            <button className="admin-btn-signout-confirm" onClick={confirmLogout}>Sign Out</button>
            <button className="admin-btn-signout-cancel" onClick={() => setIsSignOutModalOpen(false)}>Cancel</button>
          </div>
        </div>
      </div>,
      document.body
    )}
    </>
  );
};

export default AdminSidebar;