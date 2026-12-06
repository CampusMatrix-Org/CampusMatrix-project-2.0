import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, ArrowLeft, Diamond } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './LoginPage.css';
import AuthThemeToggle from '../components/AuthThemeToggle';

function AdminLoginPage() {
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
        rememberMe: formData.rememberMe,
        portal: 'Admin'
      });
      if (response.data.success) {
        const { token, role } = response.data.data || response.data;

        // Role check: only Admins can access this portal
        if (role !== 'Admin') {
          setError('Access denied. This portal is for administrators only.');
          return;
        }

        await login(token, role, formData.rememberMe);
        navigate('/admin');
      }
    } catch (err) {
      setError(err.response?.data?.message || "Invalid admin credentials. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container"> <AuthThemeToggle /> <div className="auth-left-panel"> <div className="auth-left-content"> <div className="auth-logo-small"><span className="icon" aria-hidden="true" style={{display:"inline-flex",alignItems:"center"}}><Diamond size={18} /></span> CampusMatrix</div> <h1 className="auth-left-title">Welcome back to your Command Center</h1> <p className="auth-left-subtitle">Log in with your administrator credentials to manage students, moderate resources, and monitor system health.</p> </div> <div className="auth-illustration-container"> <img src="/admin-hero.jpg" alt="Admin Login" className="auth-student-img" /> </div> </div> <div className="auth-right-panel"> <div className="auth-animated-bg"><div className="auth-ring ring-1"></div><div className="auth-ring ring-2"></div></div> <div className="auth-form-container"> <h2 className="auth-form-title">Admin Portal</h2> <p className="auth-form-subtitle">Please enter your admin details to sign in to CampusMatrix</p>

          {error && <div className="auth-error-message">{error}</div>}

          <form onSubmit={handleSubmit}> <div className="auth-input-group"> <label>Admin Email Address</label> <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="admin@campusmatrix.edu" required /> </div> <div className="auth-input-group"> <label>Password</label> <div className="auth-password-wrapper"> <input type={showPassword ? "text" : "password"} name="password" value={formData.password} onChange={handleChange} placeholder="Enter your password" required /> <button type="button" className="auth-eye-icon" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? (
                    <Eye size={20} />
                  ) : (
                    <EyeOff size={20} />
                  )}
                </button> </div> </div> <div className="auth-checkbox-group"> <label><input type="checkbox" name="rememberMe" checked={formData.rememberMe} onChange={handleChange} /> Remember me for 30 days</label> </div> <button type="submit" className="auth-btn auth-primary-btn" disabled={loading}>
              {loading ? "Signing In..." : "Sign In"}
            </button> </form> <p className="auth-login-link">Need admin access? <Link to="/admin/register">Request admin access</Link></p> <p className="auth-forgot-password"><Link to="/forgot-password">Forgot Password</Link></p> <div className="auth-portal-divider"></div> <button
            type="button"
            className="auth-portal-switch-btn"
            onClick={() => navigate('/login')}
          > <ArrowLeft size={16} />
            Back to Student Login
          </button> <div className="auth-portal-footer-links"> <Link to="/support">TERMS OF SERVICE</Link> <Link to="/support">PRIVACY POLICY</Link> <Link to="/support">HELP CENTER</Link> </div> </div> </div> </div>
  );
}

export default AdminLoginPage;
