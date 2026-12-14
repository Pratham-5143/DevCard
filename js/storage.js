const RECENT_KEY = "devcard.recent-searches";
const THEME_KEY = "devcard.theme";

export function loadRecentSearches(storage = localStorage) {
  try {
    const entries = JSON.parse(storage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(entries) ? entries.filter((entry) => typeof entry === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(username, storage = localStorage) {
  const recent = loadRecentSearches(storage).filter(
    (entry) => entry.toLowerCase() !== username.toLowerCase(),
  );
  const updated = [username, ...recent].slice(0, 5);
  storage.setItem(RECENT_KEY, JSON.stringify(updated));
  return updated;
}

export function clearRecentSearches(storage = localStorage) {
  storage.removeItem(RECENT_KEY);
}

export function loadTheme(storage = localStorage) {
  return storage.getItem(THEME_KEY) === "light" ? "light" : "dark";
}

export function saveTheme(theme, storage = localStorage) {
  storage.setItem(THEME_KEY, theme);
}
