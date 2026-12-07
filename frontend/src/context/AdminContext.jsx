/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const AdminContext = createContext();

const emptyAdminData = {
  fullName: '',
  email: '',
  role: 'Admin',
  bio: '',
  profilePhoto: null,
  isSuperAdmin: false,
  adminApprovalStatus: 'approved'
};

export const AdminProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const [adminData, setAdminData] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (authLoading || !user || user.role !== 'Admin') {
      return;
    }

    let cancelled = false;
    const fetchAdminData = async () => {
      try {
        const response = await api.get('/admin/profile');
        const data = response.data?.data || response.data;
        if (!cancelled && data) {
          setAdminData({
            ...data,
            profilePhoto: data.avatar || data.profilePhoto || null,
            isSuperAdmin: !!data.isSuperAdmin,
            adminApprovalStatus: data.adminApprovalStatus || 'approved'
          });
        }
      } catch (error) {
        console.warn('Failed to fetch admin profile:', error);
      }
    };
    fetchAdminData();
    return () => { cancelled = true; };
  }, [user, authLoading]);

  const updateAdminData = async (newData) => {
    const payload = {
      ...newData,
      avatar: newData.profilePhoto ?? newData.avatar ?? ''
    };
    const response = await api.put('/admin/profile', payload);
    const saved = response.data?.data || payload;
    setAdminData(prev => ({
      ...(prev || {}),
      ...newData,
      ...saved,
      profilePhoto: saved.avatar || newData.profilePhoto || null
    }));
  };

  const currentAdminData = user?.role === 'Admin'
    ? (adminData || {
        fullName: user.fullName || '',
        email: user.email || '',
        role: user.role || 'Admin',
        bio: user.bio || '',
        profilePhoto: user.avatar || null,
        isSuperAdmin: false,
        adminApprovalStatus: 'approved'
      })
    : emptyAdminData;

  return (
    <AdminContext.Provider value={{ adminData: currentAdminData, updateAdminData, isMobileMenuOpen, setIsMobileMenuOpen }}>
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => useContext(AdminContext);
