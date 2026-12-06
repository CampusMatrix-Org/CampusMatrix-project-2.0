import React, { useState, useMemo, useEffect } from 'react';
import { Search, Filter, Download, Pencil, UserX, X, ChevronDown } from 'lucide-react';
import './StudentManagementPage.css';
import api from '../services/api';

// Admin Components Import
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';

const StudentManagementPage = () => {
  // Application States
  const [studentsList, setStudentsList] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modal States
  const [modalType, setModalType] = useState(null); // 'add', 'edit', 'delete', 'filter', null
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [formData, setFormData] = useState({ name: '', email: '', degree: '', status: 'Active' });
  const [savingStudent, setSavingStudent] = useState(false);
  const [createdCredential, setCreatedCredential] = useState(null);
  const [deletingStudent, setDeletingStudent] = useState(false);

  // Filter States
  const [filterStatus, setFilterStatus] = useState('all');
  const [tempFilterStatus, setTempFilterStatus] = useState('all'); 

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // Calendar States
  const [calendarOpenFor, setCalendarOpenFor] = useState(null);
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [startDate, setStartDate] = useState('mm/dd/yyyy');
  const [endDate, setEndDate] = useState('mm/dd/yyyy');
  const [tempSelectedDay, setTempSelectedDay] = useState(() => new Date().getDate());

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const response = await api.get('/admin/students');
        setStudentsList(response.data || []);
      } catch (error) {
        console.warn('Failed to fetch students:', error);
        setStudentsList([]);
      }
    };
    fetchStudents();
  }, []);


  // Handle Search and Filtering
  const filteredStudents = useMemo(() => {
    const startDt = startDate !== 'mm/dd/yyyy' ? new Date(startDate) : null;
    const endDt = endDate !== 'mm/dd/yyyy' ? new Date(endDate) : null;

    return studentsList.filter(student => {
      // Search Logic (by Name, ID, or Email)
      const matchesSearch = 
        (student.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (student.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (student.studentId || '').toLowerCase().includes(searchQuery.toLowerCase());
      
      // Filter Logic (Status)
      const matchesStatus = filterStatus === 'all' || (student.status || '').toLowerCase() === filterStatus.toLowerCase();

      // Filter Logic (Join Date Range)
      let matchesDate = true;
      if ((startDt || endDt) && student.joinDate) {
        const joinDt = new Date(student.joinDate);
        if (!isNaN(joinDt.getTime())) {
          if (startDt && !isNaN(startDt.getTime()) && joinDt < startDt) matchesDate = false;
          if (endDt && !isNaN(endDt.getTime()) && joinDt > endDt) matchesDate = false;
        }
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [studentsList, searchQuery, filterStatus, startDate, endDate]);

  // Pagination Calculations
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentStudents = filteredStudents.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredStudents.length / itemsPerPage);

  const handleNextPage = () => { if (currentPage < totalPages) setCurrentPage(currentPage + 1); };
  const handlePrevPage = () => { if (currentPage > 1) setCurrentPage(currentPage - 1); };
  const handlePageClick = (pageNumber) => setCurrentPage(pageNumber);

  // Reset to page 1 when filters or search change
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  // Modal Handlers
  const openModal = (type, student = null) => {
    setSelectedStudent(student);
    setModalType(type);
    
    if (type === 'edit' && student) {
      setFormData({
        name: student.name || '',
        email: student.email || '',
        degree: student.degree || '',
        status: student.status || 'Active'
      });
    } else {
      setFormData({ name: '', email: '', degree: '', status: 'Active' });
    }

    if (type === 'filter') {
      setTempFilterStatus(filterStatus);
    }
  };

  const closeModal = () => {
    setModalType(null);
    setSelectedStudent(null);
    setFormData({ name: '', email: '', degree: '', status: 'Active' });
  };

  // Add / Edit Student Logic
  const handleSaveStudent = async () => {
    if (!formData.name.trim() || !formData.email.trim()) {
      alert('Please fill in all fields');
      return;
    }
    if (savingStudent) return;

    // Generate Initials
    const initials = formData.name.split(' ').filter(Boolean).map(n => n[0]).join('').substring(0, 2).toUpperCase();

    setSavingStudent(true);
    try {
      if (modalType === 'add') {
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          degree: formData.degree,
          status: formData.status || 'Active'
        };

        const response = await api.post('/admin/students', payload);
        const created = response.data?.data;
        if (!created) {
          throw new Error('The server did not return the created student.');
        }
        setStudentsList(prev => [created, ...prev]);
        if (response.data?.temporaryPassword) {
          setCreatedCredential({
            name: created.name,
            email: created.email,
            password: response.data.temporaryPassword
          });
        }
        closeModal();
      } else if (modalType === 'edit') {
        const updatedPayload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          degree: formData.degree,
          status: formData.status
        };
        const studentId = selectedStudent._id || selectedStudent.id;
        const response = await api.put(`/admin/students/${studentId}`, updatedPayload);
        const saved = response.data?.data || { ...selectedStudent, ...updatedPayload, initials: initials || 'ST' };
        setStudentsList(prev => prev.map(s => ((s._id || s.id) === studentId ? saved : s)));
        closeModal();
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Could not save the student. Please try again.');
    } finally {
      setSavingStudent(false);
    }
  };

  // Delete Student Logic
  const handleDeleteConfirm = async () => {
    if (deletingStudent) return;
    const studentId = selectedStudent._id || selectedStudent.id;
    setDeletingStudent(true);
    try {
      await api.delete(`/admin/students/${studentId}`);
      setStudentsList(prev => prev.filter(s => (s._id || s.id) !== studentId));
      closeModal();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not delete the student. Please try again.');
    } finally {
      setDeletingStudent(false);
    }
  };

  // Apply Filters Logic
  const handleApplyFilters = () => {
    setFilterStatus(tempFilterStatus);
    setCurrentPage(1);
    closeModal();
  };

  // Export to CSV Logic
  const handleExport = () => {
    const headers = ['STUDENT ID,STUDENT NAME,EMAIL,JOIN DATE,STATUS'];
    const csvRows = filteredStudents.map(s => 
      `${s.studentId},"${s.name}","${s.email}","${s.joinDate}",${s.status}`
    );
    
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...csvRows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "CampusMatrix_Students.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Calendar Handlers
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const calTitle = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const handleDateSelect = () => {
    const formattedDate = `${String(calMonth + 1).padStart(2, '0')}/${String(Math.min(tempSelectedDay, daysInMonth)).padStart(2, '0')}/${calYear}`;
    if (calendarOpenFor === 'start') setStartDate(formattedDate);
    if (calendarOpenFor === 'end') setEndDate(formattedDate);
    setCalendarOpenFor(null);
  };

  const renderCalendarDays = () => {
    let days = [];
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(
        <span key={i} className={`cal-day ${tempSelectedDay === i ? 'active' : ''}`} onClick={() => setTempSelectedDay(i)}>
          {i}
        </span>
      );
    }
    return days;
  };

  return (
    <div className="dashboard-layout"> <AdminSidebar /> <div className="main-content"> <AdminHeader /> <div className="page-content student-bg"> <div className="admin-container">
            
            {/* Page Header */}
            <div className="student-page-header"> <div> <h1>Student Management</h1> <p>Directory of all registered students in the academy.</p> </div> <button className="btn-orange-solid" onClick={() => openModal('add')} style={{ display: 'flex', alignItems: 'center' }}> <svg style={{ marginRight: '8px' }} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"> <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path> <circle cx="8.5" cy="7" r="4"></circle> <line x1="20" y1="8" x2="20" y2="14"></line> <line x1="23" y1="11" x2="17" y2="11"></line> </svg>
                Add New Student
              </button> </div>

            {/* Main Table Container */}
            <div className="student-table-container">
              
              {/* Search & Actions Row */}
              <div className="table-top-bar"> <div className="search-box"> <span className="search-icon" aria-hidden="true"><Search size={16} /></span> <input 
                    type="text" 
                    placeholder="Search by ID, Name, Email..." 
                    value={searchQuery}
                    onChange={handleSearchChange}
                  /> </div> <div className="table-actions"> <button className={`btn-outline ${filterStatus !== 'all' ? 'active-filter' : ''}`} onClick={() => openModal('filter')}> <Filter size={14} />
                    Filters {filterStatus !== 'all' && `(${filterStatus})`}
                  </button> <button className="btn-outline" onClick={handleExport}> <Download size={14} />
                    Export
                  </button> </div> </div>

              {/* Table */}
              <table className="student-table"> <thead> <tr> <th>STUDENT NAME</th> <th>STUDENT ID</th> <th>JOIN DATE</th> <th>STATUS</th> <th>ACTIONS</th> </tr> </thead> <tbody>
                  {currentStudents.length > 0 ? (
                    currentStudents.map(student => {
                      const status = student.status || 'Active';
                      return (
                        <tr key={student.id}> <td> <div className="student-name-col"> <div className="student-avatar">{student.initials}</div> <div> <div className="s-name">{student.name}</div> <div className="s-email">{student.email}</div> </div> </div> </td> <td className="s-id">{student.studentId}</td> <td className="s-date">{student.joinDate}</td> <td> <span className={`status-badge ${status.toLowerCase()}`}>
                              {status}
                            </span> </td> <td> <div className="action-btns"> <button onClick={() => openModal('edit', student)} title="Edit"> <Pencil size={16} /> </button> <button onClick={() => openModal('delete', student)} title="Delete"> <UserX size={16} /> </button> </div> </td> </tr>
                      );
                    })
                  ) : (
                    <tr> <td colSpan="5" style={{ textAlign: 'center', padding: '40px', color: '#888' }}>
                        No students found matching your criteria.
                      </td> </tr>
                  )}
                </tbody> </table>

              {/* Pagination */}
              {totalPages > 0 && (
                <div className="pagination-bar"> <div className="page-info">
                    Showing <strong>{indexOfFirstItem + 1}</strong> to <strong>{Math.min(indexOfLastItem, filteredStudents.length)}</strong> of <strong>{filteredStudents.length}</strong> total results
                  </div> <div className="page-controls"> <button 
                      className={`page-nav ${currentPage === 1 ? 'disabled' : ''}`} 
                      onClick={handlePrevPage}
                      disabled={currentPage === 1}
                    >&lt;</button>
                    
                    {[...Array(totalPages)].map((_, i) => (
                      <button 
                        key={i+1} 
                        className={`page-num ${currentPage === i+1 ? 'active' : ''}`}
                        onClick={() => handlePageClick(i+1)}
                      >
                        {i+1}
                      </button>
                    ))}

                    <button 
                      className={`page-nav ${currentPage === totalPages ? 'disabled' : ''}`} 
                      onClick={handleNextPage}
                      disabled={currentPage === totalPages}
                    >&gt;</button> </div> </div>
              )}
            </div> </div> </div> </div>

    

      {/* 1. Add / Edit Student Modal */}
      {(modalType === 'add' || modalType === 'edit') && (
        <div className="sm-modal-overlay"> <div className="sm-modal form-modal"> <div className="sm-modal-header"> <h3>{modalType === 'add' ? 'Add New Student' : 'Edit Student Details'}</h3> <button className="close-btn" onClick={closeModal}><X size={16} aria-hidden="true" /></button> </div> <div className="sm-modal-body"> <p className="modal-subtitle">
                {modalType === 'add' ? 'Add details to add a new student.' : "Update details to change student's information."}
              </p> <div className="form-group"> <label>Full Name</label> <input 
                  type="text" 
                  placeholder="e.g. John Doe" 
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                /> </div> <div className="form-group"> <label>Email Address</label> <input 
                  type="email" 
                  placeholder="name@university.edu" 
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                /> </div> <div className="form-group"> <label>Degree Program</label> <input 
                  type="text" 
                  placeholder="e.g. BSc Computer Science" 
                  value={formData.degree}
                  onChange={(e) => setFormData({...formData, degree: e.target.value})}
                /> </div>
              {modalType === 'edit' && (
                <div className="form-group"> <label>Account Status</label> <select
                    value={formData.status}
                    onChange={(e) => setFormData({...formData, status: e.target.value})}
                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #ddd' }}
                  > <option value="Active">Active</option> <option value="Inactive">Inactive</option> </select> </div>
              )}
              
              <button className="btn-orange-full mt-4" onClick={handleSaveStudent} disabled={savingStudent}>
                {savingStudent ? 'Saving...' : (modalType === 'add' ? 'Add Student' : 'Save Changes')}
              </button> </div> </div> </div>
      )}

      {/* 2b. New Student Credentials */}
      {createdCredential && (
        <div className="sm-modal-overlay">
          <div className="sm-modal" style={{ padding: '28px', maxWidth: '440px', textAlign: 'center' }}>
            <h3 style={{ marginTop: 0 }}>Student account created</h3>
            <p style={{ color: '#666', fontSize: '0.9rem' }}>
              Share these temporary sign-in details with the student. The password is shown only once.
            </p>
            <div style={{ textAlign: 'left', background: '#fafafa', border: '1px solid #eee', borderRadius: '10px', padding: '14px', margin: '16px 0', fontSize: '0.9rem' }}>
              <div style={{ marginBottom: 6 }}><strong>Name:</strong> {createdCredential.name}</div>
              <div style={{ marginBottom: 6 }}><strong>Email:</strong> {createdCredential.email}</div>
              <div><strong>Temporary password:</strong> <code style={{ background: '#fff', padding: '2px 6px', borderRadius: '4px', border: '1px solid #ddd' }}>{createdCredential.password}</code></div>
            </div>
            <button className="btn-orange-full" onClick={() => setCreatedCredential(null)}>Done</button>
          </div>
        </div>
      )}

      {/* 2. Delete Confirmation Modal */}
      {modalType === 'delete' && (
        <div className="sm-modal-overlay"> <div className="sm-modal delete-modal"> <h3>Are you sure you want to delete {selectedStudent?.name}?</h3> <div className="delete-actions"> <button className="btn-orange-solid" onClick={handleDeleteConfirm} disabled={deletingStudent}>{deletingStudent ? 'Deleting...' : 'YES'}</button> <button className="btn-outline" onClick={closeModal} disabled={deletingStudent}>NO</button> </div> </div> </div>
      )}

      {/* 3. Filter Students Modal */}
      {modalType === 'filter' && (
        <div className="sm-modal-overlay"> <div className="sm-modal filter-modal"> <div className="sm-modal-header"> <h3>Filter Students</h3> <button className="close-btn" onClick={closeModal}><X size={16} aria-hidden="true" /></button> </div> <div className="sm-modal-body"> <div className="filter-group"> <label>Status</label> <div className="toggle-group"> <button className={tempFilterStatus === 'all' ? 'active' : ''} onClick={() => setTempFilterStatus('all')}>All</button> <button className={tempFilterStatus === 'active' ? 'active' : ''} onClick={() => setTempFilterStatus('active')}>Active</button> <button className={tempFilterStatus === 'inactive' ? 'active' : ''} onClick={() => setTempFilterStatus('inactive')}>Inactive</button> </div> </div> <div className="filter-group"> <label>Join Date Range</label> <div className="date-range-inputs"> <div className="date-display" onClick={() => setCalendarOpenFor('start')}>{startDate}</div> <div className="date-display" onClick={() => setCalendarOpenFor('end')}>{endDate}</div> </div> </div> </div> <div className="filter-footer"> <button className="reset-btn" onClick={() => { setTempFilterStatus('all'); setStartDate('mm/dd/yyyy'); setEndDate('mm/dd/yyyy'); }}>Reset All</button> <button className="btn-orange-solid" onClick={handleApplyFilters}>Apply Filters</button> </div> </div> </div>
      )}

      {/* 4. Custom Calendar Popup */}
      {calendarOpenFor && (
        <div className="custom-cal-overlay" onClick={() => setCalendarOpenFor(null)}> <div className="custom-cal-container" onClick={e => e.stopPropagation()}> <div className="custom-cal-header"> <button className="custom-cal-close" onClick={() => setCalendarOpenFor(null)}><X size={16} aria-hidden="true" /></button> <span className="custom-cal-subtitle">SELECT A DATE</span> <div className="custom-cal-title-row"> <h2>{calTitle}</h2> <div className="custom-cal-arrows"> <span style={{ cursor: 'pointer' }} onClick={() => {
                    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
                    else setCalMonth(m => m - 1);
                  }}><ChevronDown size={16} style={{transform:"rotate(90deg)"}} /></span> <span style={{ cursor: 'pointer' }} onClick={() => {
                    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
                    else setCalMonth(m => m + 1);
                  }}><ChevronDown size={16} style={{transform:"rotate(-90deg)"}} /></span> </div> </div> </div> <div className="custom-cal-body"> <div className="cal-weekdays"> <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span> </div> <div className="cal-days-grid">{renderCalendarDays()}</div> </div> <div className="custom-cal-footer"> <button className="cal-btn-cancel" onClick={() => setCalendarOpenFor(null)}>Cancel</button> <button className="cal-btn-select" onClick={handleDateSelect}>Select Date</button> </div> </div> </div>
      )}

    </div>
  );
};

export default StudentManagementPage;