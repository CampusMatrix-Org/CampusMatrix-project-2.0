import React, { useState } from 'react';
import { Globe, Mail, Monitor, Check, ChevronDown } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { useSettings } from '../context/SettingsContext';
import './SettingsPage.css';
import './DashboardPage.css'; // global layout

function SettingsPage() {
  const { 
    language, setLanguage, 
    emailNotifs, setEmailNotifs, 
    desktopAlerts, desktopPermission,
    toggleDesktopAlerts, sendTestDesktopAlert,
    saveSettings, resetToDefaults, t
  } = useSettings();

  const [isLangModalOpen, setIsLangModalOpen] = useState(false);
  const [tempLang, setTempLang] = useState(language);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setSaveError('');
    try {
      const ok = await saveSettings();
      if (ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      } else {
        setSaveError('Could not save your preferences to the server. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  // Map language codes to display names
  const langNames = { en: "English (US)", si: "සිංහල (Sinhala)", ta: "தமிழ் (Tamil)" };

  const handleConfirmLanguage = () => {
    setLanguage(tempLang);
    setIsLangModalOpen(false);
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        
        <div className="page-content">
          <div className="settings-scroll">
          <div className="settings-container">
            
            <div className="settings-header">
              <h1>{t('systemPrefs')}</h1>
              <p>{t('sysDesc')}</p>
            </div>

                        {/* Appearance Section */}
            <div className="settings-section">
              <h3>{t('appearance')}</h3>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-icon"><Globe size={20} aria-hidden="true" /></div>
                  <div className="setting-text">
                    <h4>{t('primaryLang')}</h4>
                    <p>{t('langDesc')}</p>
                  </div>
                </div>
                <button className="lang-selector-btn" onClick={() => setIsLangModalOpen(true)}>
                  {langNames[language]} <ChevronDown size={16} aria-hidden="true" />
                </button>
              </div>
              <p style={{ marginTop: 10, fontSize: '0.82rem', color: '#888' }}>Theme (Dark/Light) can be switched from the top bar.</p>
            </div>

            {/* Notifications Section */}
            <div className="settings-section">
              <h3>{t('notifications')}</h3>
              
              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-icon"><Mail size={20} aria-hidden="true" /></div>
                  <div className="setting-text">
                    <h4>{t('emailNotifs')}</h4>
                    <p>{t('emailDesc')}</p>
                  </div>
                </div>
                <div className={`toggle-switch ${emailNotifs ? 'active' : ''}`} onClick={() => setEmailNotifs(!emailNotifs)}>
                  <div className="toggle-knob"></div>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <div className="setting-icon"><Monitor size={20} aria-hidden="true" /></div>
                  <div className="setting-text">
                    <h4>{t('desktopAlerts')}</h4>
                    <p>{t('desktopDesc')}</p>
                    {desktopAlerts && desktopPermission === 'denied' && (
                      <span className="desktop-perm-hint blocked">
                        Blocked in browser settings — allow notifications in the address bar.
                      </span>
                    )}
                    {desktopAlerts && desktopPermission === 'default' && (
                      <span className="desktop-perm-hint">
                        Browser permission needed to show alerts.
                      </span>
                    )}
                  </div>
                </div>
                <div className="desktop-alert-controls">
                  {desktopAlerts && desktopPermission !== 'denied' && (
                    <button
                      type="button"
                      className="desktop-test-btn"
                      onClick={sendTestDesktopAlert}
                    >
                      {desktopPermission === 'granted' ? 'Test Alert' : 'Allow Browser Alerts'}
                    </button>
                  )}
                  <div className={`toggle-switch ${desktopAlerts ? 'active' : ''}`} onClick={toggleDesktopAlerts}>
                    <div className="toggle-knob"></div>
                  </div>
                </div>
              </div>
            </div>

            {saveError && (
              <p style={{ margin: '0 0 12px', color: '#D63031', fontSize: '0.88rem', fontWeight: 600 }}>
                {saveError}
              </p>
            )}

            <div className="settings-actions">
              <button className="btn-reset" onClick={resetToDefaults}>{t('reset')}</button>
              <button className="btn-save" onClick={handleSave} disabled={saving}>
                {saved ? <> <Check size={16} aria-hidden="true" /> {t('saveSuccess')}</> : (saving ? 'Saving...' : t('save'))}
              </button>
            </div>

          </div>
          </div>
        </div>
      </div>

      {/* Language Selection Modal */}
      {isLangModalOpen && (
        <div className="lang-modal-overlay">
          <div className="lang-modal">
            <h2>Select Language</h2>
            
            {['en', 'si', 'ta'].map((code) => (
              <div 
                key={code}
                className={`lang-option ${tempLang === code ? 'selected' : ''}`}
                onClick={() => setTempLang(code)}
              >
                <span>{langNames[code]}</span>
                {tempLang === code && <span style={{color: '#FF7043', display: 'inline-flex'}}><Check size={16} aria-hidden="true" /></span>}
              </div>
            ))}

            <div className="lang-modal-actions">
              <button className="btn-reset" onClick={() => setIsLangModalOpen(false)}>Cancel</button>
              <button className="btn-save" onClick={handleConfirmLanguage} style={{padding: '8px 20px'}}>Confirm</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default SettingsPage;
