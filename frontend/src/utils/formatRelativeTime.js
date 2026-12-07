const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Formats a timestamp as a human readable relative time.
 * Used by notifications so every item does not fall back to a static
 * "Just now" label stored in the database.
 */
export const formatRelativeTime = (value, fallback = 'Recently') => {
  if (!value) return fallback;

  const date = value instanceof Date ? value : new Date(value);
  const timestamp = date.getTime();
  if (Number.isNaN(timestamp)) return fallback;

  const diff = Date.now() - timestamp;

  // Small clock differences (or a notification created a moment in the
  // future) should still read as "Just now".
  if (diff < MINUTE) return 'Just now';

  if (diff < HOUR) {
    const minutes = Math.floor(diff / MINUTE);
    return `${minutes} min${minutes === 1 ? '' : 's'} ago`;
  }

  if (diff < DAY) {
    const hours = Math.floor(diff / HOUR);
    return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  }

  if (diff < 2 * DAY) return 'Yesterday';

  if (diff < 7 * DAY) {
    const days = Math.floor(diff / DAY);
    return `${days} days ago`;
  }

  const sameYear = new Date().getFullYear() === date.getFullYear();
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' })
  });
};

export default formatRelativeTime;
