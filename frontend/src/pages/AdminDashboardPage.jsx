import React, { useState, useEffect, useMemo } from 'react';
import { Users, CheckSquare, FileText, AlertTriangle, AlertCircle, CheckCircle2, Info, User, Plus, FileDown, CalendarDays, Server, HardDrive, UserPlus, Upload, ChevronDown, X, Download, BarChart3, Activity, ClipboardList } from 'lucide-react';
import './AdminDashboardPage.css';
import api from '../services/api';

// Admin Components Import
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useMaintenance } from '../context/MaintenanceContext';

const LogIcon = ({ type, size = 16 }) => {
  const icons = {
    warning: AlertTriangle,
    error: AlertCircle,
    success: CheckCircle2,
    info: Info
  };
  const Icon = icons[(type || '').toLowerCase()] || User;
  return <Icon size={size} aria-hidden="true" />;
};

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

  // Overview range filter ("Last 30 Days" control in the page header).
  const [rangeDays, setRangeDays] = useState(30);
  const [isRangeMenuOpen, setIsRangeMenuOpen] = useState(false);

  const rangeOptions = [
    { label: 'Today', days: 1 },
    { label: 'Last 7 Days', days: 7 },
    { label: 'Last 30 Days', days: 30 },
    { label: 'Last 90 Days', days: 90 },
    { label: 'All Time', days: null }
  ];

  useEffect(() => {
    const mapLogEntry = (item, idx) => {
      const logType = (item.type || '').toLowerCase();
      const iconMap = {
        warning: { color: '#FAAD14', bg: '#FFFBE6' },
        error: { color: '#FF4D4F', bg: '#FFF1F0' },
        success: { color: '#52C41A', bg: '#F6FFED' },
        info: { color: '#1890FF', bg: '#E6F7FF' }
      };
      const style = iconMap[logType] || { color: '#52C41A', bg: '#F6FFED' };
      const parsedDate = item.time ? new Date(item.time) : null;
      const formattedTime = parsedDate && !isNaN(parsedDate.getTime())
        ? parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        : (item.time || 'Recently');

      return {
        id: item.id || idx + 1,
        type: item.type || 'info',
        title: item.title || item.action || 'System Activity',
        desc: item.desc || item.user || 'CampusMatrix',
        time: formattedTime,
        timestamp: parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate.getTime() : null,
        color: style.color,
        bg: style.bg
      };
    };

    const fetchAdminData = async () => {
      try {
        // Send the selected window so the stat cards, chart and logs all come
        // from the same period instead of always showing all-time totals.
        const response = await api.get('/admin/dashboard', {
          params: { days: rangeDays ?? 'all' }
        });
        if (response.data) {
          setStats({
            totalStudents: response.data.totalStudents ?? 0,
            activeUsers: response.data.activeUsers ?? 0,
            activeTasks: response.data.activeTasks ?? 0,
            resourceUploads: response.data.resourceUploads ?? 0,
            systemAlerts: response.data.systemAlerts ?? 0,
            storageUsed: response.data.storageUsed || '0 MB'
          });
          setSignupTrend(Array.isArray(response.data.signupTrend) ? response.data.signupTrend : []);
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
  }, [rangeDays]);

  // Filter the activity feed by the selected window so the header control has
  // a real, visible effect on the dashboard.
  const filteredLogs = useMemo(() => {
    if (!rangeDays) return systemLogs;
    const cutoff = Date.now() - rangeDays * 24 * 60 * 60 * 1000;
    return systemLogs.filter((log) => log.timestamp == null || log.timestamp >= cutoff);
  }, [systemLogs, rangeDays]);

  const rangeLabel = rangeOptions.find((o) => o.days === rangeDays)?.label || 'Last 30 Days';
  const studentsCardTitle = rangeDays ? 'NEW STUDENTS' : 'TOTAL STUDENTS';
  const trendSubtitle = !rangeDays
    ? 'Growth analysis for the past 6 months'
    : rangeDays <= 1
      ? 'Growth analysis for the last 24 hours'
      : `Growth analysis for the last ${rangeDays} days`;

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
    filteredLogs.forEach(l => {
      rows.push(`"${l.type}","${String(l.title).replace(/"/g, '""')}","${String(l.desc).replace(/"/g, '""')}","${l.time}"`);
    });
    downloadFile(rows.join('\n'), 'CampusMatrix_System_Logs.csv');
  };

  const parseReportDate = (value) => {
    if (!value) return null;
    const [mm, dd, yyyy] = String(value).split('/').map(Number);
    if (!mm || !dd || !yyyy) return null;
    const d = new Date(yyyy, mm - 1, dd);
    return isNaN(d.getTime()) ? null : d;
  };

  const getReportRange = () => {
    if (dateRange === 'custom') {
      const start = parseReportDate(startDate);
      const end = parseReportDate(endDate);
      return {
        start: start ? new Date(start.getFullYear(), start.getMonth(), start.getDate()) : null,
        end: end ? new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999) : null
      };
    }
    const days = dateRange === 'last7' ? 7 : 30;
    const start = new Date();
    start.setDate(start.getDate() - days);
    start.setHours(0, 0, 0, 0);
    return { start, end: new Date() };
  };

  const csvField = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const escapeHtml = (value) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handleDownloadReport = async () => {
    const isPrint = exportFormat === 'pdf';
    let printWindow = null;
    try {
      const { start, end } = getReportRange();

      // Never silently fall back to "all time" when a custom range is incomplete
      // or inverted — the exported report would contradict the selected dates.
      if (dateRange === 'custom') {
        if (!start || !end) {
          alert('Please choose both a start date and an end date for the custom range.');
          return;
        }
        if (start > end) {
          alert('The start date must be on or before the end date.');
          return;
        }
      }

      // Open the print window synchronously so the browser treats it as a user gesture.
      printWindow = isPrint ? window.open('', '_blank') : null;

      const inRange = (dateStr) => {
        if (!start && !end) return true;
        if (!dateStr) return false;
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return false;
        if (start && d < start) return false;
        if (end && d > end) return false;
        return true;
      };

      const sections = [];

      if (reportType === 'student') {
        const res = await api.get('/admin/students');
        const students = (Array.isArray(res.data) ? res.data : []).filter((s) => inRange(s.joinDate));
        sections.push({
          heading: 'Student Performance',
          headers: ['Student ID', 'Name', 'Email', 'Join Date', 'Status'],
          rows: students.map((s, idx) => [
            s.studentId || '',
            anonymizeData ? `Student-${idx + 1}` : s.name,
            anonymizeData ? `hidden-${idx + 1}@campusmatrix.edu` : s.email,
            s.joinDate || '',
            s.status || ''
          ])
        });
      } else if (reportType === 'resource') {
        const res = await api.get('/admin/resources');
        const resources = (Array.isArray(res.data) ? res.data : []).filter((r) => inRange(r.date));
        sections.push({
          heading: 'Resource Usage',
          headers: ['Title', 'Type', 'Uploader', 'Date', 'Size', 'Status'],
          rows: resources.map((r, idx) => [
            r.title || '',
            r.type || '',
            anonymizeData ? `User-${idx + 1}` : r.uploader || '',
            r.date || '',
            r.size || '',
            r.status || ''
          ])
        });
      } else if (reportType === 'task') {
        const res = await api.get('/admin/dashboard');
        const d = res.data || {};
        sections.push({
          heading: 'Task Completion',
          headers: ['Metric', 'Value'],
          rows: [
            ['Active Tasks', d.activeTasks ?? 0],
            ['Total Students', d.totalStudents ?? 0],
            ['Active Users', d.activeUsers ?? 0]
          ]
        });
      } else {
        sections.push({
          heading: 'System Health',
          headers: ['Metric', 'Value'],
          rows: [
            ['Total Students', stats.totalStudents],
            ['Active Users', stats.activeUsers],
            ['Resource Uploads', stats.resourceUploads],
            ['System Alerts', stats.systemAlerts],
            ['Storage Used', stats.storageUsed]
          ]
        });
      }

      // Apply the report's date range to logs as well, instead of reusing the
      // dashboard "Last N Days" filter which is a different control.
      const reportLogs = systemLogs.filter((log) => {
        if (!start && !end) return true;
        if (log.timestamp == null) return false;
        if (start && log.timestamp < start.getTime()) return false;
        if (end && log.timestamp > end.getTime()) return false;
        return true;
      });

      if (includeLogs && reportLogs.length > 0) {
        sections.push({
          heading: 'System Logs',
          headers: ['Type', 'Title', 'Description', 'Time'],
          rows: reportLogs.map((l) => [l.type, l.title, l.desc, l.time])
        });
      }

      if (isPrint) {
        const tableHtml = sections
          .map(
            (section) => `
              <h2>${escapeHtml(section.heading)}</h2>
              <table>
                <thead><tr>${section.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
                <tbody>
                  ${section.rows
                    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
                    .join('')}
                </tbody>
              </table>`
          )
          .join('');

        const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>CampusMatrix ${escapeHtml(reportType)} report</title>
          <style>
            body { font-family: Arial, Helvetica, sans-serif; color: #222; padding: 24px; }
            h1 { font-size: 20px; margin: 0 0 4px; }
            .meta { color: #666; font-size: 12px; margin-bottom: 20px; }
            h2 { font-size: 15px; margin: 24px 0 8px; }
            table { border-collapse: collapse; width: 100%; margin-bottom: 16px; }
            th, td { border: 1px solid #ccc; padding: 6px 8px; font-size: 12px; text-align: left; }
            th { background: #f2f2f2; }
          </style></head><body>
          <h1>CampusMatrix ${escapeHtml(reportType)} report</h1>
          <div class="meta">Generated ${new Date().toLocaleString()}</div>
          ${tableHtml}
          </body></html>`;

        if (printWindow) {
          printWindow.document.open();
          printWindow.document.write(html);
          printWindow.document.close();
          printWindow.focus();
          setTimeout(() => printWindow.print(), 250);
        } else {
          downloadFile(html, `CampusMatrix_${reportType}_report.html`, 'text/html;charset=utf-8;');
        }
        setIsModalOpen(false);
        return;
      }

      const ext = exportFormat === 'excel' ? 'xls' : 'csv';
      const lines = [];
      sections.forEach((section, index) => {
        if (index > 0) lines.push('');
        lines.push(section.heading.toUpperCase());
        lines.push(section.headers.map(csvField).join(','));
        section.rows.forEach((row) => lines.push(row.map(csvField).join(',')));
      });

      const mime = ext === 'xls' ? 'application/vnd.ms-excel;charset=utf-8;' : 'text/csv;charset=utf-8;';
      downloadFile(lines.join('\n'), `CampusMatrix_${reportType}_report.${ext}`, mime);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Report generation error:', err);
      if (printWindow) printWindow.close();
      alert('Failed to generate report.');
    }
  };

  return (
    <div className="dashboard-layout">
      {/* Admin Sidebar */}
      <AdminSidebar /> <div className="main-content">
        {/* Admin Header */}
        <AdminHeader /> <div className="page-content"> <div className="admin-container scrollable">
            
            {/* 3. Maintenance Alert Banner (Only visible if ON) */}
            {isMaintenanceMode && (
              <div className="admin-maintenance-banner" style={{ 
                backgroundColor: '#FFFBE6', border: '1px solid #FFE58F', padding: '16px 20px', 
                borderRadius: '8px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' 
              }}> <span style={{ display: 'inline-flex', color: '#D46B08' }}><AlertTriangle size={24} aria-hidden="true" /></span> <div> <h4 style={{ margin: '0 0 4px 0', color: '#D46B08', fontSize: '14px', fontWeight: '700' }}>
                    Maintenance Mode is Active
                  </h4> <p style={{ margin: 0, color: '#8C8C8C', fontSize: '13px' }}>
                    Students are currently locked out of the system. Remember to disable this in System Settings when updates are complete.
                  </p> </div> </div>
            )}

            {/* Page Header */}
            <div className="admin-page-header"> <div> <h1>Overview Dashboard</h1> <p>Welcome back, here's what's happening today.</p> </div> <div className="admin-header-actions"> <div className="admin-range-filter"> <button
                    type="button"
                    className="admin-btn-outline"
                    aria-haspopup="true"
                    aria-expanded={isRangeMenuOpen}
                    onClick={() => setIsRangeMenuOpen((open) => !open)}
                  >
                    <CalendarDays size={16} aria-hidden="true" /> {rangeLabel} <span className="admin-range-caret"><ChevronDown size={14} aria-hidden="true" /></span> </button>
                  {isRangeMenuOpen && (
                    <div className="admin-range-menu" role="menu">
                      {rangeOptions.map((option) => (
                        <button
                          key={option.label}
                          type="button"
                          role="menuitem"
                          className={option.days === rangeDays ? 'active' : ''}
                          onClick={() => {
                            setRangeDays(option.days);
                            setIsRangeMenuOpen(false);
                          }}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div> <button className="admin-btn-primary" onClick={() => setIsModalOpen(true)}>
                  <Plus size={16} aria-hidden="true" /> Generate Report
                </button> </div> </div>

            {/* Statistics Cards */}
            <div className="admin-stats-grid"> <div className="admin-stat-card"> <div className="admin-stat-top"> <div> <h3 className="stat-title">{studentsCardTitle}</h3> <h2 className="stat-value">{stats.totalStudents}</h2> </div> <div className="stat-icon" style={{ color: '#E64A19', background: '#FFF0EB' }}><Users size={22} /></div> </div> <div className="stat-trend positive"><strong>{stats.activeUsers}</strong> <span className="trend-text">active accounts</span></div> </div> <div className="admin-stat-card"> <div className="admin-stat-top"> <div> <h3 className="stat-title">ACTIVE TASKS</h3> <h2 className="stat-value">{stats.activeTasks}</h2> </div> <div className="stat-icon" style={{ color: '#1890FF', background: '#E6F7FF' }}><ClipboardList size={22} /></div> </div> <div className="stat-trend positive"><span className="trend-text">Pending &amp; in-progress</span></div> </div> <div className="admin-stat-card"> <div className="admin-stat-top"> <div> <h3 className="stat-title">RESOURCE UPLOADS</h3> <h2 className="stat-value">{stats.resourceUploads}</h2> </div> <div className="stat-icon" style={{ color: '#722ED1', background: '#F9F0FF' }}><FileText size={22} /></div> </div> <div className="stat-trend"><span className="trend-text">Storage: {stats.storageUsed}</span></div> </div> <div className="admin-stat-card border-red"> <div className="admin-stat-top"> <div> <h3 className="stat-title">SYSTEM ALERTS</h3> <h2 className="stat-value text-red">{stats.systemAlerts}</h2> </div> <div className="stat-icon" style={{ color: '#FF4D4F', background: '#FFF1F0' }}><AlertTriangle size={22} /></div> </div> <div className="stat-trend text-red" style={{ fontWeight: '700' }}>Action required</div> </div> </div>

            {/* Main Content Grid */}
            <div className="admin-content-grid"> <div className="admin-panel-card"> <div className="admin-panel-header"> <div> <h3>Student Sign-up Trend</h3> <p>{trendSubtitle}</p> </div> <div className="chart-legend"> <span className="legend-dot"></span> New Enrollments
                  </div> </div> <div className="admin-chart-container" style={{ width: '100%', height: 250, minHeight: 250 }}> <ResponsiveContainer width="100%" height="100%" minHeight={250}> <AreaChart data={signupTrend} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}> <defs> <linearGradient id="colorSignups" x1="0" y1="0" x2="0" y2="1"> <stop offset="5%" stopColor="#E64A19" stopOpacity={0.3}/> <stop offset="95%" stopColor="#E64A19" stopOpacity={0}/> </linearGradient> </defs> <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" /> <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} dy={10} /> <YAxis axisLine={false} tickLine={false} tick={{fill: '#888', fontSize: 12}} /> <Tooltip contentStyle={{borderRadius: '10px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)'}} /> <Area type="monotone" dataKey="signups" stroke="#E64A19" strokeWidth={3} fillOpacity={1} fill="url(#colorSignups)" /> </AreaChart> </ResponsiveContainer> </div> </div> <div className="admin-panel-card"> <div className="admin-panel-header"> <h3 style={{ fontSize: '16px' }}>Recent System Logs</h3> <button className="admin-link-btn" onClick={() => setIsLogsModalOpen(true)}>View All</button> </div> <div className="admin-logs-list">
                  {filteredLogs.length === 0 ? (
                    <p style={{ color: '#888', fontSize: '13px', textAlign: 'center', padding: '24px 0' }}>
                      No system logs recorded in this period.
                    </p>
                  ) : (
                    filteredLogs.slice(0, 5).map(log => (
                      <div className="admin-log-item" key={log.id}> <div className="log-icon" style={{ backgroundColor: log.bg, color: log.color }}>
                          <LogIcon type={log.type} size={16} />
                        </div> <div className="log-info"> <h4>{log.title}</h4> <p>{log.desc} • {log.time}</p> </div> </div>
                    ))
                  )}
                </div> </div> </div> </div> </div> </div>

      {/* --- GENERATE REPORT MODAL --- */}
      {isModalOpen && (
        <div className="report-modal-overlay"> <div className="report-modal"> <div className="report-modal-header"> <div> <h2>Generate System Report</h2> <p>Select the parameters for your academic and system performance report.</p> </div> <button className="modal-close-btn" onClick={() => setIsModalOpen(false)} aria-label="Close"><X size={20} /></button> </div> <div className="report-modal-body">
              
              {/* Report Type */}
              <div className="modal-section"> <label className="section-label">REPORT TYPE</label> <div className="report-type-grid"> <div className={`report-type-card ${reportType === 'student' ? 'active' : ''}`} onClick={() => setReportType('student')}> <span className="rtc-icon"><Users size={20} /></span>
                    <div className="rtc-info">
                      <h4>Student Performance</h4> <p>Academic metrics & trends</p> </div> </div> <div className={`report-type-card ${reportType === 'resource' ? 'active' : ''}`} onClick={() => setReportType('resource')}> <span className="rtc-icon"><BarChart3 size={20} /></span>
                    <div className="rtc-info">
                      <h4>Resource Usage</h4> <p>Campus asset allocation</p> </div> </div> <div className={`report-type-card ${reportType === 'system' ? 'active' : ''}`} onClick={() => setReportType('system')}> <span className="rtc-icon"><Activity size={20} /></span>
                    <div className="rtc-info">
                      <h4>System Health</h4> <p>Server uptime & latency</p> </div> </div> <div className={`report-type-card ${reportType === 'task' ? 'active' : ''}`} onClick={() => setReportType('task')}> <span className="rtc-icon"><ClipboardList size={20} /></span>
                    <div className="rtc-info">
                      <h4>Task Completion</h4> <p>Workflow & task status</p> </div> </div> </div> </div>

              {/* Date Range & Custom Calendar Inputs */}
              <div className="modal-section"> <label className="section-label">DATE RANGE</label> <div className="date-pills"> <button className={`date-pill ${dateRange === 'last7' ? 'active' : ''}`} onClick={() => setDateRange('last7')}>Last 7 Days</button> <button className={`date-pill ${dateRange === 'last30' ? 'active' : ''}`} onClick={() => setDateRange('last30')}>Last 30 Days</button> <button className={`date-pill ${dateRange === 'custom' ? 'active' : ''}`} onClick={() => setDateRange('custom')}>Custom Range</button> </div> <div className="date-inputs"> <div className="date-input-group" onClick={() => setCalendarOpenFor('start')}> <label>Start Date</label> <div className="custom-date-display">{startDate}</div> </div> <div className="date-input-group" onClick={() => setCalendarOpenFor('end')}> <label>End Date</label> <div className="custom-date-display">{endDate}</div> </div> </div> </div>

              {/* Export Format */}
              <div className="modal-section"> <label className="section-label">EXPORT FORMAT</label> <div className="export-options"> <label className="radio-label"> <input type="radio" name="format" checked={exportFormat === 'pdf'} onChange={() => setExportFormat('pdf')} /> <span className="radio-text"><FileText size={15} /> Print / PDF</span> </label> <label className="radio-label"> <input type="radio" name="format" checked={exportFormat === 'csv'} onChange={() => setExportFormat('csv')} /> <span className="radio-text"><FileDown size={15} /> CSV</span> </label> <label className="radio-label"> <input type="radio" name="format" checked={exportFormat === 'excel'} onChange={() => setExportFormat('excel')} /> <span className="radio-text"><BarChart3 size={15} /> Excel</span> </label> </div> </div>

              {/* Advanced Options */}
              <div className="modal-section"> <label className="section-label">ADVANCED OPTIONS</label> <div className="advanced-option-item"> <div className="ao-text"> <h4>Include Detailed Logs</h4> <p>Add granular event-level data to the report.</p> </div> <label className="toggle-switch"> <input type="checkbox" checked={includeLogs} onChange={(e) => setIncludeLogs(e.target.checked)} /> <span className="slider"></span> </label> </div> <div className="advanced-option-item"> <div className="ao-text"> <h4>Anonymize Student Data</h4> <p>Replace real names with unique IDs for privacy.</p> </div> <label className="toggle-switch"> <input type="checkbox" checked={anonymizeData} onChange={(e) => setAnonymizeData(e.target.checked)} /> <span className="slider orange"></span> </label> </div> </div> </div> <div className="report-modal-footer"> <button className="modal-btn-cancel" onClick={() => setIsModalOpen(false)}>Cancel</button> <button className="modal-btn-submit" onClick={handleDownloadReport}><Download size={16} /> Generate &amp; Download</button> </div> </div> </div>
      )}

      {/* --- SYSTEM LOGS MODAL --- */}
      {isLogsModalOpen && (
        <div className="report-modal-overlay"> <div className="report-modal" style={{ maxWidth: '600px' }}> <div className="report-modal-header"> <div> <h2>All System Logs</h2> <p>Complete history of system events and alerts.</p> </div> <button className="modal-close-btn" onClick={() => setIsLogsModalOpen(false)} aria-label="Close"><X size={20} /></button> </div> <div className="report-modal-body" style={{ padding: '20px', maxHeight: '60vh', overflowY: 'auto' }}> <div className="admin-logs-list full-list">
                {filteredLogs.map(log => (
                  <div className="admin-log-item admin-modal-log-item" key={log.id}> <div className="log-icon" style={{ backgroundColor: log.bg, color: log.color }}>
                      <LogIcon type={log.type} size={16} />
                    </div> <div className="log-info" style={{ flex: 1 }}> <h4>{log.title}</h4> <p>{log.desc}</p> </div> <div className="admin-log-time">
                      {log.time}
                    </div> </div>
                ))}
              </div> </div> <div className="report-modal-footer"> <button className="modal-btn-cancel" onClick={() => setIsLogsModalOpen(false)}>Close</button> <button className="modal-btn-submit" onClick={handleDownloadLogs}><Download size={16} /> Download Logs</button> </div> </div> </div>
      )}

      {/* --- CUSTOM CALENDAR POPUP --- */}
      {calendarOpenFor && (
        <div className="custom-cal-overlay" onClick={() => setCalendarOpenFor(null)}> <div className="custom-cal-container" onClick={e => e.stopPropagation()}> <div className="custom-cal-header"> <button className="custom-cal-close" onClick={() => setCalendarOpenFor(null)} aria-label="Close"><X size={18} /></button> <span className="custom-cal-subtitle">SELECT A DATE</span> <div className="custom-cal-title-row"> <h2>{calTitle}</h2> <div className="custom-cal-arrows"> <span style={{ cursor: 'pointer' }} onClick={() => {
                    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
                    else setCalMonth(m => m - 1);
                  }}><ChevronDown size={16} style={{transform:"rotate(90deg)"}} /></span> <span style={{ cursor: 'pointer' }} onClick={() => {
                    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
                    else setCalMonth(m => m + 1);
                  }}><ChevronDown size={16} style={{transform:"rotate(-90deg)"}} /></span> </div> </div> </div> <div className="custom-cal-body"> <div className="cal-weekdays"> <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span> </div> <div className="cal-days-grid">
                {renderCalendarDays()}
              </div> </div> <div className="custom-cal-footer"> <button className="cal-btn-cancel" onClick={() => setCalendarOpenFor(null)}>Cancel</button> <button className="cal-btn-select" onClick={handleDateSelect}>Select Date</button> </div> </div> </div>
      )}

    </div>
  );
};

export default AdminDashboardPage;