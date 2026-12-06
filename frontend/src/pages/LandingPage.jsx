import React from 'react';
import './LandingPage.css';
import { Link } from 'react-router-dom';
import {
  Bot,
  CheckSquare,
  CalendarDays,
  BookOpen,
  BarChart3,
  Timer,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Sun,
  Moon,
  Diamond,
  Star,
  User,
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext';

const FEATURES = [
  {
    icon: Bot,
    tone: 'coral',
    title: 'AI Study Assistant',
    text: 'Turn messy notes into flashcards, summaries, and study plans in seconds.',
  },
  {
    icon: CheckSquare,
    tone: 'violet',
    title: 'Smart Task Manager',
    text: 'Plan assignments on a Kanban board that adapts to how you actually work.',
  },
  {
    icon: CalendarDays,
    tone: 'sky',
    title: 'Calendar & Exams',
    text: 'Every lecture, deadline, and countdown in one calm, colour-coded view.',
  },
  {
    icon: BookOpen,
    tone: 'amber',
    title: 'Personal Library',
    text: 'Store, organise, and share resources with a beautifully fast document vault.',
  },
  {
    icon: BarChart3,
    tone: 'emerald',
    title: 'Academic Analytics',
    text: 'See your GPA trajectory, workload, and study streaks at a glance.',
  },
  {
    icon: Timer,
    tone: 'rose',
    title: 'Focus Timer',
    text: 'Deep-work sessions with ambient modes that keep distraction out of reach.',
  },
];

const STEPS = [
  { step: '01', title: 'Create your account', text: 'Sign up with your university email and pick your degree.' },
  { step: '02', title: 'Bring your semester in', text: 'Add courses, deadlines, and resources - or let AI do the heavy lifting.' },
  { step: '03', title: 'Watch the chaos disappear', text: 'One dashboard for classes, tasks, notes, and results.' },
];

function LandingPage() {
  const { isDarkMode, setIsDarkMode } = useSettings();

  return (
    <div className="landing-container">
      <div className="landing-aurora" aria-hidden="true">
        <span className="landing-orb orb-1" />
        <span className="landing-orb orb-2" />
        <span className="landing-orb orb-3" />
        <span className="landing-grid-glow" />
      </div>

      <header className="landing-navbar">
        <Link to="/" className="landing-logo">
          <span className="landing-logo-mark" aria-hidden="true"><Diamond size={18} /></span>
          <span>CampusMatrix</span>
        </Link>
        <nav className="landing-nav-links" aria-label="Primary">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <Link to="/support">Support</Link>
        </nav>
        <div className="landing-nav-actions">
          <button
            type="button"
            className="landing-theme-toggle"
            title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setIsDarkMode(!isDarkMode)}
          >
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link to="/login" className="landing-ghost-btn">Log in</Link>
          <Link to="/register" className="landing-cta-btn">Get started</Link>
        </div>
      </header>

      <main className="landing-main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <div className="landing-badge">
              <span className="landing-badge-dot" />
              NOW ENROLLING - FALL 2026
            </div>
            <h1 className="landing-title">
              Your entire campus,
              <span className="landing-title-gradient"> in one brilliant hub.</span>
            </h1>
            <p className="landing-subtitle">
              Course tracking, AI study tools, deadlines, resources, and peer collaboration -
              beautifully unified so you can spend less time organising and more time thriving.
            </p>
            <div className="landing-button-group">
              <Link to="/register" className="landing-btn landing-primary-btn">
                Create free account <span className="landing-btn-arrow" aria-hidden="true"><ArrowRight size={18} /></span>
              </Link>
              <Link to="/login" className="landing-btn landing-secondary-btn">
                Sign in to your portal
              </Link>
            </div>
            <div className="landing-trust">
              <div className="landing-avatars" aria-hidden="true">
                <span><User size={17} strokeWidth={2.4} /></span>
                <span><User size={17} strokeWidth={2.4} /></span>
                <span><User size={17} strokeWidth={2.4} /></span>
                <span><User size={17} strokeWidth={2.4} /></span>
              </div>
              <p>
                Loved by <strong>500+ students</strong> across 12 universities
                <span className="landing-stars" aria-label="5 star rating" style={{ display: 'inline-flex', gap: '3px' }}>{[1, 2, 3, 4, 5].map((star) => <Star key={star} size={16} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />)}</span>
              </p>
            </div>
          </div>

          <div className="landing-hero-visual" aria-hidden="true">
            <div className="landing-preview">
              <div className="landing-preview-top">
                <span className="landing-preview-dot dot-red" />
                <span className="landing-preview-dot dot-amber" />
                <span className="landing-preview-dot dot-green" />
                <span className="landing-preview-url">campusmatrix.app/dashboard</span>
              </div>
              <div className="landing-preview-body">
                <div className="landing-preview-welcome">
                  <div>
                    <span className="landing-preview-eyebrow">GOOD MORNING, AMARA</span>
                    <strong>3 tasks due this week</strong>
                  </div>
                  <span className="landing-preview-pill"><Sparkles size={14} /> 12 day streak</span>
                </div>
                <div className="landing-preview-stats">
                  <div><span>GPA</span><strong>3.82</strong></div>
                  <div><span>Tasks</span><strong>08</strong></div>
                  <div><span>Focus</span><strong>4.5h</strong></div>
                </div>
                <div className="landing-preview-list">
                  <div className="landing-preview-row">
                    <span className="landing-preview-check done"><CheckCircle2 size={16} /></span>
                    <span>Data Structures report</span>
                    <em className="tag-done">Done</em>
                  </div>
                  <div className="landing-preview-row">
                    <span className="landing-preview-check" />
                    <span>Operating Systems lab</span>
                    <em className="tag-soon">Today</em>
                  </div>
                  <div className="landing-preview-row">
                    <span className="landing-preview-check" />
                    <span>Statistics revision deck</span>
                    <em className="tag-later">Fri</em>
                  </div>
                </div>
              </div>
            </div>
            <div className="landing-float-card float-a">
              <span className="float-icon"><Bot size={18} /></span>
              <div><strong>AI summary ready</strong><small>12 pages → 1 min read</small></div>
            </div>
            <div className="landing-float-card float-b">
              <span className="float-icon"><CheckCircle2 size={18} /></span>
              <div><strong>Assignment complete</strong><small>+40 focus points</small></div>
            </div>
          </div>
        </section>

        <section className="landing-stats" aria-label="Platform statistics">
          <div><strong>500+</strong><span>Active students</span></div>
          <div><strong>12</strong><span>Partner universities</span></div>
          <div><strong>98%</strong><span>Would recommend</span></div>
          <div><strong>24/7</strong><span>AI study support</span></div>
        </section>

        <section id="features" className="landing-section">
          <div className="landing-section-head">
            <span className="landing-eyebrow">EVERYTHING YOU NEED</span>
            <h2>One workspace. Zero chaos.</h2>
            <p>Powerful tools that feel like one calm, connected app.</p>
          </div>
          <div className="landing-feature-grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article className={`landing-feature-card tone-${feature.tone}`} key={feature.title}>
                  <span className="landing-feature-icon" aria-hidden="true"><Icon size={24} /></span>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                  <Link to="/register" className="landing-feature-link">Try it free <ArrowRight size={14} aria-hidden="true" /></Link>
                </article>
              );
            })}
          </div>
        </section>

        <section id="how" className="landing-section landing-how">
          <div className="landing-section-head">
            <span className="landing-eyebrow">UP AND RUNNING IN MINUTES</span>
            <h2>From scattered to sorted.</h2>
            <p>No onboarding maze. No 40-step setup. Just three quick steps.</p>
          </div>
          <div className="landing-steps">
            {STEPS.map((item) => (
              <div className="landing-step" key={item.step}>
                <span className="landing-step-number">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="landing-cta">
          <div className="landing-cta-glow" aria-hidden="true" />
          <span className="landing-eyebrow light">YOUR BEST SEMESTER STARTS HERE</span>
          <h2>Ready to own your semester?</h2>
          <p>Join CampusMatrix free and bring every class, deadline, and study session into one beautiful place.</p>
          <div className="landing-button-group center">
            <Link to="/register" className="landing-btn landing-cta-primary">
              Get started - it&apos;s free <span className="landing-btn-arrow" aria-hidden="true"><ArrowRight size={18} /></span>
            </Link>
            <Link to="/login" className="landing-btn landing-cta-secondary">
              I already have an account
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-brand">
          <span className="landing-logo-mark" aria-hidden="true"><Diamond size={18} /></span>
          <div>
            <strong>CampusMatrix</strong>
            <span>Built for the future of education.</span>
          </div>
        </div>
        <div className="landing-footer-links">
          <Link to="/support">Support</Link>
          <Link to="/login">Student portal</Link>
          <Link to="/admin/login">Admin portal</Link>
        </div>
        <p className="landing-footer-copy">© 2026 CampusMatrix Inc. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default LandingPage;
