export function sortRepositories(repositories, sortBy) {
  const sorted = [...repositories];
  if (sortBy === "forks") {
    return sorted.sort((a, b) => (b.forks_count || 0) - (a.forks_count || 0));
  }
  if (sortBy === "updated") {
    return sorted.sort((a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0));
  }
  if (sortBy === "name") {
    return sorted.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }
  return sorted.sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0));
}

export function getLanguageBreakdown(repositories) {
  const counts = new Map();
  for (const repository of repositories) {
    if (repository.language) {
      counts.set(repository.language, (counts.get(repository.language) || 0) + 1);
    }
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count, percentage: total ? (count / total) * 100 : 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function formatNumber(value) {
  return new Intl.NumberFormat().format(value || 0);
}

export function safeExternalUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value.startsWith("http://") || value.startsWith("https://") ? value : `https://${value}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
