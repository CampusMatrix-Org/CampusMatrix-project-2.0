import React, { useState, useEffect } from 'react';
import './AdminDashboardPage.css';
import api from '../services/api';

// Admin Components Import
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useMaintenance } from '../context/MaintenanceContext';

const AdminDashboardPage = () => {
  
  const { isMaintenanceMode } = useMaintenance();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLogsModalOpen, setIsLogsModalOpen] = useState(false);
  
  // Custom Calendar State
  const [calendarOpenFor, setCalendarOpenFor] = useState(null); 
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
  });
  const [tempSelectedDay, setTempSelectedDay] = useState(() => new Date().getDate()); 
  
  // Form States for the Modal
  const [reportType, setReportType] = useState('student');
  const [dateRange, setDateRange] = useState('last30');
  const [exportFormat, setExportFormat] = useState('csv');
  const [includeLogs, setIncludeLogs] = useState(false);
  const [anonymizeData, setAnonymizeData] = useState(true);

  const [stats, setStats] = useState({
    totalStudents: 0,
    activeUsers: 0,
    activeTasks: 0,
    resourceUploads: 0,
    systemAlerts: 0,
    storageUsed: '0 MB'
  });
  const [signupTrend, setSignupTrend] = useState([]);
  const [systemLogs, setSystemLogs] = useState([]);

  useEffect(() => {
    const mapLogEntry = (item, idx) => {
      const logType = (item.type || '').toLowerCase();
      const iconMap = {
        warning: { icon: '⚠️', color: '#FAAD14', bg: '#FFFBE6' },
        error: { icon: '🚨', color: '#FF4D4F', bg: '#FFF1F0' },
        success: { icon: '✅', color: '#52C41A', bg: '#F6FFED' },
        info: { icon: 'ℹ️', color: '#1890FF', bg: '#E6F7FF' }
      };
      const style = iconMap[logType] || { icon: '👤', color: '#52C41A', bg: '#F6FFED' };
      const parsedDate = item.time ? new Date(item.time) : null;
      const formattedTime = parsedDate && !isNaN(parsedDate.getTime())
        ? parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        : (item.time || 'Recently');

      return {
        id: item.id || idx + 1,
        type: item.type || 'info',
        icon: style.icon,
        title: item.title || item.action || 'System Activity',
        desc: item.desc || item.user || 'CampusMatrix',
        time: formattedTime,
        color: style.color,
        bg: style.bg
      };
    };

    const fetchAdminData = async () => {
      try {
        const response = await api.get('/admin/dashboard');
        if (response.data) {
          setStats({
            totalStudents: response.data.totalStudents ?? 0,
            activeUsers: response.data.activeUsers ?? 0,
            activeTasks: response.data.activeTasks ?? 0,
            resourceUploads: response.data.resourceUploads ?? 0,
            systemAlerts: response.data.systemAlerts ?? 0,
            storageUsed: response.data.storageUsed || '0 MB'
          });
          if (Array.isArray(response.data.signupTrend) && response.data.signupTrend.length > 0) {
            setSignupTrend(response.data.signupTrend);
          }
          const rawLogs = Array.isArray(response.data.systemLogs)
            ? response.data.systemLogs
            : (Array.isArray(response.data.recentActivity) ? response.data.recentActivity : []);
          setSystemLogs(rawLogs.map(mapLogEntry));
        }
      } catch (err) {
        console.warn('Failed to fetch admin stats:', err);
        setSystemLogs([]);
      }
    };
    fetchAdminData();
  }, []);

  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const calTitle = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const renderCalendarDays = () => {
    let days = [];
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(
        <span 
          key={i} 
          className={`cal-day ${tempSelectedDay === i ? 'active' : ''}`}
          onClick={() => setTempSelectedDay(i)}
        >
          {i}
        </span>
      );
    }
    return days;
  };

  const handleDateSelect = () => {
    const formattedDate = `${String(calMonth + 1).padStart(2, '0')}/${String(Math.min(tempSelectedDay, daysInMonth)).padStart(2, '0')}/${calYear}`;
    if (calendarOpenFor === 'start') setStartDate(formattedDate);
    if (calendarOpenFor === 'end') setEndDate(formattedDate);
    setCalendarOpenFor(null);
  };

  const downloadFile = (content, filename, mimeType = 'text/csv;charset=utf-8;') => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadLogs = () => {
    const rows = ['TYPE,TITLE,DESCRIPTION,TIME'];
    systemLogs.forEach(l => {
      rows.push(`"${l.type}","${String(l.title).replace(/"/g, '""')}","${String(l.desc).replace(/"/g, '""')}","${l.time}"`);
    });
    downloadFile(rows.join('\n'), 'CampusMatrix_System_Logs.csv');
  };

  const handleDownloadReport = async () => {
    try {
      let rows = [];
      if (reportType === 'student') {
        const res = await api.get('/admin/students');
        const students = Array.isArray(res.data) ? res.data : [];
        rows.push('STUDENT ID,NAME,EMAIL,JOIN DATE,STATUS');
        students.forEach((s, idx) => {
          const displayName = anonymizeData ? `Student-${idx + 1}` : s.name;
          const displayEmail = anonymizeData ? `hidden-${idx + 1}@campusmatrix.edu` : s.email;
          rows.push(`"${s.studentId}","${displayName}","${displayEmail}","${s.joinDate || ''}","${s.status}"`);
        });
      } else if (reportType === 'resource') {
        const res = await api.get('/admin/resources');
        const resources = Array.isArray(res.data) ? res.data : [];
        rows.push('TITLE,TYPE,UPLOADER,DATE,SIZE,STATUS');
        resources.forEach((r, idx) => {
          const uploader = anonymizeData ? `User-${idx + 1}` : r.uploader;
          rows.push(`"${r.title}","${r.type}","${uploader}","${r.date}","${r.size}","${r.status}"`);
        });
      } else {
        rows.push('METRIC,VALUE');
        rows.push(`Total Students,${stats.totalStudents}`);
        rows.push(`Active Students,${stats.activeUsers}`);
        rows.push(`Active Tasks,${stats.activeTasks}`);
        rows.push(`Resource Uploads,${stats.resourceUploads}`);
        rows.push(`System Alerts,${stats.systemAlerts}`);
        rows.push(`Storage Used,${stats.storageUsed}`);
      }

      if (includeLogs && systemLogs.length > 0) {
        rows.push('');
        rows.push('SYSTEM LOGS');
        rows.push('TITLE,DESCRIPTION,TIME');
        systemLogs.forEach(l => {
          rows.push(`"${String(l.title).replace(/"/g, '""')}","${String(l.desc).replace(/"/g, '""')}","${l.time}"`);
        });
      }

      const ext = exportFormat === 'csv' ? 'csv' : exportFormat === 'excel' ? 'xls' : 'txt';
      downloadFile(rows.join('\n'), `CampusMatrix_${reportType}_report.${ext}`);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Report generation error:', err);
      alert('Failed to generate report.');
    }
  };

  return (
    <div className="dashboard-layout">
      {/* Admin Sidebar */}
      <AdminSidebar />
      
      <div className="main-content">
        {/* Admin Header */}
        <AdminHeader />
        
        <div className="page-content">
          <div className="admin-container scrollable">
            
            {/* 3. Maintenance Alert Banner (Only visible if ON) */}
            {isMaintenanceMode && (
              <div style={{ 
                backgroundColor: '#FFFBE6', border: '1px solid #FFE58F', padding: '16px 20px', 
                borderRadius: '8px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' 
              }}>
                <span style={{ fontSize: '24px' }}>⚠️</span>
                <div>
                  <h4 style={{ margin: '0 0 4px 0', color: '#D46B08', fontSize: '14px', fontWeight: '700' }}>
                    Maintenance Mode is Active
                  </h4>
                  <p style={{ margin: 0, color: '#8C8C8C', fontSize: '13px' }}>
                    Students are currently locked out of the system. Remember to disable this in System Settings when updates are complete.
                  </p>
                </div>
              </div>
            )}

            {/* Page Header */}
            <div className="admin-page-header">
              <div>
                <h1>Overview Dashboard</h1>
                <p>Welcome back, here's what's happening today.</p>
              </div>
              <div className="admin-header-actions">
                <button className="admin-btn-outline">📅 Last 30 Days</button>
                <button className="admin-btn-primary" onClick={() => setIsModalOpen(true)}>
                  ➕ Generate Report
                </button>
              </div>
            </div>

            {/* Statistics Cards */}
            <div className="admin-stats-grid">
              <div className="admin-stat-card">
                <div className="admin-stat-top">
                  <div>
                    <h3 className="stat-title">TOTAL STUDENTS</h3>
                    <h2 className="stat-value">{stats.totalStudents}</h2>
                  </div>
                  <div className="stat-icon" style={{ color: '#E64A19', background: '#FFF0EB' }}>👤</div>
                </div>
                <div className="stat-trend positive"><strong>{stats.activeUsers}</strong> <span className="trend-text">active accounts</span></div>
              </div>

              <div className="admin-stat-card">
                <div className="admin-stat-top">
                  <div>
                    <h3 className="stat-title">ACTIVE TASKS</h3>
                    <h2 className="stat-value">{stats.activeTasks}</h2>
                  </div>
                  <div className="stat-icon" style={{ color: '#1890FF', background: '#E6F7FF' }}>📋</div>
                </div>
                <div className="stat-trend positive"><span className="trend-text">Pending &amp; in-progress</span></div>
              </div>

              <div className="admin-stat-card">
                <div className="admin-stat-top">
                  <div>
                    <h3 className="stat-title">RESOURCE UPLOADS</h3>
                    <h2 className="stat-value">{stats.resourceUploads}</h2>
                  </div>
                  <div className="stat-icon" style={{ color: '#722ED1', background: '#F9F0FF' }}>📄</div>
                </div>
                <div className="stat-trend"><span className="trend-text">Storage: {stats.storageUsed}</span></div>
              </div>

              <div className="admin-stat-card border-red">
                <div className="admin-stat-top">
                  <div>
                    <h3 className="stat-title">SYSTEM ALERTS</h3>
                    <h2 className="stat-value text-red">{stats.systemAlerts}</h2>
                  </div>
                  <div className="stat-icon" style={{ color: '#FF4D4F', background: '#FFF1F0' }}>⚠️</div>
                </div>
                <div className="stat-trend text-red" style={{ fontWeight: '700' }}>Action required</div>
              </div>
            </div>

            {/* Main Content Grid */}
            <div className="admin-content-grid">
              
              <div className="admin-panel-card">
                <div className="admin-panel-header">
                  <div>
                    <h3>Student Sign-up Trend</h3>
                    <p>Growth analysis for the past 6 months</p>
                  </div>
                  <div className="chart-legend">
                    <span className="legend-dot"></span> New Enrollments
                  </div>
                </div>
                <div className="admin-chart-container" style={{ width: '100%', height: 250, minHeight: 250 }}>
                  <ResponsiveContainer width="100%" height="100%" minHeight={250}>
                    <AreaChart data={signupTrend} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorSignups" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#E64A19" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#E64A19" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} />
                      <Tooltip contentStyle={{borderRadius: '10px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)'}} />
                      <Area type="monotone" dataKey="signups" stroke="#E64A19" strokeWidth={3} fillOpacity={1} fill="url(#colorSignups)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="admin-panel-card">
                <div className="admin-panel-header">
                  <h3 style={{ fontSize: '16px' }}>Recent System Logs</h3>
                  <button className="admin-link-btn" onClick={() => setIsLogsModalOpen(true)}>View All</button>
                </div>
                <div className="admin-logs-list">
                  {systemLogs.length === 0 ? (
                    <p style={{ color: '#888', fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>
                      No recent system logs recorded yet.
                    </p>
                  ) : (
                    systemLogs.slice(0, 5).map(log => (
                      <div className="admin-log-item" key={log.id}>
                        <div className="log-icon" style={{ backgroundColor: log.bg, color: log.color }}>
                          {log.icon}
                        </div>
                        <div className="log-info">
                          <h4>{log.title}</h4>
                          <p>{log.desc} • {log.time}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* --- GENERATE REPORT MODAL --- */}
      {isModalOpen && (
        <div className="report-modal-overlay">
          <div className="report-modal">
            
            <div className="report-modal-header">
              <div>
                <h2>Generate System Report</h2>
                <p>Select the parameters for your academic and system performance report.</p>
              </div>
              <button className="modal-close-btn" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>

            <div className="report-modal-body">
              
              {/* Report Type */}
              <div className="modal-section">
                <label className="section-label">REPORT TYPE</label>
                <div className="report-type-grid">
                  <div className={`report-type-card ${reportType === 'student' ? 'active' : ''}`} onClick={() => setReportType('student')}>
                    <span className="rtc-icon">👤</span>
                    <div className="rtc-info">
                      <h4>Student Performance</h4>
                      <p>Academic metrics & trends</p>
                    </div>
                  </div>
                  <div className={`report-type-card ${reportType === 'resource' ? 'active' : ''}`} onClick={() => setReportType('resource')}>
                    <span className="rtc-icon">🗂️</span>
                    <div className="rtc-info">
                      <h4>Resource Usage</h4>
                      <p>Campus asset allocation</p>
                    </div>
                  </div>
                  <div className={`report-type-card ${reportType === 'system' ? 'active' : ''}`} onClick={() => setReportType('system')}>
                    <span className="rtc-icon">🖥️</span>
                    <div className="rtc-info">
                      <h4>System Health</h4>
                      <p>Server uptime & latency</p>
                    </div>
                  </div>
                  <div className={`report-type-card ${reportType === 'task' ? 'active' : ''}`} onClick={() => setReportType('task')}>
                    <span className="rtc-icon">✅</span>
                    <div className="rtc-info">
                      <h4>Task Completion</h4>
                      <p>Workflow & task status</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Date Range & Custom Calendar Inputs */}
              <div className="modal-section">
                <label className="section-label">DATE RANGE</label>
                <div className="date-pills">
                  <button className={`date-pill ${dateRange === 'last7' ? 'active' : ''}`} onClick={() => setDateRange('last7')}>Last 7 Days</button>
                  <button className={`date-pill ${dateRange === 'last30' ? 'active' : ''}`} onClick={() => setDateRange('last30')}>Last 30 Days</button>
                  <button className={`date-pill ${dateRange === 'custom' ? 'active' : ''}`} onClick={() => setDateRange('custom')}>Custom Range</button>
                </div>
                
                <div className="date-inputs">
                  <div className="date-input-group" onClick={() => setCalendarOpenFor('start')}>
                    <label>Start Date</label>
                    <div className="custom-date-display">{startDate}</div>
                  </div>
                  <div className="date-input-group" onClick={() => setCalendarOpenFor('end')}>
                    <label>End Date</label>
                    <div className="custom-date-display">{endDate}</div>
                  </div>
                </div>
              </div>

              {/* Export Format */}
              <div className="modal-section">
                <label className="section-label">EXPORT FORMAT</label>
                <div className="export-options">
                  <label className="radio-label">
                    <input type="radio" name="format" checked={exportFormat === 'pdf'} onChange={() => setExportFormat('pdf')} />
                    <span className="radio-text">📄 PDF</span>
                  </label>
                  <label className="radio-label">
                    <input type="radio" name="format" checked={exportFormat === 'csv'} onChange={() => setExportFormat('csv')} />
                    <span className="radio-text">📑 CSV</span>
                  </label>
                  <label className="radio-label">
                    <input type="radio" name="format" checked={exportFormat === 'excel'} onChange={() => setExportFormat('excel')} />
                    <span className="radio-text">📊 Excel</span>
                  </label>
                </div>
              </div>

              {/* Advanced Options */}
              <div className="modal-section">
                <label className="section-label">ADVANCED OPTIONS</label>
                
                <div className="advanced-option-item">
                  <div className="ao-text">
                    <h4>Include Detailed Logs</h4>
                    <p>Add granular event-level data to the report.</p>
                  </div>
                  <label className="toggle-switch">
                    <input type="checkbox" checked={includeLogs} onChange={(e) => setIncludeLogs(e.target.checked)} />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="advanced-option-item">
                  <div className="ao-text">
                    <h4>Anonymize Student Data</h4>
                    <p>Replace real names with unique IDs for privacy.</p>
                  </div>
                  <label className="toggle-switch">
                    <input type="checkbox" checked={anonymizeData} onChange={(e) => setAnonymizeData(e.target.checked)} />
                    <span className="slider orange"></span>
                  </label>
                </div>
              </div>

            </div>

            <div className="report-modal-footer">
              <button className="modal-btn-cancel" onClick={() => setIsModalOpen(false)}>Cancel</button>
              <button className="modal-btn-submit" onClick={handleDownloadReport}>📥 Generate &amp; Download</button>
            </div>

          </div>
        </div>
      )}

      {/* --- SYSTEM LOGS MODAL --- */}
      {isLogsModalOpen && (
        <div className="report-modal-overlay">
          <div className="report-modal" style={{ maxWidth: '600px' }}>
            <div className="report-modal-header">
              <div>
                <h2>All System Logs</h2>
                <p>Complete history of system events and alerts.</p>
              </div>
              <button className="modal-close-btn" onClick={() => setIsLogsModalOpen(false)}>✕</button>
            </div>
            <div className="report-modal-body" style={{ padding: '20px', maxHeight: '60vh', overflowY: 'auto' }}>
              <div className="admin-logs-list full-list">
                {systemLogs.map(log => (
                  <div className="admin-log-item" key={log.id} style={{ padding: '12px', borderBottom: '1px solid #F0F0F0' }}>
                    <div className="log-icon" style={{ backgroundColor: log.bg, color: log.color }}>
                      {log.icon}
                    </div>
                    <div className="log-info" style={{ flex: 1 }}>
                      <h4>{log.title}</h4>
                      <p>{log.desc}</p>
                    </div>
                    <div style={{ fontSize: '12px', color: '#999', whiteSpace: 'nowrap' }}>
                      {log.time}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="report-modal-footer">
              <button className="modal-btn-cancel" onClick={() => setIsLogsModalOpen(false)}>Close</button>
              <button className="modal-btn-submit" onClick={handleDownloadLogs}>⬇️ Download Logs</button>
            </div>
          </div>
        </div>
      )}

      {/* --- CUSTOM CALENDAR POPUP --- */}
      {calendarOpenFor && (
        <div className="custom-cal-overlay" onClick={() => setCalendarOpenFor(null)}>
          <div className="custom-cal-container" onClick={e => e.stopPropagation()}>
            
            <div className="custom-cal-header">
              <button className="custom-cal-close" onClick={() => setCalendarOpenFor(null)}>✕</button>
              <span className="custom-cal-subtitle">SELECT A DATE</span>
              <div className="custom-cal-title-row">
                <h2>{calTitle}</h2>
                <div className="custom-cal-arrows">
                  <span style={{ cursor: 'pointer' }} onClick={() => {
                    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
                    else setCalMonth(m => m - 1);
                  }}>&lt;</span>
                  <span style={{ cursor: 'pointer' }} onClick={() => {
                    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
                    else setCalMonth(m => m + 1);
                  }}>&gt;</span>
                </div>
              </div>
            </div>
            
            <div className="custom-cal-body">
              <div className="cal-weekdays">
                <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
              </div>
              <div className="cal-days-grid">
                {renderCalendarDays()}
              </div>
            </div>

            <div className="custom-cal-footer">
              <button className="cal-btn-cancel" onClick={() => setCalendarOpenFor(null)}>Cancel</button>
              <button className="cal-btn-select" onClick={handleDateSelect}>Select Date</button>
            </div>
            
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminDashboardPage;