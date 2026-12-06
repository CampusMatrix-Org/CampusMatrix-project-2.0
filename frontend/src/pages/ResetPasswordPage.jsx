import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, ArrowLeft, Diamond } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import './LoginPage.css';
import AuthThemeToggle from '../components/AuthThemeToggle';

function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tokenFromUrl = searchParams.get('token') || '';

  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!token.trim()) {
      setError('Reset token is missing or invalid.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setError('Password must be at least 8 characters with both letters and numbers.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/auth/reset-password', {
        token: token.trim(),
        newPassword
      });
      if (response.data.success) {
        setMessage('Password reset successfully! Redirecting to login...');
        setTimeout(() => navigate('/login'), 1500);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired reset token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <AuthThemeToggle />
      <div className="auth-left-panel">
        <div className="auth-illustration-container">
          <img src="/student-hero.jpg" alt="Student Studying" className="auth-student-img" />
        </div>
        <div className="auth-left-content">
          <div className="auth-logo-small"><span className="icon" aria-hidden="true" style={{display:"inline-flex",alignItems:"center"}}><Diamond size={18} /></span> CampusMatrix</div>
          <h1 className="auth-left-title">Set a New Password</h1>
          <p className="auth-left-subtitle">Choose a strong password to keep your CampusMatrix account secure.</p>
        </div>
      </div>

      <div className="auth-right-panel">
        <div className="auth-animated-bg"><div className="auth-ring ring-1"></div></div>
        <div className="auth-form-container">
          <h2 className="auth-form-title">Reset Password</h2>
          <p className="auth-form-subtitle">Enter your new password below.</p>
          {error && <div className="auth-error-message">{error}</div>}
          {message && <div className="auth-success-message">{message}</div>}

          <form onSubmit={handleSubmit}>
            {!tokenFromUrl && (
              <div className="auth-input-group">
                <label>Reset Token</label>
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste reset token"
                  required
                />
              </div>
            )}

            <div className="auth-input-group">
              <label>New Password</label>
              <div className="auth-password-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  required
                />
                <button type="button" className="auth-eye-icon" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <small style={{ color: '#8899aa', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                Must be at least 8 characters with letters and numbers (e.g. Pass1234)
              </small>
            </div>

            <div className="auth-input-group">
              <label>Confirm New Password</label>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                required
              />
            </div>

            <button type="submit" className="auth-btn auth-primary-btn" disabled={loading}>
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>

          <Link to="/login" className="auth-back-to-login"><ArrowLeft size={14} aria-hidden="true" style={{ verticalAlign: 'middle' }} /> Back to Login</Link>
        </div>
      </div>
    </div>
  );
}

export default ResetPasswordPage;

