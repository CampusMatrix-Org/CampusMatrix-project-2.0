/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const MaintenanceContext = createContext();

export const MaintenanceProvider = ({ children }) => {
  // Check local storage for initial state to persist across refreshes
  const [isMaintenanceMode, setIsMaintenanceMode] = useState(() => {
    const saved = localStorage.getItem('campusMatrix_maintenance');
    return saved === 'true';
  });

  // Sync with backend database setting on mount
  useEffect(() => {
    let cancelled = false;
    const fetchMaintenanceStatus = async () => {
      try {
        const res = await api.get('/system/maintenance');
        if (!cancelled && typeof res.data?.maintenanceMode === 'boolean') {
          setIsMaintenanceMode(res.data.maintenanceMode);
        }
      } catch (err) {
        console.warn('Could not sync maintenance mode from server:', err);
      }
    };
    fetchMaintenanceStatus();
    return () => { cancelled = true; };
  }, []);

  // Update local storage when state changes
  useEffect(() => {
    localStorage.setItem('campusMatrix_maintenance', isMaintenanceMode);
  }, [isMaintenanceMode]);

  return (
    <MaintenanceContext.Provider value={{ isMaintenanceMode, setIsMaintenanceMode }}>
      {children}
    </MaintenanceContext.Provider>
  );
};

export const useMaintenance = () => useContext(MaintenanceContext);
