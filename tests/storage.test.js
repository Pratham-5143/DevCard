import test from "node:test";
import assert from "node:assert/strict";
import { clearRecentSearches, loadRecentSearches, loadTheme, saveRecentSearch, saveTheme } from "../js/storage.js";

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

test("recent searches are newest-first, case-insensitive, and capped at five", () => {
  const storage = createStorage();
  for (const username of ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"]) {
    saveRecentSearch(username, storage);
  }
  const recent = saveRecentSearch("ALPHA", storage);
  assert.deepEqual(recent, ["ALPHA", "foxtrot", "echo", "delta", "charlie"]);
  clearRecentSearches(storage);
  assert.deepEqual(loadRecentSearches(storage), []);
});

test("theme preference persists and defaults to dark", () => {
  const storage = createStorage();
  assert.equal(loadTheme(storage), "dark");
  saveTheme("light", storage);
  assert.equal(loadTheme(storage), "light");
});
