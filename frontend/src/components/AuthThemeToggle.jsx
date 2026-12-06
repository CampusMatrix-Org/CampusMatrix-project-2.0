import React from 'react';
import { useLocation } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';

function AuthThemeToggle() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const adminTheme = useTheme() || {};
  const userTheme = useSettings() || {};
  const isDarkMode = isAdminRoute ? adminTheme.isDarkMode : userTheme.isDarkMode;

  const toggleTheme = () => {
    if (isAdminRoute) {
      adminTheme.toggleTheme?.();
    } else {
      userTheme.setIsDarkMode?.(!userTheme.isDarkMode);
    }
  };

  return (
    <button
      type="button"
      className="auth-theme-toggle"
      title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggleTheme}
    >
      {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export default AuthThemeToggle;
