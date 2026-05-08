const KEY = "staff_scan_queue";
export const loadQueue = () => JSON.parse(localStorage.getItem(KEY) || "[]");
export const pushQueue = (item) => localStorage.setItem(KEY, JSON.stringify([...loadQueue(), item]));
export const replaceQueue = (items) => localStorage.setItem(KEY, JSON.stringify(items));
export const clearQueue = () => localStorage.removeItem(KEY);
