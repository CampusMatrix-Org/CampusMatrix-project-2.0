import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import '../dashboard/Modal.css'; // Reusing existing modal styles

function FlashcardModal({ isOpen, onClose, editData, onSaved }) {
  const [formData, setFormData] = useState({
    deck: 'Algorithms',
    question: '',
    answer: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isEditMode = !!editData;

  // Pre-fill data if editing
  useEffect(() => {
    if (editData) {
      setFormData({
        deck: editData.deck || editData.subject || 'Algorithms',
        question: editData.question || '',
        answer: editData.answer || ''
      });
    } else {
      setFormData({ deck: 'Algorithms', question: '', answer: '' });
    }
    setError('');
  }, [editData, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (isEditMode) {
        const id = editData.id || editData._id;
        await api.put(`/flashcards/${id}`, {
          question: formData.question,
          answer: formData.answer,
          deck: formData.deck
        });
      } else {
        await api.post('/flashcards', {
          question: formData.question,
          answer: formData.answer,
          deck: formData.deck
        });
      }
      if (onSaved) onSaved();
      window.dispatchEvent(new Event('storage'));
      onClose();
    } catch (err) {
      console.error('Failed to save flashcard:', err);
      setError(err.response?.data?.message || 'Failed to save flashcard. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ width: '500px' }}>
        <button className="modal-close" onClick={onClose}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
        
        <div className="modal-header">
          <h2>{isEditMode ? 'Edit Flashcard' : 'Create Flashcard'}</h2>
          <p>{isEditMode ? 'Update content for your active recall sessions' : 'Create your own flashcards'}</p>
        </div>

        {error && (
          <div style={{ background: '#FFF0F0', border: '1px solid #FFC9C9', color: '#D63031', padding: '10px 14px', borderRadius: '10px', marginBottom: '14px', fontSize: '0.9rem' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Study Deck</label>
            <input 
              type="text"
              name="deck" 
              value={formData.deck} 
              onChange={handleChange} 
              placeholder="e.g. Algorithms, Database Systems, General"
              style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #EAEAEA' }}
              required
            />
          </div>
          
          <div className="form-group">
            <label>Front (Question)</label>
            <textarea 
              name="question"
              rows="3"
              value={formData.question}
              onChange={handleChange}
              style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #EAEAEA', resize: 'none' }}
              required 
            />
          </div>

          <div className="form-group">
            <label>Back (Answer)</label>
            <textarea 
              name="answer"
              rows="4"
              value={formData.answer}
              onChange={handleChange}
              style={{ width: '100%', padding: '12px', borderRadius: '12px', border: '1px solid #EAEAEA', resize: 'none' }}
              required 
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
            <button type="button" className="btn outline-btn" onClick={onClose} style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={loading} style={{ flex: 1 }}>
              {loading ? 'Saving...' : (isEditMode ? 'Save Changes' : 'Create')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default FlashcardModal;