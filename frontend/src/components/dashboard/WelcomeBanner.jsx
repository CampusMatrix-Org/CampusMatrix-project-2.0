import React, { useState, useEffect } from 'react';
import { Hand } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

function WelcomeBanner() {
  const navigate = useNavigate();
  const { t, language } = useSettings();
  const { user } = useAuth();
  const [stats, setStats] = useState({ pendingAssignments: 0, gpa: null });

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fetchStats = async () => {
      try {
        const response = await api.get('/dashboard/me');
        if (!cancelled && response.data) {
          setStats({
            pendingAssignments: typeof response.data.pendingAssignments === 'number' ? response.data.pendingAssignments : 0,
            gpa: typeof response.data.gpa === 'number' && response.data.gpa > 0 ? response.data.gpa : null
          });
        }
      } catch (err) {
        console.warn('Failed to fetch dashboard stats. Using fallback.', err);
      }
    };
    fetchStats();
    return () => { cancelled = true; };
  }, [user]);

  const displayName = user?.fullName || 'Student';
  const welcomeTitle = language === 'si'
    ? `නැවත සාදරයෙන් පිළිගනිමු, ${displayName}!`
    : language === 'ta'
    ? `மீண்டும் வருக, ${displayName}!`
    : `Welcome back, ${displayName}!`;

  return (
    <div className="welcome-banner"> <div className="banner-content"> <h2>{welcomeTitle} <Hand size={26} aria-hidden="true" style={{ verticalAlign: 'middle', marginLeft: '6px' }} /></h2> <p>
          {t('welcomeSubtitle1')}
          <strong>{stats.pendingAssignments}{t('welcomeSubtitle2')}</strong>
          {t('welcomeSubtitle3')}
          {stats.gpa !== null && (
            <> <br />
              {t('welcomeGpa')}<strong>{stats.gpa}</strong>{t('welcomeGpaEnd')}
            </>
          )}
        </p> <div className="banner-buttons"> <button className="btn primary-btn btn-white" onClick={() => navigate('/exam-countdown')}>{t('viewExamSchedule')}</button> <button className="btn secondary-btn btn-outline-white" onClick={() => navigate('/personal-library')}>{t('courseMaterials')}</button> </div> </div> </div>
  );
}
export default WelcomeBanner;