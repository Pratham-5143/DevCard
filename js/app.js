import { fetchDeveloper, GitHubApiError, normalizeUsername } from "./api.js";
import { renderLanguageBreakdown } from "./charts.js";
import { clearRecentSearches, loadRecentSearches, loadTheme, saveRecentSearch, saveTheme } from "./storage.js";
import { formatNumber, getLanguageBreakdown, safeExternalUrl, sortRepositories } from "./utils.js";

const elements = {
  form: document.querySelector("#search-form"),
  input: document.querySelector("#username-input"),
  searchButton: document.querySelector("#search-button"),
  message: document.querySelector("#search-message"),
  empty: document.querySelector("#empty-state"),
  dashboard: document.querySelector("#dashboard"),
  loading: document.querySelector("#loading-panel"),
  content: document.querySelector("#dashboard-content"),
  recentRow: document.querySelector("#recent-row"),
  recentChips: document.querySelector("#recent-chips"),
  clearHistory: document.querySelector("#clear-history"),
  themeToggle: document.querySelector("#theme-toggle"),
  profileName: document.querySelector("#profile-name"),
  avatar: document.querySelector("#profile-avatar"),
  profileUsername: document.querySelector("#profile-username"),
  profileLink: document.querySelector("#profile-link"),
  profileBio: document.querySelector("#profile-bio"),
  profileDetails: document.querySelector("#profile-details"),
  joinedDate: document.querySelector("#joined-date"),
  partialNote: document.querySelector("#partial-note"),
  languageContent: document.querySelector("#language-content"),
  repoGrid: document.querySelector("#repo-grid"),
  sortSelect: document.querySelector("#sort-select"),
  toast: document.querySelector("#toast"),
};

let activeController = null;
let requestId = 0;
let currentDashboard = null;
let cachedUser = "";
let toastTimer;

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const nextTheme = theme === "dark" ? "light" : "dark";
  elements.themeToggle.setAttribute("aria-label", `Switch to ${nextTheme} theme`);
  elements.themeToggle.title = `Switch to ${nextTheme} theme`;
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => elements.toast.classList.remove("visible"), 2400);
}

function renderRecentSearches() {
  const recent = loadRecentSearches();
  elements.recentChips.replaceChildren();
  elements.recentRow.hidden = recent.length === 0;
  for (const username of recent) {
    const button = document.createElement("button");
    button.className = "recent-chip";
    button.type = "button";
    button.textContent = username;
    button.addEventListener("click", () => search(username));
    elements.recentChips.append(button);
  }
}

function setLoading(loading) {
  elements.dashboard.hidden = !loading && !currentDashboard;
  elements.empty.hidden = loading || Boolean(currentDashboard);
  elements.loading.hidden = !loading;
  elements.content.hidden = loading || !currentDashboard;
  elements.searchButton.disabled = loading;
  elements.searchButton.querySelector("span:first-child").textContent = loading ? "Searching…" : "Explore profile";
  elements.input.setAttribute("aria-busy", String(loading));
}

function messageFor(error) {
  if (error.name === "AbortError") return "";
  if (error instanceof GitHubApiError) {
    if (error.message === "empty") return "Enter a GitHub username to get started.";
    if (error.message === "network") return "Unable to connect to GitHub. Check your internet connection and try again.";
    if (error.status === 404) return "GitHub user not found. Please check the username and try again.";
    if (error.status === 403 || error.status === 429) {
      if (error.resetAt) return `GitHub API rate limit reached. Try again after ${error.resetAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`;
      return "GitHub API rate limit reached or access was restricted. Please try again later.";
    }
    if (error.status >= 500) return "GitHub is having trouble right now. Please try again shortly.";
  }
  return "We couldn't load this profile. Please try again.";
}

function setSearchMessage(message, type = "error") {
  elements.message.textContent = message;
  elements.message.className = message ? `search-message ${type}` : "search-message";
}

function addDetail(label, value, href) {
  if (!value) return null;
  const item = document.createElement(href ? "a" : "span");
  item.className = "profile-detail";
  item.textContent = value;
  if (href) {
    item.href = href;
    item.target = "_blank";
    item.rel = "noopener noreferrer";
    item.setAttribute("aria-label", `${label}: ${value}`);
  } else {
    item.setAttribute("aria-label", `${label}: ${value}`);
  }
  return item;
}

function renderProfile(profile) {
  const githubUrl = `https://github.com/${encodeURIComponent(profile.login)}`;
  elements.profileName.textContent = profile.name || profile.login;
  elements.profileUsername.textContent = `@${profile.login}`;
  elements.profileUsername.href = githubUrl;
  elements.profileLink.href = githubUrl;
  elements.avatar.src = safeExternalUrl(profile.avatar_url) || "./assets/avatar-placeholder.svg";
  elements.avatar.alt = `${profile.login}'s GitHub avatar`;
  elements.avatar.onerror = () => {
    elements.avatar.onerror = null;
    elements.avatar.src = "./assets/avatar-placeholder.svg";
  };
  elements.profileBio.textContent = profile.bio || "";
  elements.profileBio.hidden = !profile.bio;
  elements.profileDetails.replaceChildren();
  const blog = safeExternalUrl(profile.blog);
  const details = [
    addDetail("Location", profile.location, null),
    addDetail("Company", profile.company, null),
    addDetail("Website", profile.blog, blog),
    addDetail("Public gists", `${formatNumber(profile.public_gists)} public gists`, null),
  ].filter(Boolean);
  elements.profileDetails.append(...details);
  const created = profile.created_at ? new Date(profile.created_at) : null;
  elements.joinedDate.textContent = created && !Number.isNaN(created.valueOf())
    ? `On GitHub since ${new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(created)}`
    : "GitHub member";
  document.querySelector("#stat-repos").textContent = formatNumber(profile.public_repos);
  document.querySelector("#stat-followers").textContent = formatNumber(profile.followers);
  document.querySelector("#stat-following").textContent = formatNumber(profile.following);
}

function renderRepositories() {
  const repositories = currentDashboard.repositories;
  const sorted = sortRepositories(repositories, elements.sortSelect.value).slice(0, 6);
  elements.repoGrid.replaceChildren();
  if (!repositories.length) {
    const empty = document.createElement("p");
    empty.className = "repo-empty";
    empty.textContent = "No public repositories found for this developer.";
    elements.repoGrid.append(empty);
    return;
  }
  for (const repository of sorted) {
    const card = document.createElement("article");
    card.className = "repo-card";
    const title = document.createElement("a");
    title.className = "repo-title";
    title.textContent = repository.name;
    title.href = safeExternalUrl(repository.html_url) || `https://github.com/${encodeURIComponent(currentDashboard.profile.login)}`;
    title.target = "_blank";
    title.rel = "noopener noreferrer";
    const description = document.createElement("p");
    description.className = "repo-description";
    description.textContent = repository.description || "No description provided.";
    const metadata = document.createElement("div");
    metadata.className = "repo-meta";
    if (repository.language) {
      const language = document.createElement("span");
      language.className = "repo-language";
      const dot = document.createElement("span");
      dot.className = "language-dot";
      dot.style.backgroundColor = safeLanguageColor(repository.language);
      language.append(dot, document.createTextNode(repository.language));
      metadata.append(language);
    }
    metadata.append(createMeta("☆", repository.stargazers_count), createMeta("⑂", repository.forks_count));
    const updated = document.createElement("span");
    updated.className = "repo-updated";
    const date = repository.updated_at ? new Date(repository.updated_at) : null;
    updated.textContent = date && !Number.isNaN(date.valueOf())
      ? `Updated ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date)}`
      : "Update date unavailable";
    card.append(title, description, metadata, updated);
    elements.repoGrid.append(card);
  }
}

function safeLanguageColor(language) {
  const known = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572a5", Java: "#b07219",
    "C++": "#f34b7d", C: "#555555", "C#": "#178600", Go: "#00add8", Rust: "#dea584",
    Ruby: "#701516", PHP: "#4f5d95", Swift: "#f05138", Kotlin: "#a97bff", HTML: "#e34c26",
    CSS: "#663399", Shell: "#89e051", Vue: "#41b883", Dart: "#00b4ab",
  };
  return known[language] || "#8b7bff";
}

function createMeta(symbol, value) {
  const item = document.createElement("span");
  item.className = "repo-count";
  item.textContent = `${symbol} ${formatNumber(value)}`;
  return item;
}

function renderDashboard(data) {
  currentDashboard = data;
  renderProfile(data.profile);
  const stars = data.repositories.reduce((total, repo) => total + (Number(repo.stargazers_count) || 0), 0);
  const forks = data.repositories.reduce((total, repo) => total + (Number(repo.forks_count) || 0), 0);
  document.querySelector("#stat-stars").textContent = formatNumber(stars);
  document.querySelector("#stat-forks").textContent = formatNumber(forks);
  elements.partialNote.hidden = !data.partial;
  if (data.partial) {
    elements.partialNote.textContent = `Showing partial repository data (${formatNumber(data.repositories.length)} of ${formatNumber(data.profile.public_repos)} public repositories fetched). Repository totals and language distribution may be incomplete.`;
  }
  renderLanguageBreakdown(elements.languageContent, getLanguageBreakdown(data.repositories), data.repositories.length);
  renderRepositories();
  setLoading(false);
}

async function search(rawUsername) {
  const username = normalizeUsername(rawUsername);
  if (!username) {
    setSearchMessage(messageFor(new GitHubApiError("empty")));
    elements.input.focus();
    return;
  }
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(username)) {
    setSearchMessage("Enter a valid GitHub username (letters, numbers, and hyphens only).");
    elements.input.focus();
    return;
  }
  if (currentDashboard && cachedUser.toLowerCase() === username.toLowerCase()) {
    setSearchMessage("");
    elements.input.value = currentDashboard.profile.login;
    return;
  }
  if (activeController) activeController.abort();
  const controller = new AbortController();
  activeController = controller;
  const thisRequest = ++requestId;
  setSearchMessage("");
  currentDashboard = null;
  setLoading(true);
  try {
    const data = await fetchDeveloper(username, { signal: controller.signal });
    if (thisRequest !== requestId) return;
    cachedUser = data.profile.login;
    renderDashboard(data);
    elements.input.value = data.profile.login;
    try {
      saveRecentSearch(data.profile.login);
      renderRecentSearches();
    } catch {
      showToast("Profile loaded, but recent searches couldn't be saved.");
    }
    if (data.partial && data.partialError && (data.partialError.status === 403 || data.partialError.status === 429)) {
      const reset = data.partialError.resetAt;
      showToast(reset ? `More repositories unavailable until ${reset.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.` : "Some repositories could not be loaded due to API limits.");
    }
  } catch (error) {
    if (thisRequest !== requestId) return;
    if (error.name !== "AbortError") {
      currentDashboard = null;
      setLoading(false);
      setSearchMessage(messageFor(error));
    }
  } finally {
    if (thisRequest === requestId) {
      activeController = null;
      elements.searchButton.disabled = false;
      elements.searchButton.querySelector("span:first-child").textContent = "Explore profile";
    }
  }
}

elements.form.addEventListener("submit", (event) => {
  event.preventDefault();
  search(elements.input.value);
});
document.querySelector(".example-user").addEventListener("click", () => {
  elements.input.value = "octocat";
  search("octocat");
});
elements.sortSelect.addEventListener("change", renderRepositories);
elements.themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  setTheme(next);
  try {
    saveTheme(next);
  } catch {
    showToast("Theme changed, but couldn't be saved.");
  }
});
elements.clearHistory.addEventListener("click", () => {
  try {
    clearRecentSearches();
    renderRecentSearches();
  } catch {
    showToast("Couldn't clear recent searches.");
  }
});
document.querySelector("#copy-link").addEventListener("click", async () => {
  if (!currentDashboard) return;
  const link = `https://github.com/${encodeURIComponent(currentDashboard.profile.login)}`;
  try {
    await navigator.clipboard.writeText(link);
    showToast("GitHub profile link copied.");
  } catch {
    showToast("Couldn't copy automatically. Use the View GitHub profile link instead.");
  }
});

try {
  setTheme(loadTheme());
} catch {
  setTheme("dark");
}
renderRecentSearches();
