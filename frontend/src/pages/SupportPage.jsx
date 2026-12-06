import React from 'react';
import { Link } from 'react-router-dom';
import { Diamond, Lightbulb, GraduationCap, Handshake, Mail, ArrowRight, Sun, Moon } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import './SupportPage.css';

function SupportPage() {
  const { isDarkMode, setIsDarkMode } = useSettings();

  return (
    <div className="support-container">
      <div className="support-bg-rings" aria-hidden="true">
        <div className="bg-ring ring-level-1"></div>
        <div className="bg-ring ring-level-2"></div>
        <div className="bg-ring ring-level-3"></div>
        <div className="bg-ring ring-level-4"></div>
        <div className="bg-ring ring-level-5"></div>
        <div className="bg-ring ring-level-6"></div>
        <div className="bg-ring ring-level-7"></div>
      </div>

      <header className="support-navbar">
        <Link to="/" className="support-logo-link" title="Back to Home">
          <div className="support-logo-badge">
            <span className="support-logo-icon" aria-hidden="true"><Diamond size={18} /></span>
          </div>
          <span className="support-logo-text">CampusMatrix</span>
        </Link>
        <div className="support-pill-badge">
          <span className="support-badge-dot"></span>
          <span>CAMPUSMATRIX HELP &amp; STORY</span>
        </div>
        <div className="support-nav-actions">
          <button
            type="button"
            className="support-theme-toggle"
            title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setIsDarkMode(!isDarkMode)}
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <main className="support-main">
        <div className="support-grid">
          <div className="support-card support-mission-card">
            <span className="support-section-label">OUR MISSION</span>
            <h1 className="support-mission-title">The Central Operating System for Higher Education</h1>
            <p className="support-mission-desc">
              CampusMatrix was established to reduce fragmented portals, disjointed schedules, and disconnected resources.
              We bring campus life into one unified ecosystem with course tracking, study tools, and clear academic workflows.
            </p>

            <div className="support-features-grid">
              <div className="support-feature-box">
                <div className="feature-icon-wrapper light-bulb-icon" aria-hidden="true"><Lightbulb size={22} /></div>
                <h3 className="feature-title">Student-First Innovation</h3>
                <p className="feature-desc">Every tool is designed to reduce admin friction and make daily study work simpler.</p>
              </div>
              <div className="support-feature-box">
                <div className="feature-icon-wrapper grad-cap-icon" aria-hidden="true"><GraduationCap size={22} /></div>
                <h3 className="feature-title">Academic Excellence</h3>
                <p className="feature-desc">Reliable workflows for tasks, resources, analytics, and academic planning.</p>
              </div>
              <div className="support-feature-box">
                <div className="feature-icon-wrapper handshake-icon" aria-hidden="true"><Handshake size={22} /></div>
                <h3 className="feature-title">Seamless Collaboration</h3>
                <p className="feature-desc">Shared resources and communication-friendly experiences for students and admins.</p>
              </div>
            </div>
          </div>

          <div className="support-card support-helpdesk-card">
            <span className="support-section-label">HELP DESK</span>
            <h2 className="support-helpdesk-title">We&apos;re Here For You</h2>
            <p className="support-helpdesk-desc">
              Need help with your account, admin access, resources, or study tools? Our support channel is ready.
            </p>

            <div className="support-email-box">
              <div className="support-email-icon" aria-hidden="true"><Mail size={22} /></div>
              <div className="support-email-content">
                <span className="support-email-sub">DIRECT SUPPORT EMAIL</span>
                <a href="mailto:support@campusmatrix.edu" className="support-email-address">support@campusmatrix.edu</a>
                <span className="support-email-reply"><span className="reply-dot"></span> Typically replies in &lt; 2 hrs</span>
              </div>
            </div>

            <div className="support-hours-row">
              <div className="hours-col"><span className="hours-text">Academic Days: 8am - 10pm EST</span></div>
              <div className="hours-col text-right"><span className="hours-text">Weekend On-Call: 10am - 6pm EST</span></div>
            </div>

            <div className="support-guides-section">
              <span className="support-guides-title">FREQUENTLY SEARCHED GUIDES</span>
              <div className="support-guides-list">
                <button className="support-guide-row" onClick={() => alert('Use the Student Portal for student sign-in and the Admin Portal for admin sign-in. Admin access requires Super Admin approval.')}>
                  <span className="guide-title">How student/admin portal access works</span>
                  <span className="guide-arrow" aria-hidden="true"><ArrowRight size={16} /></span>
                </button>
                <button className="support-guide-row" onClick={() => alert('Go to Settings to manage profile and app preferences. Dark mode is available from the top header toggle.')}>
                  <span className="guide-title">Where to find settings and theme controls</span>
                  <span className="guide-arrow" aria-hidden="true"><ArrowRight size={16} /></span>
                </button>
                <button className="support-guide-row" onClick={() => alert('If you requested admin access, wait for Super Admin approval. Once approved, sign in from the Admin Portal.')}>
                  <span className="guide-title">Admin access approval process</span>
                  <span className="guide-arrow" aria-hidden="true"><ArrowRight size={16} /></span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default SupportPage;
