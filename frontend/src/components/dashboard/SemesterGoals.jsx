import React, { useState, useEffect } from 'react';
import { useSettings } from '../../context/SettingsContext';
import api from '../../services/api';

const fallbackGoals = [
  { title: 'CampusMatrix Project', progress: '85%', color: '#FF7043' },
  { title: 'Java & OOP Mastery', progress: '92%', color: '#0984E3' },
  { title: 'HCI & UX Design', progress: '75%', color: '#6C5CE7' },
  { title: 'Database Systems', progress: '65%', color: '#E17055' },
  { title: 'Statistics & Probability', progress: '60%', color: '#00B894' },
  { title: 'Graphic Design Portfolio', progress: '80%', color: '#FDCB6E' },
  { title: 'Macroeconomics', progress: '40%', color: '#A0A0A0' },
  { title: 'VotingApp Frontend', progress: '30%', color: '#FF7043' },
  { title: 'Network Security', progress: '88%', color: '#0984E3' },
  { title: 'Software Design Patterns', progress: '55%', color: '#6C5CE7' },
  { title: 'React.js Advanced Concepts', progress: '45%', color: '#00B894' },
  { title: 'MongoDB Optimization', progress: '70%', color: '#E17055' },
  { title: 'API Contract Designing', progress: '85%', color: '#FDCB6E' },
  { title: 'Version Control (Advanced Git)', progress: '60%', color: '#FF7043' },
  { title: 'Open Source Contribution', progress: '15%', color: '#0984E3' }
];

const fallbackYearlyGoals = [
  { title: 'Complete 30 Credit Units', progress: '75%', color: '#0984E3' },
  { title: 'Maintain GPA above 3.7', progress: '90%', color: '#FF7043' },
  { title: 'Publish 1 Research Paper', progress: '50%', color: '#6C5CE7' },
  { title: 'Complete Industry Internship', progress: '100%', color: '#00B894' },
  { title: 'Learn Cloud Architecture (AWS)', progress: '60%', color: '#FDCB6E' },
  { title: 'Contribute to Open Source Projects', progress: '40%', color: '#E17055' }
];

function SemesterGoals() {
  const { t } = useSettings();
  const [activeTab, setActiveTab] = useState('semester');
  const [goals, setGoals] = useState([]);
  const [yearlyGoals, setYearlyGoals] = useState([]);
  const [stats, setStats] = useState({ gpa: 3.8, credits: 18 });

  useEffect(() => {
    const fetchGoals = async () => {
      try {
        const response = await api.get('/dashboard/me');
        if (response.data) {
          setGoals(response.data.goals || fallbackGoals);
          setYearlyGoals(response.data.yearlyGoals?.length ? response.data.yearlyGoals : fallbackYearlyGoals);
          setStats({ gpa: response.data.gpa || 3.8, credits: response.data.credits || 18 });
        }
      } catch (err) {
        console.warn('Failed to fetch semester goals. Using fallback.', err);
        setGoals(fallbackGoals);
        setYearlyGoals(fallbackYearlyGoals);
      }
    };
    fetchGoals();
  }, []);

  const displayedGoals = activeTab === 'semester' ? goals : yearlyGoals;

  return (
    <div className="widget-card flex-col">
      <div className="widget-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '4px', background: '#F5F5F5', padding: '3px', borderRadius: '10px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('semester')}
            style={{
              border: 'none',
              background: activeTab === 'semester' ? '#FF7043' : 'transparent',
              color: activeTab === 'semester' ? '#FFFFFF' : '#666',
              borderRadius: '8px',
              padding: '4px 10px',
              fontSize: '0.82rem',
              fontWeight: '700',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            {t('semesterGoals')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('yearly')}
            style={{
              border: 'none',
              background: activeTab === 'yearly' ? '#FF7043' : 'transparent',
              color: activeTab === 'yearly' ? '#FFFFFF' : '#666',
              borderRadius: '8px',
              padding: '4px 10px',
              fontSize: '0.82rem',
              fontWeight: '700',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Yearly Goals
          </button>
        </div>
        <span className="subtitle-tag">{activeTab === 'semester' ? t('spring2026') : '2025/2026'}</span>
      </div>
      
      <div className="widget-scroll-area">
        {displayedGoals.map((goal, index) => (
          <div className="goal-item" key={index}>
            <div className="goal-info">
              <span>{goal.title}</span>
              <span>{goal.progress}</span>
            </div>
            <div className="progress-bg">
              <div 
                className="progress-fill" 
                style={{ width: goal.progress, background: goal.color }}
              ></div>
            </div>
          </div>
        ))}
      </div>

      <div className="widget-fixed-footer stats-footer">
        <div className="stat-box">
          <h2>{stats.gpa}</h2>
          <p>{t('currentGpa')}</p>
        </div>
        <div className="stat-box border-left">
          <h2>{stats.credits}</h2>
          <p>{t('credits')}</p>
        </div>
      </div>
    </div>
  );
}

export default SemesterGoals;