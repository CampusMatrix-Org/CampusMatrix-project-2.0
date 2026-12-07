import React, { useState, useEffect } from 'react';
import { MessageSquare, Plus, Send, Paperclip, ClipboardList, Save, Sparkles, Share2, Bot, FileText, Trash2, X, Loader2, Check, User, Menu } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import ShareModal from '../components/ai-assistant/ShareModal';
import MarkdownRenderer from '../components/ai-assistant/MarkdownRenderer';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import '../components/ai-assistant/AIAssistant.css';
import './DashboardPage.css';

const readUploadedStudyFile = (file, onLoaded) => {
  if (!file) return;

  // Attachments are sent as base64 inside the JSON request body. Hosted
  // serverless functions cap request bodies at ~4.5 MB, so keep files small
  // enough that base64 encoding still fits.
  if (file.size > 2 * 1024 * 1024) {
    alert('File is too large. Please attach a file smaller than 2 MB.');
    return;
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const isPdf = file.type === 'application/pdf' || ext === 'pdf';
  const isImage = file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext);

  if (ext === 'doc' || ext === 'docx') {
    alert('Word (.doc/.docx) files cannot be read directly yet. Please save/export as PDF or TXT and attach it.');
    return;
  }

  const reader = new FileReader();
  reader.onload = (event) => {
    const sizeStr = file.size > 1024 * 1024
      ? (file.size / (1024 * 1024)).toFixed(2) + ' MB'
      : (file.size / 1024).toFixed(1) + ' KB';

    if (isPdf || isImage) {
      const dataUrl = String(event.target.result || '');
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const mimeType = isPdf
        ? 'application/pdf'
        : (file.type || (ext === 'jpg' ? 'image/jpeg' : `image/${ext}`));
      onLoaded({
        name: file.name,
        size: sizeStr,
        mimeType,
        base64Data,
        isBinary: true
      });
    } else {
      onLoaded({
        name: file.name,
        size: sizeStr,
        content: String(event.target.result || ''),
        isBinary: false
      });
    }
  };
  reader.onerror = () => {
    alert('Failed to read file contents.');
  };

  if (isPdf || isImage) {
    reader.readAsDataURL(file);
  } else {
    reader.readAsText(file);
  }
};

function AIAssistantPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('chat');

  // --- Flashcard Generator State ---
  const [notes, setNotes] = useState('');
  const [flashcardFile, setFlashcardFile] = useState(null);
  const [generatedCards, setGeneratedCards] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // --- Chat State ---
  const [chatInput, setChatInput] = useState('');
  const [attachedFile, setAttachedFile] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: 'Hi there! I am your AI Study Assistant. Ask me anything!' }
  ]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  
  const chatWindowRef = React.useRef(null);
  const fileInputRef = React.useRef(null);
  const flashcardFileInputRef = React.useRef(null);

  // Close the mobile chat-history drawer with Escape, and never leave it open
  // when the workspace switches back to it from another tab.
  useEffect(() => {
    if (!isMobileSidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsMobileSidebarOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileSidebarOpen]);

  useEffect(() => {
    if (activeTab !== 'chat') setIsMobileSidebarOpen(false);
  }, [activeTab]);

  // Fetch sessions from backend on mount / user change
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchSessions = async () => {
      try {
        const res = await api.get('/ai/sessions');
        const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        if (!cancelled && list.length > 0) {
          const formatted = list.map(s => ({ ...s, id: s._id || s.id }));
          setSessions(formatted);
          setActiveSessionId(formatted[0].id);
          try {
            const sessRes = await api.get(`/ai/sessions/${formatted[0].id}`);
            const sessData = sessRes.data?.data || sessRes.data;
            if (!cancelled && sessData?.messages && sessData.messages.length > 0) {
              setChatMessages(sessData.messages);
            }
          } catch (e) {
            console.warn('Could not load initial session messages', e);
          }
        }
      } catch (err) {
        console.warn('Could not load AI sessions from backend.', err);
      }
    };
    fetchSessions();
    return () => { cancelled = true; };
  }, [user]);

  // --- Handlers ---

  const handleGenerate = async () => {
    if (!notes.trim() && !flashcardFile) {
      alert("Please paste some notes or upload a PDF/file first!");
      return;
    }

    setIsGenerating(true);
    setSavedSuccess(false);

    let payloadNotes = notes.trim();
    let attachmentPayload = undefined;

    if (flashcardFile) {
      if (flashcardFile.isBinary) {
        attachmentPayload = {
          name: flashcardFile.name,
          mimeType: flashcardFile.mimeType,
          data: flashcardFile.base64Data
        };
      } else {
        const fileSnippet = (flashcardFile.content || '').slice(0, 12000);
        payloadNotes = payloadNotes
          ? `${payloadNotes}\n\n[Document: ${flashcardFile.name}]\n${fileSnippet}`
          : `[Document: ${flashcardFile.name}]\n${fileSnippet}`;
      }
    }

    try {
      const response = await api.post('/ai/flashcards/generate', {
        notes: payloadNotes,
        ...(attachmentPayload ? { attachment: attachmentPayload } : {})
      });
      const cards = Array.isArray(response.data) ? response.data : (response.data?.data || []);
      setGeneratedCards(cards.map((c, idx) => ({
        ...c,
        id: c.id || c._id || Date.now() + idx,
        question: c.question || c.q || '',
        answer: c.answer || c.a || '',
        deck: c.deck || 'AI Generated'
      })));
    } catch (err) {
      console.error('Failed to generate flashcards from API:', err);
      alert(err.response?.data?.message || 'Failed to generate flashcards. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToFlashcards = async () => {
    if (generatedCards.length === 0) return;
    const formattedForDB = generatedCards.map(c => ({
      ...(typeof c.id === 'string' && /^[a-fA-F0-9]{24}$/.test(c.id) ? { id: c.id } : {}),
      deck: c.deck || "AI Generated",
      question: c.question || c.q,
      answer: c.answer || c.a
    }));

    try {
      await api.post('/flashcards', formattedForDB);
      window.dispatchEvent(new Event('flashcards-updated'));
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save flashcards via API:', err);
      alert(err.response?.data?.message || 'Failed to save flashcards. Please try again.');
    }
  };

  const handleAddMore = () => {
    handleGenerate();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    readUploadedStudyFile(file, setAttachedFile);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFlashcardFileChange = (e) => {
    const file = e.target.files?.[0];
    readUploadedStudyFile(file, setFlashcardFile);
    if (flashcardFileInputRef.current) flashcardFileInputRef.current.value = '';
  };

  const handleFlashcardDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    readUploadedStudyFile(file, setFlashcardFile);
  };

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    if ((!chatInput.trim() && !attachedFile) || isChatLoading) return;

    const fileToSend = attachedFile;
    let displayMessage = chatInput.trim();
    let apiPromptContent = chatInput.trim();
    let attachmentPayload = undefined;

    if (fileToSend) {
      if (fileToSend.isBinary) {
        apiPromptContent = displayMessage || `Please read and analyze the attached file (${fileToSend.name}).`;
        attachmentPayload = {
          name: fileToSend.name,
          mimeType: fileToSend.mimeType,
          data: fileToSend.base64Data
        };
      } else {
        const fileSnippet = (fileToSend.content || '').slice(0, 12000);
        apiPromptContent = `${displayMessage || 'Please analyze this document:'}\n\n[Document: ${fileToSend.name}]\n${fileSnippet}`;
      }
      displayMessage = displayMessage ? `${displayMessage} [Attached: ${fileToSend.name}]` : `Analyzed document: ${fileToSend.name}`;
      setAttachedFile(null);
    }

    const userMessage = { role: 'user', content: displayMessage };
    const nextMessages = [...chatMessages, userMessage];
    setChatMessages(nextMessages);
    setChatInput('');
    setIsChatLoading(true);

    setTimeout(() => {
      if (chatWindowRef.current) chatWindowRef.current.scrollTop = chatWindowRef.current.scrollHeight;
    }, 50);

    try {
      // Backend expects: { messages: [{role, content}], sessionId, intent, attachment }
      const filteredMsgs = nextMessages.filter(m => m.role === 'user' || m.role === 'assistant');
      const payloadMessages = filteredMsgs.map((m, idx) => {
        if (idx === filteredMsgs.length - 1 && m.role === 'user') {
          return { role: m.role, content: apiPromptContent };
        }
        return { role: m.role, content: m.content };
      });

      const isMongoId = activeSessionId && typeof activeSessionId === 'string' && activeSessionId.length === 24;

      const response = await api.post('/ai/chat', {
        messages: payloadMessages,
        sessionId: isMongoId ? activeSessionId : undefined,
        intent: 'chat',
        ...(attachmentPayload ? { attachment: attachmentPayload } : {})
      });

      const replyData = response.data?.reply;
      const replyContent = typeof replyData === 'object' 
        ? replyData.content 
        : (response.data?.reply || response.data?.content || 'I received your message.');

      setChatMessages(prev => [...prev, { role: 'assistant', content: replyContent }]);

      // Update sessionId if returned from backend
      if (response.data?.sessionId) {
        const returnedId = response.data.sessionId;
        if (activeSessionId !== returnedId) {
          setActiveSessionId(returnedId);
          try {
            const sRes = await api.get('/ai/sessions');
            const list = Array.isArray(sRes.data) ? sRes.data : (sRes.data?.data || []);
            setSessions(list.map(s => ({ ...s, id: s._id || s.id })));
          } catch (e) {
            console.warn('Could not refresh sessions list', e);
          }
        }
      }
    } catch (err) {
      console.warn('AI chat API failed.', err);
      const errMsg = err.response?.data?.message || 'Sorry, I could not connect to the AI service right now. Please try again.';
      setChatMessages(prev => [...prev, { role: 'assistant', content: errMsg }]);
    } finally {
      setIsChatLoading(false);
      setTimeout(() => {
        if (chatWindowRef.current) chatWindowRef.current.scrollTop = chatWindowRef.current.scrollHeight;
      }, 50);
    }
  };

  const handleFileUpload = () => {
    fileInputRef.current?.click();
  };

  const handleDeleteSession = async (sessionId, e) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this chat session?")) return;

    try {
      await api.delete(`/ai/sessions/${sessionId}`);
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setChatMessages([{ role: 'assistant', content: 'Chat session deleted. Start a new chat!' }]);
      }
    } catch (err) {
      console.warn('Failed to delete session via API. Deleting locally.', err);
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setChatMessages([{ role: 'assistant', content: 'Chat session deleted. Start a new chat!' }]);
      }
    }
  };

  const handleClearCurrentChat = async () => {
    if (!window.confirm("Are you sure you want to clear this conversation?")) return;

    if (activeSessionId && activeSessionId.length === 24) {
      try {
        await api.delete(`/ai/sessions/${activeSessionId}`);
        setSessions(prev => prev.filter(s => s.id !== activeSessionId));
      } catch (err) {
        console.warn('Could not delete session on backend', err);
      }
    }
    setActiveSessionId(null);
    setChatMessages([{ role: 'assistant', content: 'Hi there! I am your AI Study Assistant. Ask me anything!' }]);
  };

  const handleNewChat = async () => {
    try {
      const res = await api.post('/ai/sessions', { title: 'New Conversation' });
      const newSession = res.data?.data || res.data;
      const sId = newSession._id || newSession.id;
      const session = { ...newSession, id: sId, title: newSession.title || 'New Conversation', updatedAt: new Date().toISOString() };
      setSessions(prev => [session, ...prev.filter(s => s.id !== sId)]);
      setActiveSessionId(sId);
    } catch (err) {
      console.warn('Could not create new session on backend', err);
      setActiveSessionId(null);
    }
    setChatMessages([{ role: 'assistant', content: 'Hi there! I am your AI Study Assistant. Ask me anything!' }]);
  };

  const handleSelectSession = async (id) => {
    setActiveSessionId(id);
    try {
      const res = await api.get(`/ai/sessions/${id}`);
      const sess = res.data?.data || res.data;
      const msgs = sess?.messages || [];
      setChatMessages(msgs.length > 0 ? msgs : [{ role: 'assistant', content: 'Continue your conversation here.' }]);
    } catch {
      setChatMessages([{ role: 'assistant', content: 'Continue your conversation here.' }]);
    }
  };

  const formatGroupLabel = (dateStr) => {
    if (!dateStr) return 'Recent';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'Recent';
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays <= 7) return 'Previous 7 Days';
    return 'Older';
  };

  // Group sessions by date
  const groupedSessions = sessions.reduce((acc, session) => {
    const group = formatGroupLabel(session.updatedAt);
    if (!acc[group]) acc[group] = [];
    acc[group].push(session);
    return acc;
  }, {});

  return (
    <div className="dashboard-layout"> <Sidebar /> <div className="main-content"> <Header /> <div className="page-content ai-workspace">
          
          {/* Top Tabs */}
          <div className="ai-tabs-container"> <button 
              className={`ai-tab-btn ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveTab('chat')}
            >
              <MessageSquare size={16} /> AI Chat
            </button> <button 
              className={`ai-tab-btn ${activeTab === 'flashcards' ? 'active' : ''}`}
              onClick={() => setActiveTab('flashcards')}
            >
              <ClipboardList size={16} /> Flashcard Generator
            </button> </div>

          {activeTab === 'chat' && (
            <div className="ai-chat-layout">
              {isMobileSidebarOpen && (
                <button
                  type="button"
                  className="ai-sidebar-backdrop"
                  aria-label="Close chat history"
                  onClick={() => setIsMobileSidebarOpen(false)}
                />
              )}
              {/* Sidebar: Chat History */}
              <div id="ai-chat-history" className={`ai-chat-sidebar ${isMobileSidebarOpen ? 'open' : ''}`}> <div className="ai-chat-sidebar-mobile-header"> <span className="ai-chat-sidebar-mobile-title">Chat history</span> <button className="ai-chat-close-sidebar" aria-label="Close chat history" onClick={() => setIsMobileSidebarOpen(false)}><X size={18} aria-hidden="true" /></button> </div> <button className="ai-new-chat-btn" onClick={() => { handleNewChat(); setIsMobileSidebarOpen(false); }}> <Plus size={18} />
                  New Chat
                </button> <div className="ai-chat-history-list">
                  {Object.keys(groupedSessions).map(group => (
                    <div key={group} className="ai-chat-history-group"> <div className="ai-history-label">{group}</div>
                      {groupedSessions[group].map(session => (
                        <div 
                          key={session.id} 
                          className={`ai-history-item-row ${activeSessionId === session.id ? 'active' : ''}`}
                        > <button 
                            className="ai-history-item"
                            onClick={() => { handleSelectSession(session.id); setIsMobileSidebarOpen(false); }}
                          > <MessageSquare size={18} /> <span className="ai-history-item-text">{session.title}</span> </button> <button 
                            className="ai-history-del-btn" 
                            title="Delete this chat"
                            onClick={(e) => handleDeleteSession(session.id, e)}
                          >
                            <X size={16} />
                          </button> </div>
                      ))}
                    </div>
                  ))}
                  {Object.keys(groupedSessions).length === 0 && (
                    <div className="ai-chat-history-empty">
                      No conversations yet. Start a new chat to see it here.
                    </div>
                  )}
                </div> </div>

              {/* Main Chat Area */}
              <div className="ai-main-chat"> <div className="ai-chat-header-bar"> <div className="ai-chat-header-info"> <button className="ai-mobile-menu-btn" aria-label="Open chat history" aria-expanded={isMobileSidebarOpen} aria-controls="ai-chat-history" onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}> <Menu size={18} /> </button> <span className="ai-chat-header-title">CampusMatrix AI Study Assistant</span> </div> <div className="ai-chat-header-actions"> <button
                    type="button"
                    className="ai-mobile-new-chat-btn"
                    onClick={handleNewChat}
                    title="New Chat"
                    aria-label="Start a new chat"
                  >
                    <Plus size={16} /> <span className="ai-mobile-new-chat-label">New</span>
                  </button> <button 
                    className="ai-clear-chat-btn" 
                    onClick={handleClearCurrentChat}
                    title="Delete and clear current chat"
                  >
                    <Trash2 size={16} /> Clear Chat
                  </button> </div> </div> <div className="ai-chat-messages-full" ref={chatWindowRef}>
                  {chatMessages.map((msg, idx) => (
                    <div key={idx} className={`ai-full-msg ${msg.role === 'user' ? 'msg-user-full' : 'msg-ai-full'}`}> <div className="ai-full-avatar">
                        {msg.role === 'assistant' ? <Bot size={18} /> : <User size={16} />}
                      </div> <div className="ai-full-bubble">
                        {msg.role === 'assistant' ? (
                          <MarkdownRenderer content={msg.content} />
                        ) : (
                          <span style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</span>
                        )}
                      </div> </div>
                  ))}
                  {isChatLoading && (
                    <div className="ai-full-msg msg-ai-full"> <div className="ai-full-avatar"><Bot size={18} /></div> <div className="ai-full-bubble" style={{ opacity: 0.6 }}>Thinking...</div> </div>
                  )}
                </div> <div className="ai-chat-input-wrapper">
                  {attachedFile && (
                    <div className="ai-attachment-badge"> <span><FileText size={16} /> {attachedFile.name} ({attachedFile.size})</span> <button 
                        type="button" 
                        className="ai-attachment-remove" 
                        onClick={() => setAttachedFile(null)}
                        title="Remove attached file"
                      >
                        <X size={16} />
                      </button> </div>
                  )}
                  <form className="ai-chat-bar-full" onSubmit={handleChatSubmit}> <input 
                      type="text" 
                      className="ai-chat-textarea-full"
                      placeholder="Ask your AI study assistant anything..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                    /> <div className="ai-chat-actions"> <input 
                        type="file" 
                        ref={fileInputRef} 
                        style={{ display: 'none' }} 
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.json,.csv,.js,.jsx,.py,.html,.css"
                        onChange={handleFileChange}
                      /> <button type="button" className="ai-upload-btn" onClick={handleFileUpload} title="Attach File / Notes">
                        <Paperclip size={18} aria-label="Attach file" />
                      </button> <button type="submit" className="ai-send-btn" title="Send Message" disabled={isChatLoading}>
                        {isChatLoading ? <Loader2 size={18} className="ai-spinner" aria-hidden="true" /> : (
                          <Send size={18} />
                        )}
                      </button> </div> </form> </div> </div> </div>
          )}

          {activeTab === 'flashcards' && (
            <div className="ai-split-panels">
              {/* Left Panel: Notes Input & PDF Upload */}
              <div
                className="ai-panel"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleFlashcardDrop}
              > <div className="ai-panel-header"> <div> <h2 className="ai-panel-title">Paste Your Notes</h2> <p className="ai-panel-subtitle">Convert your lectures, PDFs, or book excerpts into structured study material.</p> </div> <div className="ai-flashcard-upload-wrap"> <input
                      type="file"
                      ref={flashcardFileInputRef}
                      style={{ display: 'none' }}
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.json,.csv"
                      onChange={handleFlashcardFileChange}
                    /> <button
                      type="button"
                      className="ai-flashcard-upload-btn"
                      onClick={() => flashcardFileInputRef.current?.click()}
                      title="Upload PDF, Image, or Text file"
                    >
                      <FileText size={16} /> Upload PDF / File
                    </button> </div> </div>

                {flashcardFile && (
                  <div className="ai-attachment-badge" style={{ marginBottom: '12px' }}> <span><FileText size={16} /> {flashcardFile.name} ({flashcardFile.size})</span> <button
                      type="button"
                      className="ai-attachment-remove"
                      onClick={() => setFlashcardFile(null)}
                      title="Remove uploaded file"
                    >
                      <X size={16} />
                    </button> </div>
                )}

                <textarea 
                  className="ai-textarea"
                  placeholder={
                    flashcardFile
                      ? "Optional: Add extra instructions or focus topics for this PDF/file..."
                      : "Paste your lecture notes or textbook excerpts here, or click 'Upload PDF / File' above..."
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                /> <button className="ai-generate-btn" onClick={handleGenerate} disabled={isGenerating}>
                  {isGenerating ? "Generating..." : <><span></span> Generate Flashcards</>}
                </button> </div>

              {/* Right Panel: Output */}
              <div className="ai-panel"> <div className="ai-panel-header"> <div> <h2 className="ai-panel-title">AI-Generated Flashcards</h2> </div> <button className="ai-icon-btn" onClick={() => setIsShareModalOpen(true)} title="Share" aria-label="Share flashcards"> <Share2 size={18} /> </button> </div> <div className="ai-cards-container">
                  {generatedCards.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#B2BEC3', marginTop: '50px' }}>
                      Your generated flashcards will appear here.
                    </div>
                  ) : (
                    <>
                      {generatedCards.map((card, index) => (
                        <div className="ai-gen-card" key={card.id}> <div className="ai-gen-card-label">QUESTION {String(index + 1).padStart(2, '0')}</div> <h3 className="ai-gen-card-text">{card.question || card.q}</h3> </div>
                      ))}
                      
                      <button className="ai-add-more-btn" onClick={handleAddMore}> <Sparkles size={20} aria-hidden="true" />
                        Click generate to create more cards
                      </button> <button 
                        className="ai-save-btn"
                        onClick={handleSaveToFlashcards}
                        style={savedSuccess ? { background: '#52C41A' } : {}}
                      >
                        {savedSuccess ? <><Check size={16} /> Saved to Smart Flashcards!</> : <><Save size={16} /> Save to Smart Flashcards</>}
                      </button> </>
                  )}
                </div> </div> </div>
          )}

        </div> </div> <ShareModal isOpen={isShareModalOpen} onClose={() => setIsShareModalOpen(false)} /> </div>
  );
}

export default AIAssistantPage;