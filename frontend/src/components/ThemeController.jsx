import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';

const ThemeController = () => {
  const location = useLocation();
  const { isDarkMode: isAdminDarkMode } = useTheme();
  const { isDarkMode: isUserDarkMode } = useSettings();

  useEffect(() => {
    const isAdminRoute = location.pathname.startsWith('/admin');
    const isDark = isAdminRoute ? isAdminDarkMode : isUserDarkMode;

    // The student portal paints with body.dark-mode, while several admin
    // screens were written against body.dark-theme. Admin routes get BOTH
    // classes so they inherit the exact same dark finish as the student
    // portal plus the admin-specific refinements. Student routes only get
    // dark-mode so admin-only selectors can never leak into them.
    document.body.classList.toggle('dark-mode', isDark);
    document.body.classList.toggle('dark-theme', isAdminRoute && isDark);
  }, [location.pathname, isAdminDarkMode, isUserDarkMode]);

  return null; // This component doesn't render anything
};

export default ThemeController;
