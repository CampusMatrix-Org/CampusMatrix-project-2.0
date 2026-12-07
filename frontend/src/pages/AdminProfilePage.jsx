import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Shield, CheckCircle2, AlertTriangle, Lock, LogOut } from 'lucide-react';
import './AdminProfilePage.css';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import { useAdmin } from '../context/AdminContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const mapAdminToForm = (adminData) => ({
  fullName: adminData?.fullName || '',
  email: adminData?.email || '',
  bio: adminData?.bio || ''
});

const AdminProfilePage = () => {
  const navigate = useNavigate();
  const { adminData, updateAdminData } = useAdmin();
  const { logout } = useAuth();

  const [formData, setFormData] = useState(() => mapAdminToForm(adminData));
  const [profilePhoto, setProfilePhoto] = useState(adminData?.profilePhoto || null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('');

  const [isPwdModalOpen, setIsPwdModalOpen] = useState(false);
  const [pwdData, setPwdData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);

  const [alertModal, setAlertModal] = useState({ isOpen: false, type: '', message: '' });

  const fileInputRef = useRef(null);

  useEffect(() => {
    setFormData(mapAdminToForm(adminData));
    setProfilePhoto(adminData?.profilePhoto || null);
  }, [adminData]);

  const showAlert = (type, message) => {
    setAlertModal({ isOpen: true, type, message });
  };

  const closeAlert = () => {
    setAlertModal({ isOpen: false, type: '', message: '' });
  };

  const resetForm = () => {
    setFormData(mapAdminToForm(adminData));
    setProfilePhoto(adminData?.profilePhoto || null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUpdateProfile = async () => {
    if (isSaving) return;

    const fullName = formData.fullName.trim();
    const email = formData.email.trim();

    if (!fullName || !email) {
      showAlert('error', 'Name and Email cannot be empty!');
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      showAlert('error', 'Please enter a valid email address.');
      return;
    }

    setIsSaving(true);
    try {
      await updateAdminData({
        fullName,
        email,
        bio: formData.bio.trim(),
        profilePhoto
      });
      setLastUpdated(new Date().toLocaleString());
      showAlert('success', 'Profile information updated successfully!');
    } catch (err) {
      showAlert('error', err.response?.data?.message || 'Could not update your profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showAlert('error', 'Please choose a valid image file (JPG, PNG or GIF).');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      showAlert('error', 'Image is too large. Please choose a file smaller than 2 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setProfilePhoto(reader.result);
    };
    reader.onerror = () => {
      showAlert('error', 'Could not read the selected image. Please try another file.');
    };
    reader.readAsDataURL(file);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleRemovePhoto = () => {
    setProfilePhoto(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getInitials = (name) => {
    const safeName = (name || '').trim();
    if (!safeName) return 'AU';
    const parts = safeName.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return safeName.substring(0, 2).toUpperCase();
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

  const roleLabel = adminData?.isSuperAdmin
    ? 'Super Administrator'
    : (adminData?.role === 'Admin' ? 'Administrator' : (adminData?.role || 'Administrator'));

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
                  <p>Recommended 300x300px. JPG, PNG or GIF (max 2 MB).</p>
                  <input
                    type="file"
                    accept="image/png, image/jpeg, image/gif"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                  <div className="photo-btn-group">
                    <button type="button" className="btn-upload" onClick={handleUploadClick}>Upload New</button>
                    <button type="button" className="btn-remove" onClick={handleRemovePhoto}>Remove</button>
                  </div>
                </div>
              </div>

              <div className="profile-form-grid">
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Admin Role (Access Level)</label>
                <input
                  type="text"
                  value={roleLabel}
                  readOnly
                  disabled
                  title="Access level is managed by the Super Administrator and cannot be changed here."
                />
              </div>

              <div className="form-group">
                <label>Short Bio / Admin Notes</label>
                <textarea
                  rows="4"
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                ></textarea>
              </div>

              <div className="profile-update-actions">
                <span className="last-updated">
                  {lastUpdated ? `Last updated: ${lastUpdated}` : 'Changes are saved to your account.'}
                </span>
                <div className="update-btn-group">
                  <button type="button" className="btn-cancel" onClick={resetForm} disabled={isSaving}>
                    Cancel
                  </button>
                  <button type="button" className="btn-update" onClick={handleUpdateProfile} disabled={isSaving}>
                    {isSaving ? 'Saving...' : 'Update Profile'}
                  </button>
                </div>
              </div>

              <div className="profile-security-actions">
                <button type="button" className="btn-security" onClick={() => setIsPwdModalOpen(true)}>
                  <Lock size={16} aria-hidden="true" /> Change Password
                </button>
                <button type="button" className="btn-signout" onClick={handleSignOutClick}>
                  <LogOut size={16} aria-hidden="true" /> Sign Out
                </button>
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
                <button
                  type="button"
                  className="close-btn"
                  onClick={() => { setIsPwdModalOpen(false); setPwdError(''); }}
                >
                  <X size={16} />
                </button>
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
                <button
                  type="button"
                  className="btn-orange-solid mt-4"
                  style={{ width: '100%' }}
                  onClick={handlePasswordUpdate}
                  disabled={pwdLoading}
                >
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
              <div className="admin-signout-icon-wrapper"><Shield size={16} /></div>
              <h2>Sign Out</h2>
              <p>Are you sure you want to sign out?</p>
              <div className="admin-signout-actions">
                <button type="button" className="admin-btn-signout-confirm" onClick={confirmSignOut}>Sign Out</button>
                <button type="button" className="admin-btn-signout-cancel" onClick={() => setIsSignOutModalOpen(false)}>Cancel</button>
              </div>
            </div>
          </div>
        )}

        {alertModal.isOpen && (
          <div className="sm-modal-overlay">
            <div className="sm-modal" style={{ backgroundColor: '#1E1E1E', border: '1px solid #333', padding: '30px', textAlign: 'center', borderRadius: '12px', maxWidth: '400px' }}>
              <div style={{ fontSize: '48px', marginBottom: '15px', color: alertModal.type === 'success' ? '#52C41A' : '#FAAD14' }}>
                {alertModal.type === 'success' ? <CheckCircle2 size={48} aria-hidden="true" /> : <AlertTriangle size={48} aria-hidden="true" />}
              </div>
              <h3 style={{ color: '#FFF', marginBottom: '10px', fontSize: '22px' }}>
                {alertModal.type === 'success' ? 'Success!' : 'Oops!'}
              </h3>
              <p style={{ color: '#A0A0A0', marginBottom: '30px', fontSize: '15px' }}>
                {alertModal.message}
              </p>
              <button type="button" className="btn-orange-solid" onClick={closeAlert} style={{ width: '100%', padding: '12px' }}>
                OK
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminProfilePage;
