import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './AdminProfilePage.css';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import { useAdmin } from '../context/AdminContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const AdminProfilePage = () => {
  const navigate = useNavigate();
  const { adminData, updateAdminData } = useAdmin();
  const { logout } = useAuth();
  
  const [formData, setFormData] = useState({
    fullName: adminData.fullName,
    email: adminData.email,
    role: adminData.role,
    bio: adminData.bio
  });
  
  const [profilePhoto, setProfilePhoto] = useState(adminData.profilePhoto);
  
  
  const [isPwdModalOpen, setIsPwdModalOpen] = useState(false);
  const [pwdData, setPwdData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false); 

  const [alertModal, setAlertModal] = useState({ isOpen: false, type: '', message: '' });
  
  const fileInputRef = useRef(null);
  useEffect(() => {
    setFormData({
      fullName: adminData.fullName,
      email: adminData.email,
      role: adminData.role,
      bio: adminData.bio
    });
     
    setProfilePhoto(adminData.profilePhoto);
  }, [adminData]);

  
  const showAlert = (type, message) => {
    setAlertModal({ isOpen: true, type, message });
  };

  const closeAlert = () => {
    setAlertModal({ isOpen: false, type: '', message: '' });
  };

  const handleUpdateProfile = () => {
    if (!formData.fullName.trim() || !formData.email.trim()) {
      showAlert('error', 'Name and Email cannot be empty!');
      return;
    }
    
    updateAdminData({ ...formData, profilePhoto });
    showAlert('success', 'Profile information updated successfully!');
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePhoto(reader.result); 
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current.click();
  };

  const handleRemovePhoto = () => {
    setProfilePhoto(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };
  const getInitials = (name) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const handleSignOutClick = () => {
    setIsSignOutModalOpen(true); 
  };

  const confirmSignOut = () => {
    logout();
    setIsSignOutModalOpen(false);
    navigate('/admin/login');
  };

  const handlePasswordUpdate = async () => {
    setPwdError('');
    if (!pwdData.currentPassword || !pwdData.newPassword || !pwdData.confirmPassword) {
      setPwdError('All password fields are required.');
      return;
    }
    if (pwdData.newPassword !== pwdData.confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }
    if (pwdData.newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }

    setPwdLoading(true);
    try {
      await api.patch('/admin/change-password', {
        currentPassword: pwdData.currentPassword,
        newPassword: pwdData.newPassword
      });
      setIsPwdModalOpen(false);
      setPwdData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showAlert('success', 'Password updated successfully!');
    } catch (err) {
      setPwdError(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setPwdLoading(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <AdminSidebar />
      <div className="main-content">
        <AdminHeader />
        <div className="page-content admin-profile-bg">
          <div className="admin-container">
            <h1 className="profile-page-title">Personal Information</h1>
            <div className="profile-card">
              
              <div className="profile-photo-section">
                <div className="profile-avatar-large" style={{ overflow: 'hidden' }}>
                  {profilePhoto ? (
                    <img src={profilePhoto} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    getInitials(formData.fullName)
                  )}
                </div>
                <div className="profile-photo-actions">
                  <h3>Profile Photo</h3>
                  <p>Recommended 300x300px. JPG, PNG or GIF.</p>
                  <input type="file" accept="image/png, image/jpeg, image/gif" ref={fileInputRef} style={{ display: 'none' }} onChange={handleFileChange} />
                  <div className="photo-btn-group">
                    <button className="btn-upload" onClick={handleUploadClick}>Upload New</button>
                    <button className="btn-remove" onClick={handleRemovePhoto}>Remove</button>
                  </div>
                </div>
              </div>

              <div className="profile-form-grid">
                <div className="form-group">
                  <label>Full Name</label>
                  <input type="text" value={formData.fullName} onChange={(e) => setFormData({...formData, fullName: e.target.value})} />
                </div>
                <div className="form-group">
                  <label>Email Address</label>
                  <input type="email" value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})} />
                </div>
              </div>

              <div className="form-group">
                <label>Admin Role (Access Level)</label>
                <select value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})}>
                  <option value="Admin">Admin</option>
                  <option value="System Administrator">System Administrator</option>
                  <option value="Resource Moderator">Resource Moderator</option>
                  <option value="Support Staff">Support Staff</option>
                </select>
              </div>

              <div className="form-group">
                <label>Short Bio / Admin Notes</label>
                <textarea rows="4" value={formData.bio} onChange={(e) => setFormData({...formData, bio: e.target.value})}></textarea>
              </div>

              <div className="profile-update-actions">
                <span className="last-updated">Last updated: Just now</span>
                <div className="update-btn-group">
                  <button className="btn-cancel" onClick={() => { setFormData({...adminData}); setProfilePhoto(adminData.profilePhoto); }}>Cancel</button>
                  <button className="btn-update" onClick={handleUpdateProfile}>Update Profile</button>
                </div>
              </div>

              <div className="profile-security-actions">
                <button className="btn-security" onClick={() => setIsPwdModalOpen(true)}>
                  <span className="sec-icon">🔒</span> Change Password
                </button>
                <button className="btn-signout" onClick={handleSignOutClick}>
                  <span className="sec-icon">🚪</span> Sign Out
                </button>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* 1. Password Reset Modal */}
      {isPwdModalOpen && (
        <div className="sm-modal-overlay">
          <div className="sm-modal form-modal" style={{ backgroundColor: '#1E1E1E', border: '1px solid #333' }}>
            <div className="sm-modal-header">
              <h3 style={{ color: '#FFF' }}>Change Password</h3>
              <button className="close-btn" onClick={() => { setIsPwdModalOpen(false); setPwdError(''); }}>✕</button>
            </div>
            <div className="sm-modal-body">
              {pwdError && (
                <div style={{ background: '#3b1c1c', border: '1px solid #d63031', color: '#ff7675', padding: '10px 12px', borderRadius: '8px', marginBottom: '12px', fontSize: '0.88rem' }}>
                  {pwdError}
                </div>
              )}
              <div className="form-group">
                <label style={{ color: '#A0A0A0' }}>Current Password</label>
                <input
                  type="password"
                  placeholder="Enter current password"
                  value={pwdData.currentPassword}
                  onChange={(e) => setPwdData({ ...pwdData, currentPassword: e.target.value })}
                  style={{ backgroundColor: '#121212', color: '#FFF', border: '1px solid #333' }}
                />
              </div>
              <div className="form-group">
                <label style={{ color: '#A0A0A0' }}>New Password</label>
                <input
                  type="password"
                  placeholder="Enter new password"
                  value={pwdData.newPassword}
                  onChange={(e) => setPwdData({ ...pwdData, newPassword: e.target.value })}
                  style={{ backgroundColor: '#121212', color: '#FFF', border: '1px solid #333' }}
                />
              </div>
              <div className="form-group">
                <label style={{ color: '#A0A0A0' }}>Confirm New Password</label>
                <input
                  type="password"
                  placeholder="Confirm new password"
                  value={pwdData.confirmPassword}
                  onChange={(e) => setPwdData({ ...pwdData, confirmPassword: e.target.value })}
                  style={{ backgroundColor: '#121212', color: '#FFF', border: '1px solid #333' }}
                />
              </div>
              <button className="btn-orange-solid mt-4" style={{ width: '100%' }} onClick={handlePasswordUpdate} disabled={pwdLoading}>
                {pwdLoading ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Custom Sign Out Modal (Matching Student UI) */}
      {isSignOutModalOpen && (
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
              <button className="admin-btn-signout-confirm" onClick={confirmSignOut}>Sign Out</button>
              <button className="admin-btn-signout-cancel" onClick={() => setIsSignOutModalOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {alertModal.isOpen && (
        <div className="sm-modal-overlay">
          <div className="sm-modal" style={{ backgroundColor: '#1E1E1E', border: '1px solid #333', padding: '30px', textAlign: 'center', borderRadius: '12px', maxWidth: '400px' }}>
            <div style={{ fontSize: '48px', marginBottom: '15px' }}>
              {alertModal.type === 'success' ? '✅' : '⚠️'}
            </div>
            <h3 style={{ color: '#FFF', marginBottom: '10px', fontSize: '22px' }}>
              {alertModal.type === 'success' ? 'Success!' : 'Oops!'}
            </h3>
            <p style={{ color: '#A0A0A0', marginBottom: '30px', fontSize: '15px' }}>
              {alertModal.message}
            </p>
            <button className="btn-orange-solid" onClick={closeAlert} style={{ width: '100%', padding: '12px' }}>
              OK
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminProfilePage;