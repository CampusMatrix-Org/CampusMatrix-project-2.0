import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, ArrowLeft, ArrowRight, Diamond } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import './LoginPage.css'; // Using the master CSS!
import AuthThemeToggle from '../components/AuthThemeToggle';

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [resetUrl, setResetUrl] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault(); 
    setLoading(true); 
    setError(''); 
    setMessage('');
    setResetUrl('');

    try {
      const response = await api.post('/auth/forgot-password', { email });
      if (response.data.success) { 
        setMessage("Success! Password reset instructions have been generated."); 
        if (response.data.resetUrl) {
          setResetUrl(response.data.resetUrl);
        }
        setEmail(''); 
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <div className="auth-container">
      <AuthThemeToggle />
      <div className="auth-left-panel">
        <div className="auth-illustration-container"><img src="/student-hero.jpg" alt="Student Studying" className="auth-student-img" /></div>
        <div className="auth-left-content">
          <div className="auth-logo-small"><span className="icon" aria-hidden="true" style={{display:"inline-flex",alignItems:"center"}}><Diamond size={18} /></span> CampusMatrix</div>
          <h1 className="auth-left-title">Secure your access</h1>
          <p className="auth-left-subtitle">Your progress is safe with us. Just follow the instructions to reset your password.</p>
        </div>
      </div>
      <div className="auth-right-panel">
        <div className="auth-animated-bg"><div className="auth-ring ring-1"></div></div>
        <div className="auth-form-container" style={{ textAlign: 'center' }}>
          <h2 className="auth-form-title">Forgot Password?</h2>
          <p className="auth-form-subtitle">No worries, we'll send you reset instructions.</p>
          {error && <div className="auth-error-message">{error}</div>}
          {message && <div className="auth-success-message">{message}</div>}
          {resetUrl && (
            <div style={{ marginTop: '14px', marginBottom: '14px', padding: '12px', background: '#E3F2FD', borderRadius: '10px', border: '1px solid #90CAF9' }}>
              <p style={{ margin: '0 0 8px 0', fontSize: '0.82rem', color: '#0D47A1', fontWeight: '600' }}>
                Direct reset link (development):
              </p>
              <a 
                href={resetUrl} 
                style={{ display: 'inline-block', padding: '8px 14px', background: '#1976D2', color: '#fff', borderRadius: '8px', textDecoration: 'none', fontWeight: '600', fontSize: '0.82rem' }}
              >
                Reset Password Now <ArrowRight size={14} aria-hidden="true" style={{ verticalAlign: 'middle' }} />
              </a>
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <div className="auth-input-group" style={{ textAlign: 'left' }}>
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <button type="submit" className="auth-btn auth-primary-btn" disabled={loading}>{loading ? "Sending..." : "Reset Password"}</button>
          </form>
          <Link to="/login" className="auth-back-to-login"><ArrowLeft size={14} aria-hidden="true" style={{ verticalAlign: 'middle' }} /> Back to Login</Link>
        </div>
      </div>
    </div>
  );
}
export default ForgotPasswordPage;
