import React, { useState, useMemo, useEffect } from 'react';
import { Search, Filter, Eye, X, FileText, Image as ImageIcon, File, Presentation, BookOpen, FolderOpen, Check } from 'lucide-react';
import './ResourceModerationPage.css';
import api from '../services/api';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';

const ResourceTypeIcon = ({ type, size = 32 }) => {
  const value = String(type || '').toUpperCase();
  if (value === 'IMAGE') return <ImageIcon size={size} aria-hidden="true" />;
  if (value.includes('DOC') || value === 'WORD' || value.includes('TEXT')) return <FileText size={size} aria-hidden="true" />;
  if (value.includes('PPT') || value.includes('POWER') || value.includes('PRESENT')) return <Presentation size={size} aria-hidden="true" />;
  if (value.includes('FLASHCARD')) return <BookOpen size={size} aria-hidden="true" />;
  return <File size={size} aria-hidden="true" />;
};

const ResourceModerationPage = () => {
  const [resources, setResources] = useState([]);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'rejected'
  const [filterType, setFilterType] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal States
  const [modalType, setModalType] = useState(null); // 'view', 'reject', 'filter'
  const [selectedRes, setSelectedRes] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [approvingId, setApprovingId] = useState(null);
  const [previewLoadError, setPreviewLoadError] = useState(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Logical Filtering
  const displayedResources = useMemo(() => {
    return resources.filter(res => {
      const matchesSearch = res.title?.toLowerCase().includes(searchQuery.toLowerCase()) || res.uploader?.toLowerCase().includes(searchQuery.toLowerCase());
      const statusLower = (res.status || '').toLowerCase();
      const matchesTab =
        activeTab === 'all'
          ? statusLower !== 'rejected'
          : activeTab === 'pending'
            ? statusLower === 'pending' || statusLower === ''
            : statusLower === 'rejected';
      const matchesType = filterType === 'ALL' || (res.type || '').toUpperCase() === filterType;
      return matchesSearch && matchesTab && matchesType;
    });
  }, [resources, activeTab, filterType, searchQuery]);

  useEffect(() => {
    const fetchResources = async () => {
      try {
        const response = await api.get('/admin/resources');
        const list = Array.isArray(response.data) ? response.data : [];
        // Dark enough for white initials to stay readable (WCAG AA), unlike
        // the old pastel palette which produced ~1.8:1 contrast.
        const colors = ['#B4530A', '#A16207', '#0F766E', '#BE123C'];
        const normalized = list.map((r, idx) => {
          const uploader = r.uploader || 'Student';
          const initials = r.initials || uploader.split(' ').filter(Boolean).map(p => p[0]).join('').toUpperCase().slice(0, 2) || 'ST';
          const typeUpper = (r.type || 'PDF').toUpperCase();
          const title = (r.title && String(r.title).trim()) || 'Untitled Resource';
          return {
            ...r,
            title,
            type: typeUpper,
            uploader,
            initials,
            color: r.color || colors[idx % colors.length],
            time: r.time || r.date || 'Recently',
            date: r.date || r.time || 'Recently',
            size: r.size || '-'
          };
        });
        setResources(normalized);
      } catch (err) {
        console.warn('Failed to fetch resources:', err);
        setResources([]);
      }
    };
    fetchResources();
  }, []);

  // Pagination Calculations
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentResources = displayedResources.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(displayedResources.length / itemsPerPage);

  const handleNextPage = () => { if (currentPage < totalPages) setCurrentPage(currentPage + 1); };
  const handlePrevPage = () => { if (currentPage > 1) setCurrentPage(currentPage - 1); };
  const handlePageClick = (pageNumber) => setCurrentPage(pageNumber);

  // Reset to page 1 when filters or tabs change
  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const getResourceUrl = (res) => {
    if (!res?.fileUrl) return '';
    const raw = String(res.fileUrl).trim();
    if (/^https?:\/\//i.test(raw)) return raw;

    const normalized = raw.replace(/\\/g, '/');
    // Map absolute filesystem paths to the served /uploads route.
    const uploadsMatch = normalized.match(/(?:^|\/)uploads\/(.+)$/i);
    const pathPart = uploadsMatch
      ? `/uploads/${uploadsMatch[1]}`
      : `/${normalized.replace(/^\/+/, '')}`;

    const configured = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
    const origin = configured
      ? configured.replace(/\/api\/v1$/i, '')
      : (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)
          ? `${window.location.protocol}//${window.location.hostname}:8080`
          : window.location.origin);
    return `${origin}${encodeURI(pathPart)}`;
  };

  const availableTypes = useMemo(() => {
    const types = new Set();
    resources.forEach((res) => {
      if (res.type) types.add(res.type);
    });
    return ['ALL', ...Array.from(types).sort()];
  }, [resources]);

  // Let the media element itself report failures via onError. A HEAD
  // preflight produces false "preview unavailable" errors behind proxies,
  // CORS restrictions and hosts that reject HEAD requests.
  const openModal = (type, resource = null) => {
    setSelectedRes(resource);
    setPreviewLoadError(false);
    if (type === 'reject') {
      setRejectReason('');
      setRejectError('');
    }
    setModalType(type);
  };

  const closeModal = () => {
    setModalType(null);
    setSelectedRes(null);
    setRejectReason('');
    setRejectError('');
    setPreviewLoadError(false);
  };

  const handleRejectConfirm = async (e) => {
    e.preventDefault();
    const trimmed = rejectReason.trim();
    if (!trimmed) {
      setRejectError('Please enter a reason for rejecting this resource.');
      return;
    }
    if (!selectedRes || isRejecting) return;

    setIsRejecting(true);
    setRejectError('');
    try {
      await api.put(`/admin/resources/${selectedRes.id}/status`, {
        status: 'Rejected',
        reason: trimmed
      });
      setResources(prev => prev.map(r =>
        r.id === selectedRes.id
          ? { ...r, status: 'Rejected', rejectionReason: trimmed }
          : r
      ));
      closeModal();
    } catch (err) {
      console.error('Failed to reject resource:', err);
      setRejectError(err.response?.data?.message || 'Failed to reject resource. Please try again.');
    } finally {
      setIsRejecting(false);
    }
  };

  const handleApprove = async (resource) => {
    if (!resource || approvingId) return;
    setApprovingId(resource.id);
    try {
      await api.put(`/admin/resources/${resource.id}/status`, { status: 'Approved' });
      setResources(prev => prev.map(r => (r.id === resource.id ? { ...r, status: 'Approved' } : r)));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve resource. Please try again.');
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="dashboard-layout"> <AdminSidebar /> <div className="main-content"> <AdminHeader /> <div className="page-content resource-bg"> <div className="admin-container">

            {/* Header & Search/Filter Row */}
            <div className="res-header-row"> <div className="res-titles"> <h1>Resource Moderation</h1> <p>Monitor and manage the quality of shared educational materials.</p> </div> <div className="res-actions"> <div className="search-box"> <span className="search-icon" aria-hidden="true"><Search size={16} /></span> <input
                    type="text"
                    placeholder="Search resources..."
                    value={searchQuery}
                    onChange={handleSearchChange}
                  /> </div> <button className="btn-orange-solid" onClick={() => openModal('filter')}> <Filter size={16} /> <span style={{marginLeft: '6px'}}>Filters</span> </button> </div> </div>

            {/* Tabs */}
            <div className="res-tabs"> <button className={`res-tab ${activeTab === 'all' ? 'active' : ''}`} onClick={() => handleTabChange('all')}>All Resources</button> <button className={`res-tab ${activeTab === 'pending' ? 'active' : ''}`} onClick={() => handleTabChange('pending')}>Pending</button> <button className={`res-tab ${activeTab === 'rejected' ? 'active' : ''}`} onClick={() => handleTabChange('rejected')}>Rejected</button> </div>

            {/* Resources Grid */}
            <div className="res-grid">
              {currentResources.map(res => (
                <div className="res-card" key={res.id}>
                  {/* Card Preview Area (Clickable to view) */}
                  <div className="res-preview" onClick={() => openModal('view', res)} title="Click to preview document"> <span className="preview-icon" aria-hidden="true"><ResourceTypeIcon type={res.type} size={32} /></span> <span className="preview-tag">{res.type}</span> </div>

                  {/* Card Info */}
                  <div className="res-info"> <div className="res-title-row"> <h3 className="res-title" title={res.title} onClick={() => openModal('view', res)}>{res.title}</h3> <span className="type-badge">{res.type}</span> </div> <div className="res-uploader"> <div className="up-avatar" style={{backgroundColor: res.color}}>{res.initials}</div> <div> <div className="up-name">{res.uploader}</div> <div className="up-time">{res.time}</div> </div> </div>

                    {res.rejectionReason && (res.status || '').toLowerCase() === 'rejected' && (
                      <div className="res-reject-note"> <strong>Reason:</strong> {res.rejectionReason}
                      </div>
                    )}

                    {/* Card Actions */}
                    <div className="res-card-actions"> <button className="btn-outline-full btn-view-card" onClick={() => openModal('view', res)} aria-label={`View ${res.title}`}> <Eye size={16} aria-hidden="true" /> <span>View</span> </button>
                      {(res.status || '').toLowerCase() === 'rejected' ? (
                        <span className="res-status-rejected">Rejected</span>
                      ) : (
                        <>
                          {(res.status || '').toLowerCase() === 'approved' ? (
                            <span className="res-status-approved">Approved</span>
                          ) : (
                            <button className="btn-approve-card" onClick={() => handleApprove(res)} disabled={approvingId === res.id} aria-label={`Approve ${res.title}`}> <Check size={16} aria-hidden="true" /> <span>{approvingId === res.id ? 'Approving...' : 'Approve'}</span> </button>
                          )}
                          <button className="btn-reject-card" onClick={() => openModal('reject', res)} aria-label={`Reject ${res.title}`}> <X size={16} aria-hidden="true" /> <span>Reject</span> </button>
                        </>
                      )}
                    </div> </div> </div>
              ))}

              {/* Empty state / end-of-list row (spans the whole grid) */}
              {displayedResources.length === 0 ? (
                <div className="res-empty-state"> <div className="res-empty-icon"><BookOpen size={48} aria-hidden="true" /></div> <p>
                    {searchQuery || filterType !== 'ALL'
                      ? 'No resources match your search or filter.'
                      : activeTab === 'rejected'
                        ? 'No rejected resources yet.'
                        : 'No resources uploaded yet.'}
                  </p>
                  {activeTab === 'all' && (
                    <button className="text-btn-orange" onClick={() => handleTabChange('rejected')}>
                      View Rejected
                    </button>
                  )}
                </div>
              ) : (
                activeTab === 'all' && (
                  <div className="res-list-end"> <div className="dots">• • •</div> <p>End of resource list</p> <button className="text-btn-orange" onClick={() => handleTabChange('rejected')}>
                      View Rejected
                    </button> </div>
                )
              )}
            </div>

            {/* Pagination */}
            {totalPages > 0 && (
              <div className="pagination-bar" style={{marginTop: '30px', background: 'transparent', padding: '0'}}> <div className="page-info">
                  Showing <strong>{indexOfFirstItem + 1}</strong> to <strong>{Math.min(indexOfLastItem, displayedResources.length)}</strong> of <strong>{displayedResources.length}</strong> total resources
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

          </div> </div> </div>



      {/* 1. Reject Resource with Reason Modal */}
      {modalType === 'reject' && selectedRes && (
        <div className="rm-modal-overlay" onClick={closeModal}> <form className="rm-modal reject-modal" onSubmit={handleRejectConfirm} onClick={(e) => e.stopPropagation()}> <div className="reject-modal-header"> <h3>Reject & Remove Resource</h3> <button type="button" className="close-btn" onClick={closeModal}><X size={18} aria-hidden="true" /></button> </div> <p className="reject-modal-desc">
              Rejecting <strong>{selectedRes.title}</strong> will permanently remove it from <strong>{selectedRes.uploader}</strong>&apos;s Personal Library and send them a notification with your reason.
            </p>
            {rejectError && <div className="reject-error-box">{rejectError}</div>}
            <label className="reject-label" htmlFor="reject-reason-input">Rejection Reason / Comment *</label> <textarea
              id="reject-reason-input"
              className="reject-textarea"
              placeholder="Explain why this document is inappropriate or being removed..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={4}
              autoFocus
            /> <div className="reject-modal-actions"> <button type="button" className="btn-outline" onClick={closeModal} disabled={isRejecting}>Cancel</button> <button type="submit" className="btn-reject-solid" disabled={isRejecting}>
                {isRejecting ? 'Rejecting...' : 'Reject & Notify'}
              </button> </div> </form> </div>
      )}

      {/* 2. Document Overview / Preview Modal */}
      {modalType === 'view' && selectedRes && (
        <div className="rm-modal-overlay" onClick={closeModal}> <div className="rm-modal doc-modal" onClick={(e) => e.stopPropagation()}> <div className="doc-modal-header"> <div className="doc-title-area"> <span style={{color: '#E64A19', fontSize: '18px'}}><ResourceTypeIcon type={selectedRes.type} size={18} /></span> <h2>{selectedRes.title}</h2> </div> <div className="doc-header-actions">
                {getResourceUrl(selectedRes) && (
                  <a
                    className="btn-outline"
                    href={getResourceUrl(selectedRes)}
                    target="_blank"
                    rel="noreferrer"
                    style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
                  > <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#E64A19" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg> <span style={{color: '#E64A19', marginLeft: '6px', fontWeight: '600'}}>Open / Download</span> </a>
                )}
                <button className="close-btn" onClick={closeModal}><X size={18} aria-hidden="true" /></button> </div> </div> <div className="doc-modal-body">
              {/* Left: Real Document Preview */}
              <div className="doc-preview-area">
                {!getResourceUrl(selectedRes) || previewLoadError ? (
                  <div className="doc-preview-fallback"> <div style={{ marginBottom: '12px', color:'#E65100' }}><ResourceTypeIcon type={selectedRes.type} size={48} /></div> <h4>{previewLoadError ? 'Preview could not be loaded from server.' : 'No preview file URL available.'}</h4> <p>You can inspect the details or try opening the file in a new tab if available.</p> </div>
                ) : selectedRes.type === 'IMAGE' ? (
                  <div className="doc-preview-media-wrap"> <img
                      src={getResourceUrl(selectedRes)}
                      alt={selectedRes.title}
                      onError={() => setPreviewLoadError(true)}
                    /> </div>
                ) : selectedRes.type === 'PDF' ? (
                  <iframe
                    src={getResourceUrl(selectedRes)}
                    title={selectedRes.title}
                    className="doc-preview-iframe"
                  />
                ) : (
                  <div className="doc-preview-fallback"> <div style={{ marginBottom: '12px', color:'#E65100' }}><ResourceTypeIcon type={selectedRes.type} size={48} /></div> <h4>{selectedRes.title}</h4> <p>Inline preview is supported for PDF and Image files. Click below to open or download this {selectedRes.type} file.</p> <a
                      href={getResourceUrl(selectedRes)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-orange-solid"
                      style={{ textDecoration: 'none', marginTop: '12px', display: 'inline-block' }}
                    >
                      Open / Download File
                    </a> </div>
                )}
              </div>

              {/* Right: Details */}
              <div className="doc-details-area"> <h4 className="detail-heading">RESOURCE DETAILS</h4> <div className="detail-item"> <span className="detail-label">Uploader</span> <div className="up-avatar-small-row"> <div className="up-avatar small" style={{backgroundColor: selectedRes.color}}>{selectedRes.initials}</div> <span className="detail-value">{selectedRes.uploader}</span> </div> </div> <div className="detail-item"> <span className="detail-label">Upload Date</span> <span className="detail-value">{selectedRes.date}</span> </div> <div className="detail-item"> <span className="detail-label">File Size</span> <span className="detail-value">{selectedRes.size}</span> </div> <div className="detail-item"> <span className="detail-label">Format</span> <span className="detail-value">{selectedRes.type} Document</span> </div>

                {(selectedRes.status || '').toLowerCase() === 'rejected' && selectedRes.rejectionReason && (
                  <div className="detail-item"> <span className="detail-label">Rejection Reason</span> <div className="res-reject-note">{selectedRes.rejectionReason}</div> </div>
                )}
              </div> </div> <div className="doc-modal-footer"> <button className="btn-outline" onClick={closeModal}>Close</button>
              {(selectedRes.status || '').toLowerCase() !== 'rejected' && (
                <button className="btn-reject-solid" onClick={() => openModal('reject', selectedRes)}>Reject Resource</button>
              )}
            </div> </div> </div>
      )}

      {/* 3. Filter Modal */}
      {modalType === 'filter' && (
        <div className="rm-modal-overlay"> <div className="rm-modal delete-modal" style={{ textAlign: 'left', maxWidth: '380px' }}> <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}> <h3 style={{ margin: 0 }}>Filter by Type</h3> <button className="close-btn" onClick={() => setModalType(null)}><X size={18} aria-hidden="true" /></button> </div> <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
              {availableTypes.map(type => (
                <button
                  key={type}
                  type="button"
                  className={filterType === type ? 'btn-orange-solid' : 'btn-outline'}
                  onClick={() => { setFilterType(type); setCurrentPage(1); setModalType(null); }}
                >
                  {type}
                </button>
              ))}
            </div> </div> </div>
      )}

    </div>
  );
};

export default ResourceModerationPage;


