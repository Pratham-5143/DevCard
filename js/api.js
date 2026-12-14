const API_ROOT = "https://api.github.com";
const MAX_REPOSITORY_PAGES = 10;

export class GitHubApiError extends Error {
  constructor(message, { status = 0, resetAt = null } = {}) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
    this.resetAt = resetAt;
  }
}

export function normalizeUsername(value) {
  return value.trim();
}

function resetDate(response) {
  const resetSeconds = response.headers.get("x-ratelimit-reset");
  if (!resetSeconds || !Number.isFinite(Number(resetSeconds))) return null;
  return new Date(Number(resetSeconds) * 1000);
}

async function fetchJson(url, { signal, fetchImpl = fetch } = {}) {
  let response;
  try {
    response = await fetchImpl(url, {
      signal,
      headers: { Accept: "application/vnd.github+json" },
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new GitHubApiError("network", { status: 0 });
  }

  if (!response.ok) {
    throw new GitHubApiError("http", {
      status: response.status,
      resetAt: resetDate(response),
    });
  }
  return response.json();
}

export async function fetchDeveloper(username, { signal, fetchImpl = fetch } = {}) {
  const normalized = normalizeUsername(username);
  if (!normalized) throw new GitHubApiError("empty");

  const profile = await fetchJson(
    `${API_ROOT}/users/${encodeURIComponent(normalized)}`,
    { signal, fetchImpl },
  );
  const repositories = [];
  let page = 1;
  let partialError = null;
  const expectedCount = Number(profile.public_repos) || 0;

  while (page <= MAX_REPOSITORY_PAGES) {
    try {
      const batch = await fetchJson(
        `${API_ROOT}/users/${encodeURIComponent(normalized)}/repos?per_page=100&page=${page}&sort=updated`,
        { signal, fetchImpl },
      );
      if (!Array.isArray(batch)) {
        partialError = new GitHubApiError("invalid-repositories");
        break;
      }
      repositories.push(...batch);
      if (batch.length < 100 || repositories.length >= expectedCount) break;
      page += 1;
    } catch (error) {
      if (error.name === "AbortError") throw error;
      if (page === 1) throw error;
      partialError = error;
      break;
    }
  }

  const incomplete = repositories.length < expectedCount;
  return {
    profile,
    repositories,
    partial: incomplete || Boolean(partialError),
    partialError,
  };
}
