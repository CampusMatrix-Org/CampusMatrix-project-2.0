import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, ArrowLeft, Diamond } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import './LoginPage.css';
import AuthThemeToggle from '../components/AuthThemeToggle';

function AdminRegisterPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ fullName: '', email: '', password: '', confirmPassword: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/auth/register-admin', {
        fullName: formData.fullName,
        email: formData.email,
        password: formData.password
      });
      if (res.data?.success) {
        setSuccess(res.data.message || 'Request submitted. Wait for Super Admin approval before signing in.');
        setFormData({ fullName: '', email: '', password: '', confirmPassword: '' });
        setTimeout(() => navigate('/admin/login'), 1800);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Admin registration request failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container"> <AuthThemeToggle /> <div className="auth-left-panel"> <div className="auth-left-content"> <div className="auth-logo-small"><span className="icon" aria-hidden="true" style={{display:"inline-flex",alignItems:"center"}}><Diamond size={18} /></span> CampusMatrix</div> <h1 className="auth-left-title">Request Admin Access</h1> <p className="auth-left-subtitle">
            Submit your details to request an administrator account. A Super Admin must approve your request before you can sign in.
          </p> </div> <div className="auth-illustration-container"> <img src="/admin-hero.jpg" alt="Admin Portal" className="auth-student-img" /> </div> </div> <div className="auth-right-panel"> <div className="auth-animated-bg"><div className="auth-ring ring-1"></div><div className="auth-ring ring-2"></div></div> <div className="auth-form-container"> <h2 className="auth-form-title">Admin Access Request</h2> <p className="auth-form-subtitle">Your account will be created as <strong>Pending</strong> until the Super Admin approves it.</p>

          {error && <div className="auth-error-message">{error}</div>}
          {success && <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', borderRadius: 8, padding: '10px 12px', marginBottom: 14, fontSize: '0.86rem' }}>{success}</div>}

          <form onSubmit={handleSubmit}> <div className="auth-input-group"> <label>Full Name</label> <input type="text" name="fullName" value={formData.fullName} onChange={handleChange} placeholder="Your full name" required /> </div> <div className="auth-input-group"> <label>Admin Email Address</label> <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="admin@campusmatrix.edu" required /> </div> <div className="auth-input-group"> <label>Password</label> <div className="auth-password-wrapper"> <input type={showPassword ? 'text' : 'password'} name="password" value={formData.password} onChange={handleChange} placeholder="Enter your password" required minLength={8} /> <button type="button" className="auth-eye-icon" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? (
                    <Eye size={20} />
                  ) : (
                    <EyeOff size={20} />
                  )}
                </button> </div> </div> <div className="auth-input-group"> <label>Confirm Password</label> <div className="auth-password-wrapper"> <input type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} placeholder="Confirm your password" required minLength={8} /> <button type="button" className="auth-eye-icon" aria-label={showConfirmPassword ? 'Hide password' : 'Show password'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                  {showConfirmPassword ? (
                    <Eye size={20} />
                  ) : (
                    <EyeOff size={20} />
                  )}
                </button> </div> </div> <button type="submit" className="auth-btn auth-primary-btn" disabled={loading}>
              {loading ? 'Submitting request...' : 'Request Admin Access'}
            </button> </form> <p className="auth-login-link" style={{ marginTop: 16 }}>
            Already approved? <Link to="/admin/login">Sign in to Admin Portal</Link> </p> <p className="auth-login-link" style={{ marginTop: 8 }}>
            Student instead? <Link to="/register">Create a student account</Link> </p> </div> </div> </div>
  );
}

export default AdminRegisterPage;
