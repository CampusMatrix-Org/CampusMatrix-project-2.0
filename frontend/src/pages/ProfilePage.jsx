import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './ProfilePage.css';
import './DashboardPage.css';

function ProfilePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const { updateUser, logout } = useAuth();

  const [profilePic, setProfilePic] = useState(null);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    degree: '',
    bio: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);

  // Fetch real user data from backend on mount
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await api.get('/auth/me');
        if (response.data.success) {
          const user = response.data.data;
          setFormData({
            fullName: user.fullName || '',
            email: user.email || '',
            degree: user.degree || '',
            bio: user.bio || ''
          });
          // Set avatar from user data or fallback to UI Avatars
          if (user.avatar) {
            setProfilePic(user.avatar);
          } else {
            setProfilePic(
              `https://ui-avatars.com/api/?name=${encodeURIComponent(user.fullName || 'User')}&background=FF7043&color=fff`
            );
          }
        }
      } catch {
        setError('Failed to load profile. Please refresh.');
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, []);

  // --- Photo Upload Logic ---
  const handleUploadClick = () => fileInputRef.current.click();
  
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Image file is too large. Max 5MB allowed.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => setProfilePic(e.target.result);
      reader.readAsDataURL(file);
    }
  };
  
  const handleRemovePic = () => {
    const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(formData.fullName || 'User')}&background=E0E0E0&color=888`;
    setProfilePic(fallback);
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

  if (loading) {
    return (
      <div className="dashboard-layout">
        <Sidebar />
        <div className="main-content">
          <Header />
          <div className="page-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <p style={{ color: '#888', fontSize: '1rem' }}>Loading profile...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        
        <div className="page-content">
          <div className="profile-scroll">
          <div className="profile-container">
            <h1 className="page-title">Personal Information</h1>
            
            {error && <div style={{ background: '#fff0f0', border: '1px solid #ffcdd2', color: '#c0392b', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>{error}</div>}
            {success && <div style={{ background: '#f0fff4', border: '1px solid #c3e6cb', color: '#155724', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>{success}</div>}

            <div className="profile-card">
              
              {/* Photo Section */}
              <div className="profile-photo-section">
                <div className="photo-wrapper">
                  {profilePic && <img src={profilePic} alt="Profile" className="profile-image-large" />}
                </div>
                <div className="photo-actions">
                  <h3>Profile Photo</h3>
                  <p>Recommended 300x300px. JPG, PNG or GIF.</p>
                  <div className="photo-btn-group">
                    <input 
                      type="file" 
                      accept="image/*" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      style={{ display: 'none' }} 
                    />
                    <button className="btn-upload" onClick={handleUploadClick}>Upload New</button>
                    <button className="btn-remove" onClick={handleRemovePic}>Remove</button>
                  </div>
                </div>
              </div>

              {/* Form Section */}
              <div className="profile-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>Full Name</label>
                    <input 
                      type="text" 
                      name="fullName" 
                      value={formData.fullName} 
                      onChange={handleChange} 
                    />
                  </div>
                  <div className="form-group">
                    <label>Email Address</label>
                    <input 
                      type="email" 
                      name="email" 
                      value={formData.email} 
                      onChange={handleChange}
                      readOnly
                      style={{ opacity: 0.7, cursor: 'not-allowed' }}
                      title="Email cannot be changed"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Degree Program</label>
                  <input 
                    type="text" 
                    name="degree" 
                    value={formData.degree} 
                    onChange={handleChange}
                    placeholder="e.g. BSc Computer Science"
                  />
                </div>

                <div className="form-group">
                  <label>Short Bio</label>
                  <textarea 
                    name="bio" 
                    rows="4" 
                    value={formData.bio} 
                    onChange={handleChange}
                    placeholder="Tell us a bit about yourself..."
                  ></textarea>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="profile-footer">
                <p className="last-updated">Data loaded from your account</p>
                <div className="footer-actions">
                  <button className="btn-cancel" onClick={() => navigate('/dashboard')}>Cancel</button>
                  <button className="btn-update" onClick={handleUpdateProfile} disabled={saving}>
                    {saving ? 'Saving...' : 'Update Profile'}
                  </button>
                </div>
              </div>

              {/* Danger Zone */}
              <div className="profile-danger-zone">
                <button className="btn-outline" onClick={() => navigate('/change-password')}>
                  🔒 Change Password
                </button>
                <button className="btn-outline-danger" onClick={() => setIsSignOutModalOpen(true)}>
                  🚪 Sign Out
                </button>
              </div>

            </div>
          </div>
          </div>
        </div>
      </div>

      {/* Sign Out Modal */}
      {isSignOutModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content signout-modal">
            <div className="signout-icon-wrapper">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FF7043" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
            </div>
            <h2>Sign Out</h2>
            <p>Are you sure you want to sign out?</p>
            <div className="signout-actions">
              <button className="btn-signout-confirm" onClick={handleSignOutConfirm}>Sign Out</button>
              <button className="btn-signout-cancel" onClick={() => setIsSignOutModalOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfilePage;