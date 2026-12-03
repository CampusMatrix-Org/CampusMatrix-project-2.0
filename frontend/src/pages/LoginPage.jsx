import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './LoginPage.css';

function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [formData, setFormData] = useState({ email: '', password: '', rememberMe: false });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({ ...formData, [name]: type === 'checkbox' ? checked : value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await api.post('/auth/login', {
        email: formData.email,
        password: formData.password,
        portal: 'Student'
      });
      if (response.data.success) {
        const { token, role } = response.data.data || response.data;
        if (role !== 'Student') {
          setError('Access denied. Admin accounts cannot sign in to the Student Portal.');
          return;
        }
        await login(token, role, formData.rememberMe);
        navigate('/dashboard'); 
      }
    } catch (err) {
      setError(err.response?.data?.message || "Invalid email or password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-left-panel">
        <div className="auth-left-content">
          <div className="auth-logo-small"><span className="icon">🏛️</span> CampusMatrix</div>
          <h1 className="auth-left-title">Welcome back to your Command Center</h1>
          <p className="auth-left-subtitle">Log in to pick up right where you left off and keep your academic momentum going.</p>
        </div>
        <div className="auth-illustration-container">
          <img src="/student.png" alt="Student Login" className="auth-student-img" />
        </div>
      </div>
      
      <div className="auth-right-panel">
        <div className="auth-animated-bg"><div className="auth-ring ring-1"></div><div className="auth-ring ring-2"></div></div>
        <div className="auth-form-container">
          <h2 className="auth-form-title">Welcome Back</h2>
          <p className="auth-form-subtitle">Please enter your details to sign in to CampusMatrix</p>
          
          {error && <div className="auth-error-message">{error}</div>}
          
          <form onSubmit={handleSubmit}>
            <div className="auth-input-group">
              <label>Email Address</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="name@university.edu" required />
            </div>
            <div className="auth-input-group">
              <label>Password</label>
              <div className="auth-password-wrapper">
                <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} placeholder="••••••••" required />
                <button type="button" className="auth-eye-icon" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path>
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path>
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"></path>
                      <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                  )}
                </button>
              </div>
            </div>
            
            <div className="auth-checkbox-group">
              <label><input type="checkbox" name="rememberMe" checked={formData.rememberMe} onChange={handleChange} /> Remember me for 30 days</label>
            </div>

            <button type="submit" className="auth-btn auth-primary-btn" disabled={loading}>
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>
          
          <p className="auth-login-link">Don't have an account? <Link to="/register">Register here</Link></p>
          <p className="auth-forgot-password"><Link to="/forgot-password">Forgot Password</Link></p>

         
          <div className="auth-portal-divider"></div>

          <button 
            type="button" 
            className="auth-portal-switch-btn"
            onClick={() => navigate('/admin/login')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              <polyline points="9 12 11 14 15 10"></polyline>
            </svg>
            Go to Admin Portal
          </button>

          <div className="auth-portal-footer-links">
            <span>TERMS OF SERVICE</span>
            <span>PRIVACY POLICY</span>
            <span>HELP CENTER</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;