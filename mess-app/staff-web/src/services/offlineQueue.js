const KEY = "staff_scan_queue";

export const loadQueue = () => {
  const raw = localStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("queue is not an array");
    return parsed;
  } catch (err) {
    console.error("Discarding corrupted offline scan queue:", err);
    localStorage.removeItem(KEY);
    return [];
  }
};

export const pushQueue = (item) => localStorage.setItem(KEY, JSON.stringify([...loadQueue(), item]));
export const replaceQueue = (items) => localStorage.setItem(KEY, JSON.stringify(items));
export const clearQueue = () => localStorage.removeItem(KEY);
