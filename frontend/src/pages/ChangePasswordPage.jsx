import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, ArrowLeft, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import api from '../services/api';
import './ChangePasswordPage.css';
import './DashboardPage.css';

const EyeIcon = () => (
  <Eye size={20} />
);

const EyeOffIcon = () => (
  <EyeOff size={20} />
);

function ChangePasswordPage() {
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const getStrength = (password) => {
    if (!password) return { label: '', percent: 0, color: 'transparent' };
    let strength = 0;
    if (password.length >= 8) strength += 1;
    if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) strength += 1;
    if (/[^A-Za-z0-9]/.test(password)) strength += 1;

    if (strength === 1) return { label: 'Weak', percent: 33, color: '#D63031' };
    if (strength === 2) return { label: 'Medium', percent: 66, color: '#FDCB6E' };
    if (strength === 3) return { label: 'Strong', percent: 100, color: '#00B894' };
    return { label: 'Weak', percent: 33, color: '#D63031' };
  };

  const strength = getStrength(newPassword);

  const handleUpdate = async () => {
    setError('');
    setSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('All fields are required.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match!');
      return;
    }

    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('New password must be at least 8 characters with letters and numbers.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.put('/auth/change-password', { currentPassword, newPassword });
      if (response.data.success) {
        setSuccess('Password changed successfully!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => navigate('/profile'), 1500);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to change password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => navigate('/profile');

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        
        <div className="page-content">
          <div className="cp-container">
            
            <div className="cp-breadcrumb">
              <span className="cp-link" onClick={() => navigate('/profile')}>Personal Information</span>
              <span className="cp-separator"> &gt; </span>
              <span className="cp-current">Change Password</span>
            </div>
            
            <div className="cp-card">
              <div className="cp-header">
                <h2><Lock size={20} aria-hidden="true" /> Change Password</h2>
              </div>

              {error && <div style={{ background: '#fff0f0', border: '1px solid #ffcdd2', color: '#c0392b', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>{error}</div>}
              {success && <div style={{ background: '#f0fff4', border: '1px solid #c3e6cb', color: '#155724', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>{success}</div>}

              <div className="cp-form">
                
                {/* Current Password */}
                <div className="cp-form-group">
                  <label>Current Password</label>
                  <div className="cp-input-wrapper">
                    <input 
                      type={showCurrent ? "text" : "password"} 
                      placeholder="Enter current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                    <button type="button" className="cp-eye-btn" onClick={() => setShowCurrent(!showCurrent)}>
                      {showCurrent ? <EyeIcon /> : <EyeOffIcon />}
                    </button>
                  </div>
                </div>

                {/* New Password & Strength */}
                <div className="cp-form-group">
                  <label>New Password</label>
                  <div className="cp-input-wrapper">
                    <input 
                      type={showNew ? "text" : "password"} 
                      placeholder="New Password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                    <button type="button" className="cp-eye-btn" onClick={() => setShowNew(!showNew)}>
                      {showNew ? <EyeIcon /> : <EyeOffIcon />}
                    </button>
                  </div>
                  
                  {newPassword && (
                    <div className="cp-strength-section">
                      <div className="cp-strength-header">
                        <span className="cp-strength-label">PASSWORD STRENGTH</span>
                        <span className="cp-strength-value" style={{ color: strength.color }}>{strength.label}</span>
                      </div>
                      <div className="cp-strength-bar-bg">
                        <div 
                          className="cp-strength-bar-fill" 
                          style={{ width: `${strength.percent}%`, backgroundColor: strength.color }}
                        ></div>
                      </div>
                      <p className="cp-strength-hint">Use at least 8 characters including letters and numbers.</p>
                    </div>
                  )}
                </div>

                {/* Confirm New Password */}
                <div className="cp-form-group cp-mt-more">
                  <label>Confirm New Password</label>
                  <div className="cp-input-wrapper">
                    <input 
                      type={showConfirm ? "text" : "password"} 
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                    <button type="button" className="cp-eye-btn" onClick={() => setShowConfirm(!showConfirm)}>
                      {showConfirm ? <EyeIcon /> : <EyeOffIcon />}
                    </button>
                  </div>
                </div>

              </div>

              {/* Actions */}
              <div className="cp-actions">
                <button className="cp-btn-update" onClick={handleUpdate} disabled={loading}>
                  {loading ? 'Updating...' : 'Update Password'}
                </button>
                <button className="cp-btn-cancel" onClick={handleCancel} disabled={loading}>Cancel</button>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ChangePasswordPage;