/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useState, useContext, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import api from '../services/api';
import { getStoredDarkMode, setStoredDarkMode, subscribeTheme } from './themeStore';
import {
  isDesktopNotificationSupported,
  getDesktopNotificationPermission,
  requestDesktopNotificationPermission,
  showDesktopNotification
} from '../utils/desktopNotifications';

const translations = {
  en: {
    dashboard: "Dashboard", tasks: "Tasks", calendar: "Calendar", studyTools: "Study Tools", aiAssistant: "AI Study Assistant", settings: "Settings", searchPlaceholder: "Search tasks...",
    systemPrefs: "System Preferences", sysDesc: "Configure how you interact with the CampusMatrix platform.", appearance: "Appearance & Experience", darkMode: "Dark Mode", darkDesc: "Switch between light and dark themes", primaryLang: "Primary Language", langDesc: "Set your preferred interface language", notifications: "Notification Settings", emailNotifs: "Email Notifications", emailDesc: "Receive summaries and task alerts via email", desktopAlerts: "Desktop Alerts", desktopDesc: "Show push notifications on your device", reset: "Reset to Defaults", save: "Save Changes", saveSuccess: "Settings saved successfully!",
    welcomeTitle: "Welcome back!", welcomeSubtitle1: "You have ", welcomeSubtitle2: " pending assignments", welcomeSubtitle3: " due within the next 48 hours.", welcomeGpa: "Your semester GPA is currently ", welcomeGpaEnd: " — keep up the great work!", viewExamSchedule: "View Exam Schedule", courseMaterials: "Course Materials",
    todaySchedule: "Today's Schedule", seeFull: "See Full", noEvents: "No events for today!", dragEvent: "(Drag an event to today in the Calendar to see it here)",
    pendingAssignments: "Pending Assignments", addNewTask: "+ Add New Task",
    semesterGoals: "Semester Goals", spring2026: "Spring 2026", currentGpa: "CURRENT GPA", credits: "CREDITS",
    addTaskTitle: "Add New Task", addTaskDesc: "Add details to create a new task.", taskNameLabel: "Task Name", taskNamePlaceholder: "Task Name", descLabel: "Description", descPlaceholder: "Description (e.g., Chapter 4 homework)", eventTypeLabel: "Event Type", eventTypeTask: "Personal Study (Task)", eventTypeExam: "Exam", eventTypeLecture: "Lecture / Class", targetGradeLabel: "Target Grade", priorityLabel: "Priority Level", priorityHigh: "High Priority", priorityMedium: "Medium Priority", priorityLow: "Low Priority", dateLabel: "Date", createTaskBtn: "Create Task", creatingBtn: "Creating...",
    allExams: "All Exams", upcoming: "Upcoming", completed: "Completed", targetGrade: "Target", timeRemaining: "Time Remaining", days: "DAYS", hours: "HOURS", mins: "MINS", secs: "SECS", editBtn: "Edit", deleteBtn: "Delete", studyTip: "Study Tip", studyTipDesc: "Active recall and spaced repetition are your best friends.", studyGroups: "Study Groups", studyGroupsDesc: "Join the active study group for your upcoming exams.", overallProgress: "Overall Progress", overallProgressDesc: "65% of course materials covered.", addExamBtn: "Add New Exam", deleteExamConfirmTitle: "Delete Exam?", deleteExamConfirmDesc: "Are you sure you want to delete this exam? This action cannot be undone.", cancelBtn: "Cancel", deleteConfirmBtn: "Yes, Delete",
    todo: "To Do", inProgress: "In Progress", done: "Done", taskManagerDesc: "Organize your academic tasks efficiently.",
    libraryTitle: "Personal Library", libraryDesc: "All your study materials in one place.", uploadBtn: "Upload Material", folders: "Folders", recentFiles: "Recent Files", size: "Size",
    studyToolsTitle: "Study Tools", studyToolsSubtitle: "Powerful tools to boost your productivity and focus.", focusTimer: "Focus Timer", flashcards: "Smart Flashcards", studyPlan: "Study Plan Generator", academicAnalytics: "Academic Analytics", examCountdown: "Exam Countdown",
    flashcardsDesc: "Spaced-repetition systems that adapt to your specific learning pace.", focusTimerDesc: "Pomodoro techniques and LoFi audio to keep you in the deep work zone.", academicAnalyticsDesc: "Visual feedback on your study patterns and grade projections.", libraryDesc2: "High-end file management for your academic resources.", examCountdownDesc: "Stay ahead with smart, color-coded urgency timers for major exams.", studyPlanDesc: "Transform your course materials into a structured academic schedule tailored to your pace and goals."
  },
  si: {
    dashboard: "උපකරණ පුවරුව", tasks: "කාර්යයන්", calendar: "දින දර්ශනය", studyTools: "අධ්‍යයන මෙවලම්", aiAssistant: "AI අධ්‍යයන සහායක", settings: "සැකසුම්", searchPlaceholder: "කාර්යයන් සොයන්න...",
    systemPrefs: "පද්ධති මනාප", sysDesc: "CampusMatrix වේදිකාව සමඟ ඔබ අන්තර්ක්‍රියා කරන ආකාරය සකසන්න.", appearance: "පෙනුම සහ අත්දැකීම", darkMode: "අඳුරු මාදිලිය", darkDesc: "ආලෝක සහ අඳුරු තේමාවන් අතර මාරු වන්න", primaryLang: "ප්‍රධාන භාෂාව", langDesc: "ඔබ කැමති අතුරුමුහුණත් භාෂාව තෝරන්න", notifications: "දැනුම්දීම් සැකසුම්", emailNotifs: "ඊමේල් දැනුම්දීම්", emailDesc: "ඊමේල් හරහා සාරාංශ සහ කාර්ය ඇඟවීම් ලබන්න", desktopAlerts: "ඩෙස්ක්ටොප් ඇඟවීම්", desktopDesc: "ඔබේ උපාංගයේ push දැනුම්දීම් පෙන්වන්න", reset: "පෙරනිමි වෙත යළි සකසන්න", save: "වෙනස්කම් සුරකින්න", saveSuccess: "සැකසුම් සාර්ථකව සුරකින ලදී!",
    welcomeTitle: "නැවත සාදරයෙන් පිළිගනිමු!", welcomeSubtitle1: "ඔබට ", welcomeSubtitle2: " කාර්යයන් බাকিව ඇත", welcomeSubtitle3: " ඊළඟ පැය 48 තුළ.", welcomeGpa: "ඔබේ වත්මන් GPA ", welcomeGpaEnd: " — දිගටම හොඳින් කරගෙන යන්න!", viewExamSchedule: "විභාග කාලසටහන බලන්න", courseMaterials: "පාඨමාලා ද්‍රව්‍ය",
    todaySchedule: "අද කාලසටහන", seeFull: "සම්පූර්ණයෙන් බලන්න", noEvents: "අද සඳහා සිදුවීම් නැත!", dragEvent: "(දින දර්ශනයෙන් අද දිනයට සිදුවීමක් ඇද දමන්න)",
    pendingAssignments: "බලාපොරොත්තුවෙන් ඇති කාර්යයන්", addNewTask: "+ නව කාර්යයක් එක් කරන්න",
    semesterGoals: "සෙමස්ටර් ඉලක්ක", spring2026: "Spring 2026", currentGpa: "වත්මන් GPA", credits: "ක්‍රෙඩිට්",
    todo: "කළ යුතු", inProgress: "ක්‍රියාත්මක වෙමින්", done: "සම්පූර්ණයි", taskManagerDesc: "ඔබේ අධ්‍යයන කාර්යයන් කාර්යක්ෂමව සංවිධානය කරන්න.",
    libraryTitle: "පුද්ගලික පුස්තකාලය", libraryDesc: "ඔබේ සියලු අධ්‍යයන ද්‍රව්‍ය එකම තැනක.", uploadBtn: "ද්‍රව්‍ය උඩුගත කරන්න", folders: "ෆෝල්ඩර", recentFiles: "මෑත ගොනු", size: "ප්‍රමාණය",
    studyToolsTitle: "අධ්‍යයන මෙවලම්", studyToolsSubtitle: "ඔබේ නිෂ්පාදනශීලීතාව වැඩි කිරීමට බලවත් මෙවලම්.", focusTimer: "අවධාන කාලමාපකය", flashcards: "ස්මාර්ට් ෆ්ලෑෂ්කාඩ්", studyPlan: "අධ්‍යයන සැලසුම් සාදන්නා", academicAnalytics: "අධ්‍යයන විශ්ලේෂණ", examCountdown: "විභාග ගණන්කිරීම",
    flashcardsDesc: "ඔබගේ ඉගෙනුම් වේගයට අනුවර්තනය වන පුනරාවර්තන පද්ධති.", focusTimerDesc: "ඔබව අවධානයෙන් තබා ගැනීමට Pomodoro සහ LoFi.", academicAnalyticsDesc: "ඔබේ අධ්‍යයන රටා සහ ශ්‍රේණි ප්‍රක්ෂේපණ පිළිබඳ දෘශ්‍ය ප්‍රතිපෝෂණ.", libraryDesc2: "ඔබේ අධ්‍යයන සම්පත් සඳහා උසස් ගොනු කළමනාකරණය.", examCountdownDesc: "ප්‍රධාන විභාග සඳහා කාල ගණන්කිරීම් සමඟ ඉදිරියෙන් සිටින්න.", studyPlanDesc: "ඔබේ පාඨමාලා ද්‍රව්‍ය සැලසුම් සහගත අධ්‍යයන කාලසටහනකට පරිවර්තනය කරන්න."
  },
  ta: {
    dashboard: "டாஷ்போர்டு", tasks: "பணிகள்", calendar: "நாட்காட்டி", studyTools: "கற்கை கருவிகள்", aiAssistant: "AI கற்கை உதவியாளர்", settings: "அமைப்புகள்", searchPlaceholder: "பணிகளை தேடுங்கள்...",
    systemPrefs: "அமைப்பு விருப்பங்கள்", sysDesc: "CampusMatrix தளத்துடன் நீங்கள் எவ்வாறு செயல்படுகிறீர்கள் என்பதை அமைக்கவும்.", appearance: "தோற்றம் & அனுபவம்", darkMode: "இருண்ட பயன்முறை", darkDesc: "ஒளி மற்றும் இருண்ட தீம்களுக்கு இடையே மாற்றவும்", primaryLang: "முதன்மை மொழி", langDesc: "உங்களுக்கு விருப்பமான மொழியை தேர்வு செய்யவும்", notifications: "அறிவிப்பு அமைப்புகள்", emailNotifs: "மின்னஞ்சல் அறிவிப்புகள்", emailDesc: "மின்னஞ்சல் மூலம் சுருக்கங்கள் மற்றும் பணிகள் பெறுங்கள்", desktopAlerts: "டெஸ்க்டாப் எச்சரிக்கைகள்", desktopDesc: "உங்கள் சாதனத்தில் அறிவிப்புகளை காட்டவும்", reset: "இயல்புநிலைக்கு மீட்டமை", save: "மாற்றங்களை சேமி", saveSuccess: "அமைப்புகள் வெற்றிகரமாக சேமிக்கப்பட்டன!",
    welcomeTitle: "மீண்டும் வரவேற்கிறோம்!", welcomeSubtitle1: "உங்களிடம் ", welcomeSubtitle2: " பணிகள் உள்ளன", welcomeSubtitle3: " அடுத்த 48 மணி நேரத்தில்.", welcomeGpa: "உங்கள் தற்போதைய GPA ", welcomeGpaEnd: " — தொடர்ந்து சிறப்பாக செய்யுங்கள்!", viewExamSchedule: "தேர்வு அட்டவணை காண்க", courseMaterials: "பாடப்பொருட்கள்",
    todaySchedule: "இன்றைய அட்டவணை", seeFull: "முழுவதும் காண்க", noEvents: "இன்றைக்கு நிகழ்வுகள் இல்லை!", dragEvent: "(நாட்காட்டியில் இன்றைக்கு ஒரு நிகழ்வை இழுக்கவும்)",
    pendingAssignments: "நிலுவை பணிகள்", addNewTask: "+ புதிய பணி சேர்க்க",
    semesterGoals: "செமஸ்டர் இலக்குகள்", spring2026: "Spring 2026", currentGpa: "தற்போதைய GPA", credits: "கிரெடிட்கள்",
    todo: "செய்ய வேண்டியது", inProgress: "நடைபெறுகிறது", done: "முடிந்தது", taskManagerDesc: "உங்கள் கல்வி பணிகளை திறமையாக ஒழுங்கமைக்கவும்.",
    libraryTitle: "தனிப்பட்ட நூலகம்", libraryDesc: "உங்கள் அனைத்து கற்கை பொருட்களும் ஒரே இடத்தில்.", uploadBtn: "பொருள் பதிவேற்று", folders: "கோப்புறைகள்", recentFiles: "சமீப கோப்புகள்", size: "அளவு",
    studyToolsTitle: "கற்கை கருவிகள்", studyToolsSubtitle: "உங்கள் உற்பத்தித்திறனை அதிகரிக்க சக்திவாய்ந்த கருவிகள்.", focusTimer: "கவன டைமர்", flashcards: "ஸ்மார்ட் ஃபிளாஷ்கார்டுகள்", studyPlan: "கற்கை திட்ட உருவாக்கி", academicAnalytics: "கல்வி பகுப்பாய்வு", examCountdown: "தேர்வு கவுண்ட்டவுன்",
    flashcardsDesc: "உங்கள் கற்றல் வேகத்திற்கு ஏற்ப மாறும் மறுபடியும் முறைகள்.", focusTimerDesc: "Pomodoro மற்றும் LoFi மூலம் கவனத்தை 유지ிக்கவும்.", academicAnalyticsDesc: "உங்கள் கற்கை முறைகள் பற்றிய காட்சிப் பின்னூட்டம்.", libraryDesc2: "உங்கள் கல்வி வளங்களுக்கான மேம்பட்ட கோப்பு மேலாண்மை.", examCountdownDesc: "முக்கிய தேர்வுகளுக்கு நேர கணக்கீடுகளுடன் முன்னே இருங்கள்.", studyPlanDesc: "உங்கள் பாடப்பொருட்களை திட்டமிட்ட கற்கை அட்டவணையாக மாற்றுங்கள்."
  }
};

const SettingsContext = createContext();

export const SettingsProvider = ({ children }) => {
  const { user } = useAuth();
  const [isDarkMode, setIsDarkModeState] = useState(getStoredDarkMode);

  useEffect(() => subscribeTheme(setIsDarkModeState), []);

  const setIsDarkMode = useCallback((next) => {
    const value = typeof next === 'function' ? next(getStoredDarkMode()) : next;
    setStoredDarkMode(value);
  }, []);

  const [language, setLanguage] = useState(() => localStorage.getItem('cm_language') || 'en');
  const [emailNotifs, setEmailNotifs] = useState(() => {
    const saved = localStorage.getItem('cm_emailNotifs');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [desktopAlerts, setDesktopAlerts] = useState(() => JSON.parse(localStorage.getItem('cm_desktopAlerts')) || false);
  const [desktopPermission, setDesktopPermission] = useState(() => getDesktopNotificationPermission());
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const seenNotifIdsRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('cm_desktopAlerts', JSON.stringify(desktopAlerts));
  }, [desktopAlerts]);

  useEffect(() => {
    if (!user) {
      seenNotifIdsRef.current = null;
      return;
    }
    let cancelled = false;
    const loadPrefs = async () => {
      try {
        const res = await api.get('/users/me/preferences');
        if (!cancelled && res.data) {
          if ((res.data.theme === 'dark' || res.data.theme === 'light') && user?.role !== 'Admin') {
            setIsDarkMode(res.data.theme === 'dark');
          }
          if (res.data.language) setLanguage(res.data.language);
          if (typeof res.data.emailNotifications === 'boolean') setEmailNotifs(res.data.emailNotifications);
          if (typeof res.data.pushNotifications === 'boolean') setDesktopAlerts(res.data.pushNotifications);
        }
      } catch {
        // Ignore preference load failures
      }
    };
    loadPrefs();
    return () => { cancelled = true; };
  }, [user, setIsDarkMode]);

  useEffect(() => {
    if (!user || !desktopAlerts || desktopPermission !== 'granted') return;
    let cancelled = false;
    const checkForNewNotifications = async () => {
      try {
        const res = await api.get('/notifications');
        const list = Array.isArray(res.data) ? res.data : [];
        if (cancelled) return;
        if (seenNotifIdsRef.current === null) {
          seenNotifIdsRef.current = new Set(list.map((n) => n.id || n._id));
          return;
        }
        const freshUnread = list.filter((n) => {
          const id = n.id || n._id;
          return id && !n.read && !n.isRead && !seenNotifIdsRef.current.has(id);
        });
        list.forEach((n) => {
          const id = n.id || n._id;
          if (id) seenNotifIdsRef.current.add(id);
        });
        freshUnread.slice(0, 3).forEach((n) => {
          showDesktopNotification({
            title: n.title || 'CampusMatrix Notification',
            body: n.desc || '',
            tag: `cm-notif-${n.id || n._id}`,
            force: true
          });
        });
      } catch {
        // Ignore transient polling failures
      }
    };
    checkForNewNotifications();
    const intervalId = setInterval(checkForNewNotifications, 60000);
    window.addEventListener('notifications-updated', checkForNewNotifications);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener('notifications-updated', checkForNewNotifications);
    };
  }, [user, desktopAlerts, desktopPermission]);

  const toggleDesktopAlerts = async () => {
    if (desktopAlerts) {
      setDesktopAlerts(false);
      return;
    }
    if (!isDesktopNotificationSupported()) {
      alert('Desktop notifications are not supported by this browser.');
      return;
    }
    const permission = await requestDesktopNotificationPermission();
    setDesktopPermission(permission);
    if (permission === 'granted') {
      setDesktopAlerts(true);
      localStorage.setItem('cm_desktopAlerts', JSON.stringify(true));
      showDesktopNotification({
        title: 'Desktop Alerts Enabled',
        body: 'You will now receive CampusMatrix task, deadline, and study alerts.',
        tag: 'cm-alerts-enabled',
        force: true
      });
    } else if (permission === 'denied') {
      setDesktopAlerts(false);
      alert('Desktop notifications are blocked in your browser. Click the lock/site-info icon in the address bar to allow Notifications.');
    }
  };

  const sendTestDesktopAlert = async () => {
    if (!isDesktopNotificationSupported()) {
      alert('Desktop notifications are not supported by this browser.');
      return;
    }
    const permission = await requestDesktopNotificationPermission();
    setDesktopPermission(permission);
    if (permission === 'granted') {
      setDesktopAlerts(true);
      localStorage.setItem('cm_desktopAlerts', JSON.stringify(true));
      showDesktopNotification({
        title: 'CampusMatrix Test Notification',
        body: 'Desktop alerts are working properly on your device!',
        tag: `cm-test-${Date.now()}`,
        force: true
      });
    } else if (permission === 'denied') {
      alert('Desktop notifications are blocked by your browser. Please allow Notifications in browser site settings.');
    }
  };

  const t = (key) => translations[language]?.[key] || translations.en[key] || key;

  const saveSettings = async () => {
    let nextDesktopAlerts = desktopAlerts;
    if (desktopAlerts && isDesktopNotificationSupported() && getDesktopNotificationPermission() === 'default') {
      const permission = await requestDesktopNotificationPermission();
      setDesktopPermission(permission);
      if (permission !== 'granted') {
        nextDesktopAlerts = false;
        setDesktopAlerts(false);
      }
    }
    localStorage.setItem('cm_darkMode', JSON.stringify(isDarkMode));
    localStorage.setItem('cm_language', language);
    localStorage.setItem('cm_emailNotifs', JSON.stringify(emailNotifs));
    localStorage.setItem('cm_desktopAlerts', JSON.stringify(nextDesktopAlerts));

    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (token) {
      try {
        await api.put('/users/me/preferences', {
          theme: isDarkMode ? 'dark' : 'light',
          language,
          emailNotifications: emailNotifs,
          pushNotifications: nextDesktopAlerts
        });
      } catch (err) {
        console.warn('Could not save preferences to backend:', err);
        return false;
      }
    }
    return true;
  };

  const resetToDefaults = () => {
    setIsDarkMode(false);
    setLanguage('en');
    setEmailNotifs(true);
    setDesktopAlerts(false);
  };

  return (
    <SettingsContext.Provider value={{
      isDarkMode, setIsDarkMode,
      language, setLanguage,
      emailNotifs, setEmailNotifs,
      desktopAlerts, setDesktopAlerts,
      desktopPermission, toggleDesktopAlerts, sendTestDesktopAlert,
      isMobileMenuOpen, setIsMobileMenuOpen,
      saveSettings, resetToDefaults, t
    }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
