import React, { useState } from 'react';
import { X, Lock } from 'lucide-react';
import { FaWhatsapp, FaXTwitter, FaLinkedinIn, FaEnvelope } from 'react-icons/fa6';
import './AIAssistant.css';

function ShareModal({ isOpen, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const shareUrl = typeof window !== 'undefined' ? window.location.href : 'https://campusmatrix.app';
  const shareText = 'Check out my CampusMatrix study workspace';
  const encodedText = encodeURIComponent(shareText);
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedBody = encodeURIComponent(`${shareText}\n${shareUrl}`);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        // Fallback for browsers without the async clipboard API.
        const input = document.createElement('textarea');
        input.value = shareUrl;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // If copying is blocked, the link is still visible and selectable.
    }
  };

  return (
    <div className="share-modal-overlay" onClick={onClose}> <div className="share-modal" onClick={(e) => e.stopPropagation()}> <button className="share-close" onClick={onClose} aria-label="Close share dialog"><X size={18} /></button> <h2 className="share-title">Share with your team</h2> <p className="share-subtitle">Share via social</p> <div className="social-icons">
          <a className="social-icon-wrapper" href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`} target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp"> <div className="social-circle"><FaWhatsapp size={22} /></div> <span className="social-label">WhatsApp</span> </a>
          <a className="social-icon-wrapper" href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`} target="_blank" rel="noopener noreferrer" aria-label="Share on X"> <div className="social-circle"><FaXTwitter size={22} /></div> <span className="social-label">Twitter</span> </a>
          <a className="social-icon-wrapper" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`} target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn"> <div className="social-circle"><FaLinkedinIn size={22} /></div> <span className="social-label">LinkedIn</span> </a>
          <a className="social-icon-wrapper" href={`mailto:?subject=${encodeURIComponent('CampusMatrix study workspace')}&body=${encodedBody}`} aria-label="Share by email"> <div className="social-circle"><FaEnvelope size={22} /></div> <span className="social-label">Email</span> </a>
        </div> <div className="link-group"> <label>Direct Link</label> <div className="link-input-wrapper"> <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.target.select()}
            /> <button className="copy-btn" onClick={handleCopy}>
              {copied ? 'Copied!' : 'Copy Link'}
            </button> </div> </div> <div className="secure-badge">
          <Lock size={14} aria-hidden="true" /> CAMPUSMATRIX SECURE SHARE
        </div> </div> </div>
  );
}

export default ShareModal;
