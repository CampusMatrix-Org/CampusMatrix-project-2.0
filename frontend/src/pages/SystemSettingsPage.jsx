import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, RefreshCw, KeyRound, ShieldCheck } from 'lucide-react';
import './SystemSettingsPage.css';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import { useMaintenance } from '../context/MaintenanceContext'; 
import api from '../services/api';

const SystemSettingsPage = () => {
  const { isMaintenanceMode, setIsMaintenanceMode } = useMaintenance();
  // API Key & Stats State
  const [apiKey, setApiKey] = useState('');
  const [maskedKey, setMaskedKey] = useState('');
  const [keyStatus, setKeyStatus] = useState(null); // { type: 'success'|'error', text }
  const [keySaving, setKeySaving] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [twoFactorAuth, setTwoFactorAuth] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [apiUsage, setApiUsage] = useState({ limit: 0, used: 0 });

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await api.get('/admin/settings');
        const data = res.data?.data || res.data;
        if (data) {
          if (typeof data.maintenanceMode === 'boolean') {
            setIsMaintenanceMode(data.maintenanceMode);
          }
          if (typeof data.twoFactorAuth === 'boolean') {
            setTwoFactorAuth(data.twoFactorAuth);
          }
          if (data.geminiApiKeyMasked) {
            setMaskedKey(data.geminiApiKeyMasked);
          }
          if (data.dailyApiLimit !== undefined || data.tokensUsed !== undefined) {
            setApiUsage({
              limit: data.dailyApiLimit ?? 1000000,
              used: data.tokensUsed ?? 0
            });
          }
          return;
        }
      } catch (err) {
        console.warn('Failed to fetch admin settings. Trying dashboard fallback.', err);
      }

      try {
        const response = await api.get('/admin/dashboard');
        if (response.data && response.data.apiUsage) {
          setApiUsage(response.data.apiUsage);
        }
      } catch (err) {
        console.warn('Failed to fetch api usage stats. Using fallback.', err);
      }
    };
    fetchSettings();
  }, [setIsMaintenanceMode]);
  
  const handleUpdateKey = async () => {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setKeyStatus({ type: 'error', text: 'Please enter a new Gemini API key first.' });
      return;
    }
    setKeySaving(true);
    setKeyStatus(null);
    try {
      const res = await api.patch('/admin/settings/api-usage', { geminiApiKey: trimmed });
      const updatedMasked = res.data?.data?.geminiApiKeyMasked;
      if (updatedMasked) setMaskedKey(updatedMasked);
      setApiKey('');
      setKeyStatus({ type: 'success', text: 'Gemini API key updated successfully.' });
    } catch (err) {
      setKeyStatus({
        type: 'error',
        text: err.response?.data?.message || 'Could not update the API key. Please try again.'
      });
    } finally {
      setKeySaving(false);
    }
  };

  const handleMaintenanceToggle = async (checked) => {
    setSettingsError('');
    setIsMaintenanceMode(checked);
    try {
      await api.patch('/admin/settings/maintenance', { maintenanceMode: checked });
    } catch (err) {
      setIsMaintenanceMode(!checked); // roll back optimistic update
      setSettingsError(err.response?.data?.message || 'Could not update maintenance mode. Please try again.');
    }
  };

  const handleTwoFactorToggle = async (checked) => {
    setSettingsError('');
    setTwoFactorAuth(checked);
    try {
      await api.patch('/admin/settings/2fa', { twoFactorAuth: checked });
    } catch (err) {
      setTwoFactorAuth(!checked); // roll back optimistic update
      setSettingsError(err.response?.data?.message || 'Could not update 2FA setting. Please try again.');
    }
  };

  const usagePercent = apiUsage.limit > 0
    ? Math.min(100, Math.round((apiUsage.used / apiUsage.limit) * 100))
    : 0;

  return (
    <div className="dashboard-layout"> <AdminSidebar /> <div className="main-content"> <AdminHeader /> <div className="page-content sys-bg"> <div className="admin-container">
            
            {/* Page Header */}
            <div className="sys-header-row"> <h1>System Settings</h1> <p>Configure global application parameters, security protocols, and monitor system health.</p> </div>

            {/* --- API Configuration Card --- */}
            <div className="sys-card"> <div className="sys-card-header"> <span className="icon-orange"><KeyRound size={20} aria-hidden="true" /></span> <h2>API Configuration</h2> </div> <div className="sys-card-body">
                
                {/* Limit Boxes */}
                <div className="api-stats-row"> <div className="api-stat-box"> <span className="stat-label">Daily Limit</span> <div className="stat-val">{apiUsage.limit.toLocaleString()} <span className="stat-unit">tokens</span></div> </div> <div className="api-stat-box"> <span className="stat-label">Tokens Used</span> <div className="stat-val">{apiUsage.used.toLocaleString()} <span className="stat-unit">tokens</span></div> </div> </div>

                {/* Progress Bar */}
                <div className="api-progress-section"> <div className="progress-top"> <div> <strong>Gemini AI Token Usage</strong> <div className="progress-sub">Based on current billing cycle</div> </div> <div className="progress-percent">{usagePercent}%</div> </div> <div className="progress-bar-bg"> <div className="progress-bar-fill" style={{ width: `${usagePercent}%` }}></div> </div> <div className="progress-bottom">{apiUsage.used.toLocaleString()} / {apiUsage.limit.toLocaleString()} tokens used today</div> </div>

                {/* API Key Input */}
                <div className="api-key-section"> <label>Gemini API Key</label>
                  {maskedKey && (
                    <p style={{ margin: '0 0 8px 0', fontSize: '0.8rem', color: '#7A8699' }}>
                      Current key: <code>{maskedKey}</code> — enter a new key below to replace it.
                    </p>
                  )}
                  <div className="api-input-group"> <div className="input-wrapper"> <input 
                        type={showKey ? "text" : "password"} 
                        value={apiKey} 
                        placeholder={maskedKey ? 'Enter a new Gemini API key' : 'Enter your Gemini API key'}
                        onChange={(e) => { setApiKey(e.target.value); setKeyStatus(null); }}
                        autoComplete="off"
                      /> <button type="button" className="eye-btn" aria-label={showKey ? 'Hide key' : 'Show key'} onClick={() => setShowKey(!showKey)}>
                        {showKey ? (
                          <EyeOff size={18} aria-hidden="true" />
                        ) : (
                          <Eye size={18} aria-hidden="true" />
                        )}
                      </button> </div> <button className="btn-orange-solid" onClick={handleUpdateKey} disabled={keySaving}>
                      <RefreshCw size={16} aria-hidden="true" /> {keySaving ? 'Updating...' : 'Update Key'}
                    </button> </div>
                  {keyStatus && (
                    <p style={{ margin: '10px 0 0 0', fontSize: '0.85rem', fontWeight: 600, color: keyStatus.type === 'success' ? '#1E8E3E' : '#D93025' }}>
                      {keyStatus.text}
                    </p>
                  )}
                  <p style={{ margin: '8px 0 0 0', fontSize: '0.78rem', color: '#7A8699' }}>
                    The key is stored securely and used by the AI Study Assistant. A key set in the server environment (GEMINI_API_KEY) takes precedence.
                  </p>
                </div> </div> </div>

            {/* --- Security & Global Settings Card --- */}
            <div className="sys-card"> <div className="sys-card-header"> <span className="icon-orange"><ShieldCheck size={20} aria-hidden="true" /></span> <h2>Security & Global Settings</h2> </div> <div className="sys-card-body">
                
                {/* Dark Mode toggle moved to the top bar */}

                {settingsError && (
                  <div style={{ background: '#fff0f0', border: '1px solid #ffcdd2', color: '#c0392b', padding: '10px 12px', borderRadius: '8px', marginBottom: '14px', fontSize: '0.85rem' }}>
                    {settingsError}
                  </div>
                )}

                {/* Maintenance Mode Toggle */}
                <div className="setting-toggle-row"> <div> <strong>Maintenance Mode</strong> <p>Temporarily disable student access to the portal.</p> </div> <label className="switch"> <input 
                      type="checkbox" 
                      checked={isMaintenanceMode} 
                      onChange={(e) => handleMaintenanceToggle(e.target.checked)} 
                    /> <span className="slider round"></span> </label> </div>

                {/* 2FA Toggle */}
                <div className="setting-toggle-row no-border"> <div> <strong>Two-Factor Authentication (2FA)</strong> <p>Require admin users to enter a code from an authenticator app. <em>(Planned - not enforced yet.)</em></p> </div> <label className="switch" title="Two-factor authentication enforcement is coming in a future release" style={{ opacity: 0.55 }}> <input 
                      type="checkbox" 
                      checked={twoFactorAuth} 
                      disabled
                      onChange={(e) => handleTwoFactorToggle(e.target.checked)} 
                    /> <span className="slider round"></span> </label> </div> </div> </div> <div className="sys-footer-text">
              © 2024 CampusMatrix Integration Suite. Build v2.4.12-Stable
            </div> </div> </div> </div> </div>
  );
};

export default SystemSettingsPage;