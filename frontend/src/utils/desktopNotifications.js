export const isDesktopNotificationSupported = () =>
  typeof window !== 'undefined' && 'Notification' in window;

export const getDesktopNotificationPermission = () => {
  if (!isDesktopNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
};

export const requestDesktopNotificationPermission = async () => {
  if (!isDesktopNotificationSupported()) return 'unsupported';
  if (window.Notification.permission === 'granted') return 'granted';
  try {
    return await window.Notification.requestPermission();
  } catch (err) {
    console.warn('Could not request desktop notification permission:', err);
    return window.Notification.permission;
  }
};

export const showDesktopNotification = ({ title, body, tag, onClick, force = false } = {}) => {
  if (!isDesktopNotificationSupported()) return null;
  if (window.Notification.permission !== 'granted') return null;

  if (!force) {
    try {
      const enabled = JSON.parse(localStorage.getItem('cm_desktopAlerts') || 'false');
      if (!enabled) return null;
    } catch {
      return null;
    }
  }

  try {
    const notification = new window.Notification(title || 'CampusMatrix', {
      body: body || '',
      tag: tag || undefined
    });

    notification.onclick = () => {
      try {
        window.focus();
        if (typeof onClick === 'function') onClick();
      } finally {
        notification.close();
      }
    };

    return notification;
  } catch (err) {
    console.warn('Failed to show desktop notification:', err);
    return null;
  }
};
