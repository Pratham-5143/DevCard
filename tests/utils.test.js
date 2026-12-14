import test from "node:test";
import assert from "node:assert/strict";
import { getLanguageBreakdown, safeExternalUrl, sortRepositories } from "../js/utils.js";

test("language breakdown counts only detected primary repository languages", () => {
  const result = getLanguageBreakdown([
    { language: "JavaScript" },
    { language: "JavaScript" },
    { language: "Python" },
    { language: null },
  ]);
  assert.deepEqual(result.map(({ name, count }) => ({ name, count })), [
    { name: "JavaScript", count: 2 },
    { name: "Python", count: 1 },
  ]);
  assert.ok(Math.abs(result[0].percentage - 200 / 3) < 0.000001);
  assert.ok(Math.abs(result[1].percentage - 100 / 3) < 0.000001);
  assert.deepEqual(getLanguageBreakdown([{ language: null }]), []);
});

test("repository sorting supports stars, forks, updated, and case-insensitive names", () => {
  const repos = [
    { name: "zeta", stargazers_count: 2, forks_count: 8, updated_at: "2024-01-01" },
    { name: "Alpha", stargazers_count: 9, forks_count: 1, updated_at: "2025-01-01" },
  ];
  assert.deepEqual(sortRepositories(repos, "stars").map((repo) => repo.name), ["Alpha", "zeta"]);
  assert.deepEqual(sortRepositories(repos, "forks").map((repo) => repo.name), ["zeta", "Alpha"]);
  assert.deepEqual(sortRepositories(repos, "updated").map((repo) => repo.name), ["Alpha", "zeta"]);
  assert.deepEqual(sortRepositories(repos, "name").map((repo) => repo.name), ["Alpha", "zeta"]);
  assert.equal(repos[0].name, "zeta");
});

test("external links accept HTTP(S) only and add HTTPS when omitted", () => {
  assert.equal(safeExternalUrl("example.com"), "https://example.com/");
  assert.equal(safeExternalUrl("javascript:alert(1)"), null);
  assert.equal(safeExternalUrl(""), null);
});
