import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './AcademicAnalyticsPage.css';

function AcademicAnalyticsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [analytics, setAnalytics] = useState({
    overallGpa: 0,
    totalCredits: 0,
    gpaTrend: [],
    studyDistribution: [],
    strengthsWeaknesses: [],
    workload: { deadlines: 0, intensity: 'Light', difficulty: 'Medium' }
  });

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchAnalytics = async () => {
      try {
        const response = await api.get('/analytics/me');
        if (!cancelled && response.data) {
          setAnalytics(response.data);
        }
      } catch (err) {
        console.warn('Failed to fetch analytics from API:', err);
      }
    };
    fetchAnalytics();
    return () => { cancelled = true; };
  }, [user]);

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        
        <div className="page-content">
          <div className="analytics-workspace">
            
            {/* Breadcrumbs */}
            <div className="analytics-breadcrumb">
              <span className="analytics-link" onClick={() => navigate('/study-tools')}>Study Tools</span>
              <span className="analytics-separator"> &gt; </span>
              <span className="analytics-current">Academic Analytics</span>
            </div>

            <p className="analytics-subtitle">Detailed insights into your academic journey and learning efficiency.</p>

            {/* Top Metrics Cards */}
            <div className="metrics-grid">
              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Overall GPA</span>
                  <span className="metric-trend positive">{analytics.overallGpa > 0 ? 'Current' : 'Not Set'}</span>
                </div>
                <h2 className="metric-value">{analytics.overallGpa > 0 ? analytics.overallGpa : '—'}</h2>
              </div>
              
              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Total Credits</span>
                  <span className="metric-trend requirement">Requirement: 120</span>
                </div>
                <h2 className="metric-value">{analytics.totalCredits > 0 ? analytics.totalCredits : '—'}</h2>
                <div className="progress-bar-bg"><div className="progress-bar-fill" style={{width: `${Math.min(100, Math.round(((analytics.totalCredits || 0) / 120) * 100))}%`}}></div></div>
              </div>
            </div>

            {/* Charts Section */}
            <div className="charts-grid">
              <div className="chart-card">
                <div className="chart-header">
                  <div>
                    <h3>GPA Trend</h3>
                    <p>Performance over semesters</p>
                  </div>
                  <select className="chart-select"><option>Last 6 Semesters</option></select>
                </div>
                <div className="chart-container">
                  {analytics.gpaTrend.length === 0 ? (
                    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#888', fontSize: '0.9rem' }}>
                      No GPA trend data recorded yet.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.gpaTrend} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorGpa" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#FF7043" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#FF7043" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} dy={10} />
                        <YAxis domain={[2.0, 4.0]} axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} />
                        <Tooltip contentStyle={{borderRadius: '10px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)'}} />
                        <Area type="monotone" dataKey="gpa" stroke="#FF7043" strokeWidth={3} fillOpacity={1} fill="url(#colorGpa)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-header">
                  <div>
                    <h3>Study Distribution</h3>
                    <p>Hours spent across core subjects</p>
                  </div>
                  <div className="chart-legend"><span className="legend-dot"></span> Active Week</div>
                </div>
                <div className="chart-container">
                  {analytics.studyDistribution.length === 0 ? (
                    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#888', fontSize: '0.9rem' }}>
                      Complete focus sessions or add tasks to see study distribution.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.studyDistribution} margin={{ top: 10, right: 0, left: -20, bottom: 0 }} barSize={30}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} />
                        <Tooltip cursor={{fill: '#FFF0EB'}} contentStyle={{borderRadius: '10px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)'}} />
                        <Bar dataKey="hours" fill="#FF7043" radius={[4, 4, 0, 0]}>
                          {analytics.studyDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 2 ? '#FF7043' : '#FFDDCB'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Strengths & Weaknesses */}
            <div className="skills-section">
              <div className="skills-header">
                <h3>Strengths & Weaknesses</h3>
                <p>A breakdown of proficiency across core academic skills.</p>
              </div>
              {analytics.strengthsWeaknesses.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: '#888', fontSize: '0.9rem' }}>
                  No skill assessments recorded yet.
                </div>
              ) : (
                <div className="circular-skills-grid">
                  {analytics.strengthsWeaknesses.map((skill, idx) => (
                    <div className="circular-skill-card" key={idx}>
                      <div className="circular-progress" style={{background: `conic-gradient(${skill.color} ${skill.val * 3.6}deg, #F0F0F0 0deg)`}}>
                        <div className="inner-circle"><span>{skill.val}%</span></div>
                      </div>
                      <h4>{skill.title}</h4>
                      <p>{skill.desc}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Workload & Stress Analysis */}
            <div className="workload-section">
              <div className="workload-info">
                <h3>Workload & Stress Analysis</h3>
                <p className="workload-desc">Real-time mental health and capacity monitoring calculated based on upcoming deadlines and active study sessions.</p>
                <div className="stress-tip">
                  <span className="tip-icon">💡</span>
                  <div>
                    <strong>STRESS TIP</strong>
                    <p>Consider a 15-minute mindfulness break to reset your focus.</p>
                  </div>
                </div>
              </div>
              
              <div className="stress-meter-box">
                 <div className="stress-circle">
                    <span>{analytics.workload.deadlines > 5 ? 'HIGH' : analytics.workload.deadlines > 2 ? 'MODERATE' : 'LOW'}</span>
                    <strong>{analytics.workload.deadlines > 5 ? 'Elevated Risk' : analytics.workload.deadlines > 2 ? 'Balanced Load' : 'Manageable'}</strong>
                 </div>
              </div>

              <div className="workload-bars">
                <div className="w-bar-row">
                  <div className="w-label"><span>UPCOMING DEADLINES</span> <span className="badge">{analytics.workload.deadlines} Tasks</span></div>
                </div>
                <div className="w-bar-row">
                  <div className="w-label"><span>STUDY INTENSITY</span> <span>{analytics.workload.intensity}</span></div>
                  <div className="w-bg"><div className="w-fill" style={{width: `${analytics.workload.intensity === 'Heavy' ? 85 : analytics.workload.intensity === 'Moderate' ? 55 : 25}%`, background: '#FF7043'}}></div></div>
                </div>
                <div className="w-bar-row">
                  <div className="w-label"><span>COURSE DIFFICULTY</span> <span>{analytics.workload.difficulty}</span></div>
                  <div className="w-bg"><div className="w-fill" style={{width: '50%', background: '#FDCB6E'}}></div></div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default AcademicAnalyticsPage;