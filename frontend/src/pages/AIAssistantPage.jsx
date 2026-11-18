import React, { useState, useEffect } from 'react';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import ShareModal from '../components/ai-assistant/ShareModal';
import api from '../services/api';
import '../components/ai-assistant/AIAssistant.css';
import './DashboardPage.css';

function AIAssistantPage() {
  const [activeTab, setActiveTab] = useState('chat');

  // --- Flashcard Generator State ---
  const [notes, setNotes] = useState('');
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

  // Fetch sessions from backend on mount
  useEffect(() => {
    const fetchSessions = async () => {
      try {
        const res = await api.get('/ai/sessions');
        const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        if (list.length > 0) {
          const formatted = list.map(s => ({ ...s, id: s._id || s.id }));
          setSessions(formatted);
          setActiveSessionId(formatted[0].id);
          try {
            const sessRes = await api.get(`/ai/sessions/${formatted[0].id}`);
            const sessData = sessRes.data?.data || sessRes.data;
            if (sessData?.messages && sessData.messages.length > 0) {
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
  }, []);

  // --- Handlers ---

  const handleGenerate = async () => {
    if (!notes.trim()) {
      alert("Please paste some notes first!");
      return;
    }
    
    setIsGenerating(true);
    setSavedSuccess(false);
    
    try {
      const response = await api.post('/ai/flashcards/generate', { notes });
      setGeneratedCards(response.data || []);
      setIsGenerating(false);
    } catch (err) {
      console.warn('Failed to generate flashcards from API. Using fallback simulation.', err);
      setTimeout(() => {
        const newCards = [
          { id: Date.now(), q: "What are the three main components of a neural network?", a: "Input layer, Hidden layers, and Output layer." },
          { id: Date.now() + 1, q: "Explain 'Backpropagation' in simple terms.", a: "It is the process of moving backward through the network to calculate errors and update weights." }
        ];
        setGeneratedCards(newCards);
        setIsGenerating(false);
      }, 1500);
    }
  };

  const handleSaveToFlashcards = async () => {
    if (generatedCards.length === 0) return;
    const formattedForDB = generatedCards.map(c => ({
      id: c.id, deck: "AI Generated", question: c.q, answer: c.a 
    }));

    try {
      await api.post('/flashcards', formattedForDB);
    } catch (err) {
      console.warn('Failed to save flashcards via API. Saving to localStorage as fallback.', err);
      const existingCards = JSON.parse(localStorage.getItem('campusMatrixFlashcards')) || [];
      const merged = [...existingCards, ...formattedForDB];
      localStorage.setItem('campusMatrixFlashcards', JSON.stringify(merged));
    }

    window.dispatchEvent(new Event('storage'));
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleAddMore = () => {
    const extraCard = { id: Date.now(), q: "What is an Activation Function?", a: "A mathematical 'gate' that determines whether a neuron should be activated or not." };
    setGeneratedCards([...generatedCards, extraCard]);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setAttachedFile({
        name: file.name,
        size: (file.size / 1024).toFixed(1) + ' KB',
        content: event.target.result
      });
    };
    reader.onerror = () => {
      alert("Failed to read file contents.");
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleChatSubmit = async (e) => {
    e.preventDefault();
    if ((!chatInput.trim() && !attachedFile) || isChatLoading) return;

    let displayMessage = chatInput.trim();
    let apiPromptContent = chatInput.trim();

    if (attachedFile) {
      const fileSnippet = attachedFile.content.slice(0, 3000);
      apiPromptContent = `${displayMessage || 'Please analyze this document:'}\n\n[Document: ${attachedFile.name}]\n${fileSnippet}`;
      displayMessage = displayMessage ? `${displayMessage} 📄 [Attached: ${attachedFile.name}]` : `📄 Analyzed document: ${attachedFile.name}`;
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
      // Backend expects: { messages: [{role, content}], sessionId, intent }
      const payloadMessages = nextMessages
        .filter(m => m.role === 'user' || m.role === 'assistant')
        .map((m, idx) => {
          // If it's the last user message, send with attached file content
          if (idx === nextMessages.length - 1 && m.role === 'user') {
            return { role: m.role, content: apiPromptContent };
          }
          return { role: m.role, content: m.content };
        });

      const isMongoId = activeSessionId && typeof activeSessionId === 'string' && activeSessionId.length === 24;

      const response = await api.post('/ai/chat', {
        messages: payloadMessages,
        sessionId: isMongoId ? activeSessionId : undefined,
        intent: 'chat'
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
    <div className="dashboard-layout">
      <Sidebar />
      
      <div className="main-content">
        <Header />
        
        <div className="page-content ai-workspace">
          
          {/* Top Tabs */}
          <div className="ai-tabs-container">
            <button 
              className={`ai-tab-btn ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveTab('chat')}
            >
              💬 AI Chat
            </button>
            <button 
              className={`ai-tab-btn ${activeTab === 'flashcards' ? 'active' : ''}`}
              onClick={() => setActiveTab('flashcards')}
            >
              📇 Flashcard Generator
            </button>
          </div>

          {activeTab === 'chat' && (
            <div className="ai-chat-layout">
              {/* Sidebar: Chat History */}
              <div className={`ai-chat-sidebar ${isMobileSidebarOpen ? 'open' : ''}`}>
                <div className="ai-chat-sidebar-mobile-header" style={{ display: 'none' }}>
                  <button className="ai-chat-close-sidebar" onClick={() => setIsMobileSidebarOpen(false)}>×</button>
                </div>
                <button className="ai-new-chat-btn" onClick={() => { handleNewChat(); setIsMobileSidebarOpen(false); }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                  New Chat
                </button>
                
                <div className="ai-chat-history-list">
                  {Object.keys(groupedSessions).map(group => (
                    <div key={group} className="ai-chat-history-group">
                      <div className="ai-history-label">{group}</div>
                      {groupedSessions[group].map(session => (
                        <div 
                          key={session.id} 
                          className={`ai-history-item-row ${activeSessionId === session.id ? 'active' : ''}`}
                        >
                          <button 
                            className="ai-history-item"
                            onClick={() => { handleSelectSession(session.id); setIsMobileSidebarOpen(false); }}
                          >
                            <svg className="ai-history-item-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                            <span className="ai-history-item-text">{session.title}</span>
                          </button>
                          <button 
                            className="ai-history-del-btn" 
                            title="Delete this chat"
                            onClick={(e) => handleDeleteSession(session.id, e)}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              {/* Main Chat Area */}
              <div className="ai-main-chat">
                <div className="ai-chat-header-bar">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button className="ai-mobile-menu-btn" onClick={() => setIsMobileSidebarOpen(true)}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
                    </button>
                    <span className="ai-chat-header-title">CampusMatrix AI Study Assistant</span>
                  </div>
                  <button 
                    className="ai-clear-chat-btn" 
                    onClick={handleClearCurrentChat}
                    title="Delete and clear current chat"
                  >
                    🗑️ Clear Chat
                  </button>
                </div>
                
                <div className="ai-chat-messages-full" ref={chatWindowRef}>
                  {chatMessages.map((msg, idx) => (
                    <div key={idx} className={`ai-full-msg ${msg.role === 'user' ? 'msg-user-full' : 'msg-ai-full'}`}>
                      <div className="ai-full-avatar">
                        {msg.role === 'assistant' ? '🤖' : '👤'}
                      </div>
                      <div className="ai-full-bubble">{msg.content}</div>
                    </div>
                  ))}
                  {isChatLoading && (
                    <div className="ai-full-msg msg-ai-full">
                      <div className="ai-full-avatar">🤖</div>
                      <div className="ai-full-bubble" style={{ opacity: 0.6 }}>Thinking...</div>
                    </div>
                  )}
                </div>

                <div className="ai-chat-input-wrapper">
                  {attachedFile && (
                    <div className="ai-attachment-badge">
                      <span>📄 {attachedFile.name} ({attachedFile.size})</span>
                      <button 
                        type="button" 
                        className="ai-attachment-remove" 
                        onClick={() => setAttachedFile(null)}
                        title="Remove attached file"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                  <form className="ai-chat-bar-full" onSubmit={handleChatSubmit}>
                    <input 
                      type="text" 
                      className="ai-chat-textarea-full"
                      placeholder="Ask AI anything, or attach notes/files..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                    />
                    <div className="ai-chat-actions">
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        style={{ display: 'none' }} 
                        accept=".txt,.pdf,.doc,.docx,.md,.json,.csv,.js,.jsx,.py,.html,.css"
                        onChange={handleFileChange}
                      />
                      <button type="button" className="ai-upload-btn" onClick={handleFileUpload} title="Attach File / Notes">
                        📎
                      </button>
                      <button type="submit" className="ai-send-btn" title="Send Message" disabled={isChatLoading}>
                        {isChatLoading ? '⏳' : (
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'flashcards' && (
            <div className="ai-split-panels">
              {/* Left Panel: Notes Input */}
              <div className="ai-panel">
                <div className="ai-panel-header">
                  <div>
                    <h2 className="ai-panel-title">Paste Your Notes</h2>
                    <p className="ai-panel-subtitle">Convert your lectures or book excerpts into structured study material.</p>
                  </div>
                </div>
                <textarea 
                  className="ai-textarea"
                  placeholder="Paste your lecture notes or textbook excerpts here to generate study materials..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <button className="ai-generate-btn" onClick={handleGenerate} disabled={isGenerating}>
                  {isGenerating ? "Generating..." : <><span>✨</span> Generate Flashcards</>}
                </button>
              </div>

              {/* Right Panel: Output */}
              <div className="ai-panel">
                <div className="ai-panel-header">
                  <div>
                    <h2 className="ai-panel-title">AI-Generated Flashcards</h2>
                  </div>
                  <button className="ai-icon-btn" onClick={() => setIsShareModalOpen(true)} title="Share">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                  </button>
                </div>

                <div className="ai-cards-container">
                  {generatedCards.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#B2BEC3', marginTop: '50px' }}>
                      Your generated flashcards will appear here.
                    </div>
                  ) : (
                    <>
                      {generatedCards.map((card, index) => (
                        <div className="ai-gen-card" key={card.id}>
                          <div className="ai-gen-card-label">QUESTION {String(index + 1).padStart(2, '0')}</div>
                          <h3 className="ai-gen-card-text">{card.q}</h3>
                        </div>
                      ))}
                      
                      <button className="ai-add-more-btn" onClick={handleAddMore}>
                        <span style={{ fontSize: '1.5rem', fontWeight: '400' }}>+</span>
                        Click generate to create more cards
                      </button>

                      <button 
                        className="ai-save-btn"
                        onClick={handleSaveToFlashcards}
                        style={savedSuccess ? { background: '#52C41A' } : {}}
                      >
                        {savedSuccess ? '✅ Saved to Smart Flashcards!' : '💾 Save to Smart Flashcards'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      <ShareModal isOpen={isShareModalOpen} onClose={() => setIsShareModalOpen(false)} />
    </div>
  );
}

export default AIAssistantPage;