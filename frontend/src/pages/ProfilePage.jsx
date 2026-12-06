import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, LogOut } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './ProfilePage.css';
import './DashboardPage.css';

function ProfilePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const { user, updateUser, logout } = useAuth();

  const getInitials = (name) => {
    const parts = String(name || 'User').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return (parts[0] || 'U').slice(0, 2).toUpperCase();
  };

  // Render instantly from the logged-in user that AuthContext has already
  // loaded. We deliberately avoid a second /auth/me request here (and any
  // external avatar service) so the page paints immediately.
  const [profilePic, setProfilePic] = useState(() => user?.avatar || null);
  const [formData, setFormData] = useState(() => ({
    fullName: user?.fullName || '',
    email: user?.email || '',
    degree: user?.degree || '',
    bio: user?.bio || ''
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);

  // --- Photo Upload Logic ---
  const handleUploadClick = () => fileInputRef.current.click();
  
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Avatars are stored as a base64 data URL inside the profile JSON
      // payload. Hosted serverless functions cap request bodies at ~4.5 MB, so
      // the raw image must stay comfortably below that once encoded.
      if (file.size > 2 * 1024 * 1024) {
        setError('Image file is too large. Max 2MB allowed.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => setProfilePic(e.target.result);
      reader.readAsDataURL(file);
    }
  };
  
  const handleRemovePic = () => {
    setProfilePic(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // --- Form Logic ---
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleUpdateProfile = async () => {
    setError('');
    setSuccess('');
    if (!formData.fullName.trim()) {
      setError('Full Name is required.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put('/users/me', {
        fullName: formData.fullName,
        degree: formData.degree,
        bio: formData.bio,
        avatar: profilePic || ''
      });
      if (res.data?.data) {
        updateUser(res.data.data);
      }
      setSuccess('Profile updated successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // --- Sign Out Logic ---
  const handleSignOutConfirm = () => {
    logout();
    setIsSignOutModalOpen(false);
    navigate('/login');
  };

  return (
    <div className="dashboard-layout"> <Sidebar /> <div className="main-content"> <Header /> <div className="page-content"> <div className="profile-scroll"> <div className="profile-container"> <div className="profile-title-row"> <h1 className="page-title">Personal Information</h1> </div>
            
            {error && <div className="profile-alert profile-alert-error">{error}</div>}
            {success && <div className="profile-alert profile-alert-success">{success}</div>}

            <div className="profile-card">
              
              {/* Photo Section */}
              <div className="profile-photo-section"> <div className="photo-wrapper">
                  {profilePic ? (
                    <img src={profilePic} alt="Profile" className="profile-image-large" />
                  ) : (
                    <div className="profile-image-large profile-initials" aria-label="Profile initials">
                      {getInitials(formData.fullName)}
                    </div>
                  )}
                </div> <div className="photo-actions"> <h3>Profile Photo</h3> <p>Recommended 300x300px. JPG, PNG or GIF.</p> <div className="photo-btn-group"> <input 
                      type="file" 
                      accept="image/*" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      style={{ display: 'none' }} 
                    /> <button className="btn-upload" onClick={handleUploadClick}>Upload New</button> <button className="btn-remove" onClick={handleRemovePic}>Remove</button> </div> </div> </div>

              {/* Form Section */}
              <div className="profile-form"> <div className="form-row"> <div className="form-group"> <label>Full Name</label> <input 
                      type="text" 
                      name="fullName" 
                      value={formData.fullName} 
                      onChange={handleChange} 
                    /> </div> <div className="form-group"> <label>Email Address</label> <input 
                      type="email" 
                      name="email" 
                      value={formData.email} 
                      onChange={handleChange}
                      readOnly
                      style={{ opacity: 0.7, cursor: 'not-allowed' }}
                      title="Email cannot be changed"
                    /> </div> </div> <div className="form-group"> <label>Degree Program</label> <input 
                    type="text" 
                    name="degree" 
                    value={formData.degree} 
                    onChange={handleChange}
                    placeholder="e.g. BSc Computer Science"
                  /> </div> <div className="form-group"> <label>Short Bio</label> <textarea 
                    name="bio" 
                    rows="4" 
                    value={formData.bio} 
                    onChange={handleChange}
                    placeholder="Tell us a bit about yourself..."
                  ></textarea> </div> </div>

              {/* Footer Actions */}
              <div className="profile-footer"> <p className="last-updated">Data loaded from your account</p> <div className="footer-actions"> <button className="btn-cancel" onClick={() => navigate('/dashboard')}>Cancel</button> <button className="btn-update" onClick={handleUpdateProfile} disabled={saving}>
                    {saving ? 'Saving...' : 'Update Profile'}
                  </button> </div> </div>

              {/* Danger Zone */}
              <div className="profile-danger-zone"> <button className="btn-outline" onClick={() => navigate('/change-password')}>
                  <Lock size={16} aria-hidden="true" /> Change Password
                </button> <button className="btn-outline-danger" onClick={() => setIsSignOutModalOpen(true)}>
                  <LogOut size={16} aria-hidden="true" /> Sign Out
                </button> </div> </div> </div> </div> </div> </div>

      {/* Sign Out Modal */}
      {isSignOutModalOpen && (
        <div className="modal-overlay"> <div className="modal-content signout-modal"> <div className="signout-icon-wrapper"> <LogOut size={18} /> </div> <h2>Sign Out</h2> <p>Are you sure you want to sign out?</p> <div className="signout-actions"> <button className="btn-signout-confirm" onClick={handleSignOutConfirm}>Sign Out</button> <button className="btn-signout-cancel" onClick={() => setIsSignOutModalOpen(false)}>Cancel</button> </div> </div> </div>
      )}
    </div>
  );
}

export default ProfilePage;