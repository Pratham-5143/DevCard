import test from "node:test";
import assert from "node:assert/strict";
import { fetchDeveloper, GitHubApiError, normalizeUsername } from "../js/api.js";

function response(data, { status = 200, headers = {} } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name.toLowerCase()] || null },
    json: async () => data,
  };
}

test("username normalization trims whitespace", () => {
  assert.equal(normalizeUsername("  octocat "), "octocat");
});

test("fetchDeveloper gets profile and repositories with the public API", async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    urls.push(url);
    if (url.includes("/repos?")) return response([{ name: "hello", language: "JavaScript" }]);
    return response({ login: "octocat", public_repos: 1 });
  };
  const result = await fetchDeveloper("octocat", { fetchImpl });
  assert.equal(result.profile.login, "octocat");
  assert.equal(result.repositories.length, 1);
  assert.equal(result.partial, false);
  assert.equal(urls.length, 2);
  assert.match(urls[0], /\/users\/octocat$/);
  assert.match(urls[1], /per_page=100&page=1/);
});

test("repository pagination stops when no more full pages are returned", async () => {
  let repoCalls = 0;
  const fetchImpl = async (url) => {
    if (url.includes("/repos?")) {
      repoCalls += 1;
      return response(Array.from({ length: 100 }, (_, index) => ({ name: `repo-${index}` })));
    }
    return response({ login: "octocat", public_repos: 150 });
  };
  const result = await fetchDeveloper("octocat", { fetchImpl });
  assert.equal(repoCalls, 2);
  assert.equal(result.repositories.length, 200);
  assert.equal(result.partial, false);
});

test("failed later repository pages preserve data and mark it partial", async () => {
  const fetchImpl = async (url) => {
    if (!url.includes("/repos?")) return response({ login: "octocat", public_repos: 250 });
    if (/[?&]page=1(?:&|$)/.test(url)) return response(Array.from({ length: 100 }, (_, i) => ({ name: `repo-${i}` })));
    return response({}, { status: 403, headers: { "x-ratelimit-reset": "2000000000" } });
  };
  const result = await fetchDeveloper("octocat", { fetchImpl });
  assert.equal(result.repositories.length, 100);
  assert.equal(result.partial, true);
  assert.equal(result.partialError.status, 403);
  assert.ok(result.partialError.resetAt instanceof Date);
});

test("profile HTTP errors preserve status for friendly UI handling", async () => {
  await assert.rejects(
    () => fetchDeveloper("missing", { fetchImpl: async () => response({}, { status: 404 }) }),
    (error) => error instanceof GitHubApiError && error.status === 404,
  );
});

test("network errors are normalized", async () => {
  await assert.rejects(
    () => fetchDeveloper("octocat", { fetchImpl: async () => { throw new Error("offline"); } }),
    (error) => error instanceof GitHubApiError && error.message === "network",
  );
});
