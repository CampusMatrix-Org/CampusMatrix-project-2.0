/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { getStoredDarkMode, setStoredDarkMode, subscribeTheme } from './themeStore';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
  const [isDarkMode, setIsDarkModeState] = useState(getStoredDarkMode);

  // Subscribe to the shared theme store so this provider stays in sync with
  // the student portal (SettingsContext) and other browser tabs.
  useEffect(() => subscribeTheme(setIsDarkModeState), []);

  const toggleTheme = useCallback(() => {
    setStoredDarkMode(!getStoredDarkMode());
  }, []);

  const setIsDarkMode = useCallback((next) => {
    const value = typeof next === 'function' ? next(getStoredDarkMode()) : next;
    setStoredDarkMode(value);
  }, []);

  return (
    <ThemeContext.Provider value={{ isDarkMode, toggleTheme, setIsDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
