// Tiny persistence helper: uses localStorage on web builds, in-memory elsewhere.
const memory = {};

function hasLocalStorage() {
  try {
    return typeof localStorage !== "undefined" && localStorage !== null;
  } catch {
    return false;
  }
}

export function loadJSON(key, fallback) {
  try {
    const raw = hasLocalStorage() ? localStorage.getItem(key) : memory[key];
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    const raw = JSON.stringify(value);
    if (hasLocalStorage()) localStorage.setItem(key, raw);
    else memory[key] = raw;
  } catch {
    /* ignore */
  }
}
