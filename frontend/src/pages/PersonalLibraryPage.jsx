import React, { useState, useRef, useEffect } from 'react';
import { FileText, Image as ImageIcon, File, Plus, Search, Folder, MoreVertical, Download, Trash2, Eye, FolderPlus, X, ChevronDown, ArrowLeft, CloudUpload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './PersonalLibraryPage.css';

// Keep in sync with backend uploadMiddleware (4 MB) so oversized files fail
// fast in the browser instead of being rejected by the hosted API.
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = '.pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg';

function PersonalLibraryPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const createFolderFileRef = useRef(null);

  // States
  const [viewMode, setViewMode] = useState('list'); 
  const [documents, setDocuments] = useState([]);
  const [foldersList, setFoldersList] = useState([]);
  const [activeFolder, setActiveFolder] = useState(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchData = async () => {
      try {
        const [docsRes, foldersRes] = await Promise.all([
          api.get('/library/documents'),
          api.get('/library/folders')
        ]);
        if (!cancelled) {
          setDocuments(docsRes.data || []);
          setFoldersList(foldersRes.data || []);
        }
      } catch (err) {
        console.warn('Failed to fetch library data:', err);
        if (!cancelled) {
          setDocuments([]);
          setFoldersList([]);
        }
      }
    };
    fetchData();
    return () => { cancelled = true; };
  }, [user]);
  
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleteFolderModalOpen, setIsDeleteFolderModalOpen] = useState(false);
  const [isAllFoldersModalOpen, setIsAllFoldersModalOpen] = useState(false);
  const [isCreateFolderModalOpen, setIsCreateFolderModalOpen] = useState(false);
  
  const [newFolderName, setNewFolderName] = useState('');
  const [createFolderFiles, setCreateFolderFiles] = useState([]);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [docToDelete, setDocToDelete] = useState(null);
  const [docToView, setDocToView] = useState(null);
  const [previewLoadError, setPreviewLoadError] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState(null);
  const [menuOpenId, setMenuOpenId] = useState(null);
  const [sortBy, setSortBy] = useState('modified');
  const [folderSearchQuery, setFolderSearchQuery] = useState('');
  
  // Upload Files State
  const [uploadFiles, setUploadFiles] = useState([]);

  // --- Handlers ---
  const handleUploadClick = () => setIsUploadModalOpen(true);
  const closeUploadModal = () => setIsUploadModalOpen(false);

  const getDocumentUrl = (doc) => {
    if (!doc?.fileUrl) return '';
    if (/^https?:\/\//i.test(doc.fileUrl)) return doc.fileUrl;
    const normalized = String(doc.fileUrl).replace(/\\/g, '/');
    const pathPart = normalized.startsWith('/') ? normalized : `/${normalized}`;
    const configured = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
    const origin = configured
      ? configured.replace(/\/api\/v1$/i, '')
      : (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)
          ? `${window.location.protocol}//${window.location.hostname}:8080`
          : window.location.origin);
    return `${origin}${encodeURI(pathPart)}`;
  };

  // Rely on the media element's onError instead of a HEAD preflight, which
  // falsely reports missing previews when the host/proxy does not answer HEAD.
  const openViewModal = (doc) => {
    setMenuOpenId(null);
    setPreviewLoadError(false);
    setDocToView(doc);
  };

  const closeViewModal = () => {
    setDocToView(null);
    setPreviewLoadError(false);
  };

  const toggleMenu = (id, e) => {
    if (e) e.stopPropagation();
    if (menuOpenId === id) setMenuOpenId(null);
    else setMenuOpenId(id);
  };

  const openDeleteModal = (doc) => {
    setDocToDelete(doc);
    setIsDeleteModalOpen(true);
    setMenuOpenId(null);
  };

  const closeDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setDocToDelete(null);
  };

  const confirmDelete = async () => {
    try {
      await api.delete(`/library/documents/${docToDelete.id}`);
      setDocuments(prev => prev.filter(doc => doc.id !== docToDelete.id));
      if (docToDelete?.folderId) {
        await refreshLibrary();
      }
    } catch (err) {
      console.warn('Failed to delete doc in API. Deleting locally.', err);
      setDocuments(prev => prev.filter(doc => doc.id !== docToDelete.id));
    }
    closeDeleteModal();
  };

  const openDeleteFolderModal = (folder, e) => {
    e.stopPropagation();
    setFolderToDelete(folder);
    setIsDeleteFolderModalOpen(true);
  };

  const closeDeleteFolderModal = () => {
    setIsDeleteFolderModalOpen(false);
    setFolderToDelete(null);
  };

  const confirmFolderDelete = async () => {
    try {
      await api.delete(`/library/folders/${folderToDelete.id}`);
      setFoldersList(foldersList.filter(f => f.id !== folderToDelete.id));
      if (activeFolder && activeFolder.id === folderToDelete.id) {
        setActiveFolder(null);
      }
    } catch (err) {
      console.warn('Failed to delete folder in API. Deleting locally.', err);
      setFoldersList(foldersList.filter(f => f.id !== folderToDelete.id));
      if (activeFolder && activeFolder.id === folderToDelete.id) {
        setActiveFolder(null);
      }
    }
    closeDeleteFolderModal();
  };

  const handleFolderClick = (folder) => {
    setActiveFolder(folder);
    setIsAllFoldersModalOpen(false); // Close modal if opened from there
  };

  // --- File Upload Handlers ---
  const handleBrowseClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    const accepted = [];
    const rejected = [];
    files.forEach((f) => {
      if (f.size > MAX_UPLOAD_BYTES) rejected.push(f.name);
      else accepted.push(f);
    });
    if (rejected.length > 0) {
      alert(`These files are larger than 4 MB and were skipped:\n${rejected.join('\n')}`);
    }
    if (accepted.length > 0) {
      const newFiles = accepted.map(f => ({
        file: f,
        name: f.name,
        size: (f.size / (1024 * 1024)).toFixed(1) + ' MB'
      }));
      setUploadFiles(prev => [...prev, ...newFiles]);
    }
    e.target.value = '';
  };

  const removeUploadFile = (indexToRemove) => {
    setUploadFiles(uploadFiles.filter((_, index) => index !== indexToRemove));
  };

  const refreshLibrary = async () => {
    try {
      const [docsRes, foldersRes] = await Promise.all([
        api.get('/library/documents'),
        api.get('/library/folders')
      ]);
      setDocuments(docsRes.data || []);
      setFoldersList(foldersRes.data || []);
    } catch (err) {
      console.warn('Failed to refresh library data:', err);
    }
  };

  const uploadSingleFile = async (file, folderId = null) => {
    const formData = new FormData();
    formData.append('file', file);
    if (folderId) {
      formData.append('folderId', folderId);
    }
    const res = await api.post('/library/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return res.data;
  };

  const handleUploadSubmit = async () => {
    if (uploadFiles.length === 0) return;
    setIsUploading(true);
    try {
      const targetFolderId = activeFolder ? (activeFolder.id || activeFolder._id) : null;
      const uploadedDocs = [];
      for (const item of uploadFiles) {
        const doc = await uploadSingleFile(item.file, targetFolderId);
        if (doc) uploadedDocs.push(doc);
      }
      setDocuments(prev => [...uploadedDocs, ...prev]);
      if (targetFolderId) {
        await refreshLibrary();
      }
      alert(`${uploadFiles.length} file(s) uploaded successfully!`);
      setUploadFiles([]);
      closeUploadModal();
    } catch (err) {
      console.error('File upload error:', err);
      alert(err.response?.data?.message || 'File upload failed. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleCreateFolderFileChange = (files) => {
    const list = Array.from(files || []);
    if (list.length === 0) return;
    const accepted = [];
    const rejected = [];
    list.forEach((f) => {
      if (f.size > MAX_UPLOAD_BYTES) rejected.push(f.name);
      else accepted.push(f);
    });
    if (rejected.length > 0) {
      alert(`These files are larger than 4 MB and were skipped:\n${rejected.join('\n')}`);
    }
    if (accepted.length === 0) return;
    setCreateFolderFiles(prev => [
      ...prev,
      ...accepted.map(f => ({
        file: f,
        name: f.name,
        size: (f.size / (1024 * 1024)).toFixed(2) + ' MB'
      }))
    ]);
  };

  const closeCreateFolderModal = () => {
    setIsCreateFolderModalOpen(false);
    setNewFolderName('');
    setCreateFolderFiles([]);
  };

  const handleCreateFolder = async (e) => {
    if (e) e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) {
      alert('Please enter a folder name.');
      return;
    }
    if (isCreatingFolder) return;
    setIsCreatingFolder(true);
    try {
      const res = await api.post('/library/folders', { name: trimmed });
      const created = res.data?.data || res.data;
      const folderId = created?.id || created?._id;

      if (folderId && createFolderFiles.length > 0) {
        const uploadedDocs = [];
        for (const item of createFolderFiles) {
          const doc = await uploadSingleFile(item.file, folderId);
          if (doc) uploadedDocs.push(doc);
        }
        setDocuments(prev => [...uploadedDocs, ...prev]);
        await refreshLibrary();
      } else if (created) {
        setFoldersList(prev => [created, ...prev]);
      }

      closeCreateFolderModal();
    } catch (err) {
      console.error('Failed to create folder:', err);
      alert(err.response?.data?.message || 'Failed to create folder. Please try again.');
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const displayedDocuments = (activeFolder
    ? documents.filter(doc => doc.folderId === (activeFolder.id || activeFolder._id))
    : documents
  ).slice().sort((a, b) => {
    if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
    return String(b.modified || '').localeCompare(String(a.modified || ''));
  });

  // Helper for icons
  const getFileIcon = (type) => {
    switch (type) {
      case 'pdf': return 'PDF';
      case 'word': return 'DOC';
      case 'powerpoint': return 'PPT';
      case 'image': return 'IMG';
      default: return 'FILE';
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <div className="main-content">
        <Header />
        
        <div className="page-content">
          <div className="library-workspace">
            
            {/* Breadcrumbs */}
            <div className="study-breadcrumb">
              <span className="sb-link" onClick={() => navigate('/study-tools')}>Study Tools</span>
              <span className="sb-separator"> &gt; </span>
              {activeFolder ? (
                <span className="sb-link" onClick={() => setActiveFolder(null)} style={{ cursor: 'pointer' }}>Personal Library</span>
              ) : (
                <span className="sb-current">Personal Library</span>
              )}
              {activeFolder && (
                <>
                  <span className="sb-separator"> &gt; </span>
                  <span className="sb-current">{activeFolder.name}</span>
                </>
              )}
            </div>

            <div className="library-content-area">
              {/* Left Column: Folders & Documents */}
              <div className="library-main-section">
                
                {!activeFolder ? (
                  <>
                    <div className="section-header">
                      <h3>Folders</h3>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <button className="view-all-btn" onClick={() => setIsCreateFolderModalOpen(true)}>+ New Folder</button>
                        <button className="view-all-btn" onClick={() => setIsAllFoldersModalOpen(true)}>View all</button>
                      </div>
                    </div>
                    {foldersList.length === 0 ? (
                      <div style={{ color: '#888', padding: '14px 0', fontSize: '0.9rem' }}>
                        No folders created yet. Click "+ New Folder" to organize your study materials.
                      </div>
                    ) : (
                      <div className="folders-grid">
                        {foldersList.slice(0, 4).map(folder => (
                          <div className="folder-card" key={folder.id} onClick={() => handleFolderClick(folder)}>
                            <button className="folder-delete-icon" onClick={(e) => openDeleteFolderModal(folder, e)} title="Delete Folder"></button>
                            <div className="folder-icon"></div>
                            <div className="folder-info">
                              <h4>{folder.name}</h4>
                              <p>{folder.files} files • {folder.size}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="section-header doc-header">
                      <h3>Recent Documents</h3>
                      <div className="doc-controls">
                        <span className="sort-label">Sort by: <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}><option value="modified">Last Modified</option><option value="name">Name</option></select></span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="folder-view-header">
                      <button className="back-to-lib-btn" onClick={() => setActiveFolder(null)}>
                        <ArrowLeft size={16} aria-hidden="true" /> Back to Library
                      </button>
                      <div className="section-header doc-header">
                        <h3>{activeFolder.name} Contents</h3>
                        <div className="doc-controls">
                          <span className="sort-label">Sort by: <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}><option value="name">Name</option><option value="modified">Last Modified</option></select></span>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                <div className="view-toggle-container">
                    <div className="view-toggles">
                      <button className={`view-btn ${viewMode === 'list' ? 'active' : ''}`} onClick={() => setViewMode('list')}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>
                      </button>
                      <button className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`} onClick={() => setViewMode('grid')}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
                      </button>
                    </div>
                </div>

                {viewMode === 'list' ? (
                  <div className="doc-list">
                    <div className="doc-list-header">
                      <div className="col-name">NAME</div>
                      <div className="col-size">SIZE</div>
                      <div className="col-modified">MODIFIED</div>
                      <div className="col-actions">ACTIONS</div>
                    </div>
                    {displayedDocuments.length === 0 && (
                      <div style={{ textAlign: 'center', color: '#888', padding: '32px 16px', fontSize: '0.92rem' }}>
                        No documents uploaded yet. Click "+" to upload your study materials.
                      </div>
                    )}
                    {displayedDocuments.map(doc => (
                      <div className="doc-list-item" key={doc.id} onClick={() => openViewModal(doc)} style={{ cursor: 'pointer' }}>
                        <div className="col-name doc-name-wrap">
                          <span className="doc-icon">{getFileIcon(doc.type)}</span>
                          <span className="doc-name">{doc.name}</span>
                        </div>
                        <div className="col-size">{doc.size}</div>
                        <div className="col-modified">{doc.modified}</div>
                        <div className="col-actions relative" onClick={(e) => e.stopPropagation()}>
                          <button className="action-menu-btn" onClick={(e) => toggleMenu(doc.id, e)}><MoreVertical size={18} /></button>
                          {menuOpenId === doc.id && (
                            <div className="action-dropdown">
                              <button onClick={() => openViewModal(doc)}>View</button>
                              {getDocumentUrl(doc) && (
                                <button onClick={() => { window.open(getDocumentUrl(doc), '_blank', 'noopener,noreferrer'); setMenuOpenId(null); }}>
                                  Download
                                </button>
                              )}
                              <button onClick={() => openDeleteModal(doc)} className="delete-text">Delete</button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="doc-grid">
                    {displayedDocuments.map(doc => (
                      <div className="doc-grid-card" key={doc.id} onClick={() => openViewModal(doc)} style={{ cursor: 'pointer' }}>
                         <div className="doc-grid-header">
                            <span className="doc-icon">{getFileIcon(doc.type)}</span>
                            <div className="relative" onClick={(e) => e.stopPropagation()}>
                              <button className="action-menu-btn" onClick={(e) => toggleMenu(doc.id, e)}><MoreVertical size={18} /></button>
                              {menuOpenId === doc.id && (
                                <div className="action-dropdown">
                                  <button onClick={() => openViewModal(doc)}>View</button>
                                  {getDocumentUrl(doc) && (
                                    <button onClick={() => { window.open(getDocumentUrl(doc), '_blank', 'noopener,noreferrer'); setMenuOpenId(null); }}>
                                      Download
                                    </button>
                                  )}
                                  <button onClick={() => openDeleteModal(doc)} className="delete-text">Delete</button>
                                </div>
                              )}
                            </div>
                         </div>
                         <div className="doc-grid-body">
                            <h4 className="doc-name">{doc.name}</h4>
                            <p className="doc-meta">{doc.modified} • {doc.size}</p>
                         </div>
                      </div>
                    ))}
                  </div>
                )}

              </div>
            </div>

            <button className="fab-button" onClick={handleUploadClick}>+</button>

          </div>
        </div>
      </div>

      {/* --- Modals --- */}
      
      {/* Upload Modal */}
      {isUploadModalOpen && (
        <div className="modal-overlay">
          <div className="upload-modal">
            <div className="upload-modal-header">
              <h3>Upload Documents</h3>
              <button className="close-btn" onClick={closeUploadModal}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
            </div>
            <div className="upload-modal-body">
              <div className="upload-dropzone">
                <div className="dropzone-icon"><CloudUpload size={40} aria-hidden="true" /></div>
                <h4>Upload Zone</h4>
                <p>Drag and drop your files here or browse your computer</p>
                <p className="sub-text">Accepting PDF, Word, PowerPoint and image files up to 4MB</p>
                
                {/* Hidden File Input */}
                <input 
                  type="file" 
                  multiple 
                  ref={fileInputRef} 
                  style={{ display: 'none' }} 
                  accept={ALLOWED_UPLOAD_TYPES}
                  onChange={handleFileChange} 
                />
                <button className="browse-btn" onClick={handleBrowseClick}>Browse Files</button>
              </div>
              
              <div className="selected-files">
                <h4>Selected Files ({uploadFiles.length})</h4>
                {uploadFiles.length === 0 ? (
                  <p className="no-files-text">No files selected.</p>
                ) : (
                  <div className="files-scroll-area">
                    {uploadFiles.map((file, idx) => (
                      <div className="file-item" key={idx}>
                        <div className="file-info">
                          <span className="file-icon"></span>
                          <div>
                            <p className="f-name">{file.name}</p>
                            <p className="f-size">{file.size}</p>
                          </div>
                        </div>
                        <button className="remove-file-btn" onClick={() => removeUploadFile(idx)}></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="upload-modal-footer">
              <button className="btn-cancel" onClick={closeUploadModal}>Cancel</button>
              <button className="btn-upload" onClick={handleUploadSubmit} disabled={uploadFiles.length === 0 || isUploading}>
                {isUploading ? 'Uploading...' : 'Upload Files'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document View / Preview Modal */}
      {docToView && (
        <div className="modal-overlay" style={{ zIndex: 1200 }} onClick={closeViewModal}>
          <div className="upload-modal" style={{ maxWidth: '820px', width: '92%' }} onClick={(e) => e.stopPropagation()}>
            <div className="upload-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <span style={{ fontSize: '1.4rem' }}>{getFileIcon(docToView.type)}</span>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{docToView.name}</h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: '#888' }}>
                    {docToView.size} • Modified {docToView.modified} • {docToView.owner}
                  </p>
                </div>
              </div>
              <button className="close-btn" onClick={closeViewModal}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>

            <div className="upload-modal-body" style={{ padding: '20px' }}>
              {!getDocumentUrl(docToView) || previewLoadError ? (
                <div style={{ textAlign: 'center', padding: '50px 20px', background: '#F8F9FA', borderRadius: '12px', color: '#666' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>{getFileIcon(docToView.type)}</div>
                  <p style={{ fontWeight: 600, marginBottom: '6px', color: '#1A1A1A' }}>
                    {previewLoadError ? 'File preview could not be loaded from server.' : 'No preview file URL available for this item.'}
                  </p>
                  <p style={{ fontSize: '0.85rem', margin: 0 }}>
                    {previewLoadError
                      ? 'The file may have been uploaded on another machine or removed from the backend uploads folder. Try uploading a new file to preview it here.'
                      : 'Upload a file to view or download it directly.'}
                  </p>
                </div>
              ) : docToView.type === 'image' ? (
                <div style={{ textAlign: 'center', background: '#F8F9FA', borderRadius: '12px', padding: '12px', maxHeight: '62vh', overflow: 'auto' }}>
                  <img
                    src={getDocumentUrl(docToView)}
                    alt={docToView.name}
                    onError={() => setPreviewLoadError(true)}
                    style={{ maxWidth: '100%', maxHeight: '58vh', borderRadius: '8px', objectFit: 'contain' }}
                  />
                </div>
              ) : docToView.type === 'pdf' ? (
                <iframe
                  src={getDocumentUrl(docToView)}
                  title={docToView.name}
                  style={{ width: '100%', height: '62vh', border: '1px solid #EAEAEA', borderRadius: '12px', background: '#FFF' }}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: '45px 20px', background: '#F8F9FA', borderRadius: '12px', color: '#555' }}>
                  <div style={{ fontSize: '3rem', marginBottom: '12px' }}>{getFileIcon(docToView.type)}</div>
                  <h4 style={{ margin: '0 0 8px 0', color: '#1A1A1A' }}>{docToView.name}</h4>
                  <p style={{ fontSize: '0.9rem', marginBottom: '18px' }}>
                    Inline preview is supported for PDF and Image files. Click below to open or download this {docToView.type} file.
                  </p>
                  <a
                    href={getDocumentUrl(docToView)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-upload"
                    style={{ textDecoration: 'none', display: 'inline-block' }}
                  >
                    Open / Download File
                  </a>
                </div>
              )}
            </div>

            <div className="upload-modal-footer">
              {getDocumentUrl(docToView) && (
                <a
                  href={getDocumentUrl(docToView)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-upload"
                  style={{ textDecoration: 'none' }}
                >
                  Open in New Tab / Download
                </a>
              )}
              <button className="btn-cancel" onClick={closeViewModal}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Folder Confirmation Modal */}
      {isDeleteFolderModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 1200 }}>
          <div className="delete-modal">
            <h3>Delete Folder?</h3>
            <p>Are you sure you want to delete <strong>{folderToDelete?.name}</strong> and all its contents? This action cannot be undone.</p>
            <div className="delete-actions">
              <button className="del-btn del-cancel" onClick={closeDeleteFolderModal}>Cancel</button>
              <button className="del-btn del-confirm" onClick={confirmFolderDelete}>Yes, Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="modal-overlay">
          <div className="delete-modal">
            <h3>Delete Document?</h3>
            <p>Are you sure you want to delete <strong>{docToDelete?.name}</strong>? This action cannot be undone.</p>
            <div className="delete-actions">
              <button className="del-btn del-cancel" onClick={closeDeleteModal}>Cancel</button>
              <button className="del-btn del-confirm" onClick={confirmDelete}>Yes, Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* View All Folders Modal */}
      {isAllFoldersModalOpen && (
        <div className="modal-overlay">
          <div className="all-folders-modal">
            <div className="all-folders-header">
              <div className="all-folders-title">
                <h3>All Folders</h3>
                <span className="folder-count">{foldersList.length} Folders</span>
              </div>
              <button className="close-btn" onClick={() => setIsAllFoldersModalOpen(false)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            
            <div className="all-folders-toolbar">
              <div className="folder-search-container">
                <span className="folder-search-icon"><Search size={16} aria-hidden="true" /></span>
                <input 
                  type="text" 
                  placeholder="Search folders..." 
                  className="folder-search-input" 
                  value={folderSearchQuery}
                  onChange={(e) => setFolderSearchQuery(e.target.value)}
                  style={{ border: 'none', outline: 'none', background: 'transparent', boxShadow: 'none', WebkitAppearance: 'none' }}
                />
              </div>
              <button className="new-folder-btn" onClick={() => setIsCreateFolderModalOpen(true)}>
                + New Folder
              </button>
            </div>

            <div className="all-folders-body">
              <div className="all-folders-grid">
                {foldersList
                  .filter(folder => folder.name.toLowerCase().includes(folderSearchQuery.toLowerCase()))
                  .map(folder => (
                  <div className="folder-card" key={folder.id} onClick={() => handleFolderClick(folder)}>
                    <button className="folder-delete-icon" onClick={(e) => openDeleteFolderModal(folder, e)} title="Delete Folder"></button>
                    <div className="folder-icon"></div>
                    <div className="folder-info">
                      <h4>{folder.name}</h4>
                      <p>{folder.files} files • {folder.size}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create New Folder Modal (works from both main Library view and View All modal) */}
      {isCreateFolderModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 1200 }} onClick={closeCreateFolderModal}>
          <form className="create-folder-modal" onSubmit={handleCreateFolder} onClick={(e) => e.stopPropagation()}>
            <h3>Create New Folder</h3>
            <p className="modal-subtext">Organize your materials by creating a new categorized folder.</p>
            
            <div className="form-group">
              <label>Folder Name</label>
              <input 
                type="text" 
                placeholder="e.g. Artificial Intelligence" 
                className="form-input" 
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="form-group">
              <label>Add Initial Files (Optional)</label>
              <input
                type="file"
                ref={createFolderFileRef}
                style={{ display: 'none' }}
                multiple
                accept={ALLOWED_UPLOAD_TYPES}
                onChange={(e) => {
                  handleCreateFolderFileChange(e.target.files);
                  e.target.value = '';
                }}
              />
              <div
                className="folder-file-upload"
                onClick={() => createFolderFileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleCreateFolderFileChange(e.dataTransfer?.files);
                }}
              >
                <div className="upload-icon-small"></div>
                <span>Click to browse or drag files here</span>
              </div>
              {createFolderFiles.length > 0 && (
                <div className="files-scroll-area" style={{ marginTop: '10px', maxHeight: '120px' }}>
                  {createFolderFiles.map((item, idx) => (
                    <div className="file-item" key={idx}>
                      <div className="file-info">
                        <span className="file-icon"></span>
                        <div>
                          <p className="f-name">{item.name}</p>
                          <p className="f-size">{item.size}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="remove-file-btn"
                        onClick={() => setCreateFolderFiles(prev => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${item.name}`}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button 
                type="button"
                className="btn-lib-cancel" 
                onClick={closeCreateFolderModal}
                disabled={isCreatingFolder}
              >
                Cancel
              </button>
              <button 
                type="submit"
                className="btn-lib-save" 
                disabled={isCreatingFolder}
              >
                {isCreatingFolder ? 'Creating...' : 'Create Folder'}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}

export default PersonalLibraryPage;


