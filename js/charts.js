const LANGUAGE_COLORS = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Python: "#3572a5",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Go: "#00add8",
  Rust: "#dea584",
  Ruby: "#701516",
  PHP: "#4f5d95",
  Swift: "#f05138",
  Kotlin: "#a97bff",
  HTML: "#e34c26",
  CSS: "#663399",
  Shell: "#89e051",
  Vue: "#41b883",
  Dart: "#00b4ab",
  Jupyter: "#da5b0b",
};
const FALLBACK_COLORS = ["#83a98a", "#c49b67", "#809a78", "#b77e67", "#9aa27a", "#8d9f9b"];

function colorFor(name, index) {
  return LANGUAGE_COLORS[name] || FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

export function renderLanguageBreakdown(container, breakdown, repositoryCount) {
  container.replaceChildren();
  if (!repositoryCount) {
    const empty = document.createElement("p");
    empty.className = "chart-empty";
    empty.textContent = "No public repositories to analyze yet.";
    container.append(empty);
    return;
  }
  if (!breakdown.length) {
    const empty = document.createElement("p");
    empty.className = "chart-empty";
    empty.textContent = `No primary language detected across ${repositoryCount} ${repositoryCount === 1 ? "repository" : "repositories"}.`;
    container.append(empty);
    return;
  }

  const legend = document.createElement("div");
  legend.className = "language-legend";
  for (const [index, item] of breakdown.entries()) {
    const row = document.createElement("div");
    row.className = "language-row";
    const label = document.createElement("div");
    label.className = "language-label";
    const dot = document.createElement("span");
    dot.className = "language-dot";
    dot.style.backgroundColor = colorFor(item.name, index);
    const name = document.createElement("span");
    name.textContent = item.name;
    label.append(dot, name);
    const details = document.createElement("span");
    details.className = "language-value";
    details.textContent = `${item.percentage.toFixed(1)}% · ${item.count}`;
    const track = document.createElement("span");
    track.className = "language-track";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "language-fill";
    fill.style.width = `${item.percentage}%`;
    fill.style.backgroundColor = colorFor(item.name, index);
    track.append(fill);
    row.append(label, details, track);
    legend.append(row);
  }
  container.append(legend);
}
