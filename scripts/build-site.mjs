import { promises as fs } from "node:fs";
import path from "node:path";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function metricCard(label, value, note) {
  return `
    <article class="metric-card">
      <p class="eyebrow">${escapeHtml(label)}</p>
      <p class="metric-value">${escapeHtml(value)}</p>
      <p class="metric-note">${escapeHtml(note)}</p>
    </article>
  `;
}

function statusTone(plugin) {
  return plugin.failureCount > 0 || plugin.unknownCount > 0 ? "attention" : "steady";
}

function statusLabel(plugin) {
  if (plugin.failureCount > 0) {
    return "Needs attention";
  }

  if (plugin.unknownCount > 0) {
    return "Status gaps present";
  }

  return "Clean run history";
}

function renderTableRows(plugins) {
  return plugins
    .map(
      (plugin) => `
        <tr
          data-search="${escapeHtml(
            `${plugin.pluginName} ${plugin.latestMigration} ${plugin.pluginRepository}`.toLowerCase()
          )}"
          data-status="${plugin.failureCount > 0 || plugin.unknownCount > 0 ? "attention" : "clean"}"
        >
          <td>
            <a class="plugin-link" href="./plugins/${plugin.slug}.html">${escapeHtml(
              plugin.pluginName
            )}</a>
          </td>
          <td>${plugin.totalMigrations}</td>
          <td>${plugin.successCount}</td>
          <td>${plugin.failureCount}</td>
          <td>${escapeHtml(plugin.latestTimestampDisplay)}</td>
          <td>
            <span class="pill pill-${escapeHtml(plugin.latestMigrationStatus)}">${escapeHtml(
              plugin.latestMigration
            )}</span>
          </td>
          <td>
            <a class="repo-link" href="${escapeHtml(plugin.pluginRepository)}">${escapeHtml(
              plugin.pluginRepository.replace("https://github.com/", "")
            )}</a>
          </td>
        </tr>
      `
    )
    .join("");
}

function renderRecentActivity(items) {
  return items
    .map(
      (item) => `
        <li class="activity-item">
          <a href="./plugins/${item.pluginSlug}.html">${escapeHtml(item.pluginName)}</a>
          <strong>${escapeHtml(item.migrationName)}</strong>
          <span>${escapeHtml(item.timestampDisplay)}</span>
        </li>
      `
    )
    .join("");
}

function renderRecipeList(recipes) {
  return recipes
    .map(
      (recipe) => `
        <li class="recipe-item">
          <span>${escapeHtml(recipe.recipeId.split(".").at(-1))}</span>
          <strong>${recipe.failureCount} failures</strong>
        </li>
      `
    )
    .join("");
}

function shellPage({ title, description, body, relativeRoot = "." }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="stylesheet" href="${relativeRoot}/assets/styles.css" />
  </head>
  <body>
    ${body}
    <script type="module" src="${relativeRoot}/assets/app.js"></script>
  </body>
</html>
`;
}

function renderOverviewPage(dataset) {
  const successRateLabel = `${dataset.overview.successRate.toFixed(2)}%`;
  const mergedRate = (
    (dataset.overview.mergedPRs / dataset.overview.totalPRs) *
    100
  ).toFixed(1);

  return shellPage({
    title: "Plugin Modernizer Stats Visualization MVP",
    description: "Build-time prototype for exploring Jenkins plugin modernization progress.",
    body: `
      <main class="page-shell">
        <section class="hero">
          <div class="hero-copy">
            <p class="kicker">Jenkins GSoC MVP</p>
            <h1>Plugin modernizer stats that feel reviewable, not buried.</h1>
            <p class="hero-text">
              This prototype ingests the published metadata repository at build time and turns it into
              an overview, a triage-ready plugin table, and per-plugin drill-down stubs.
            </p>
            <div class="hero-meta">
              <span>Source report: ${escapeHtml(dataset.sourceGeneratedOn)}</span>
              <span>Computed totals ${dataset.validation.summaryMatchesComputed ? "match" : "differ from"} summary.md</span>
            </div>
          </div>
          <div class="hero-aside">
            <div class="signal-card signal-${statusTone(dataset.highlights.mostFailingPlugin)}">
              <p class="eyebrow">Biggest blocker</p>
              <h2>${escapeHtml(dataset.highlights.mostFailingPlugin.pluginName)}</h2>
              <p>${dataset.highlights.mostFailingPlugin.failureCount} failed migrations recorded.</p>
            </div>
            <div class="signal-card signal-steady">
              <p class="eyebrow">Most active plugin</p>
              <h2>${escapeHtml(dataset.highlights.mostActivePlugin.pluginName)}</h2>
              <p>${dataset.highlights.mostActivePlugin.totalMigrations} total migration attempts.</p>
            </div>
          </div>
        </section>

        <section class="metrics-grid">
          ${metricCard("Total migrations", dataset.overview.totalMigrations, "Published report total")}
          ${metricCard("Failed migrations", dataset.overview.failedMigrations, "Where triage pressure is highest")}
          ${metricCard("Success rate", successRateLabel, "Across all recorded migrations")}
          ${metricCard("Total PRs", dataset.overview.totalPRs, "PRs are not one-to-one with migrations")}
          ${metricCard("Merged PRs", dataset.overview.mergedPRs, `${mergedRate}% of recorded PRs have merged`)}
        </section>

        <section class="insight-grid">
          <article class="panel">
            <div class="panel-header">
              <p class="eyebrow">Recent activity</p>
              <h2>Latest migrations across the ecosystem</h2>
            </div>
            <ul class="activity-list">
              ${renderRecentActivity(dataset.highlights.recentActivity)}
            </ul>
          </article>
          <article class="panel">
            <div class="panel-header">
              <p class="eyebrow">Recipe hotspots</p>
              <h2>Failure-heavy recipes worth mentor review</h2>
            </div>
            <ul class="recipe-list">
              ${renderRecipeList(dataset.highlights.topFailureRecipes)}
            </ul>
          </article>
        </section>

        <section class="panel methodology-callout">
          <div class="panel-header">
            <p class="eyebrow">Methodology</p>
            <h2>Short note</h2>
          </div>
          <ul class="methodology-list">
            ${dataset.methodology
              .map((note) => `<li>${escapeHtml(note)}</li>`)
              .join("")}
          </ul>
          <a class="text-link" href="./methodology.html">Open the full methodology note</a>
        </section>

        <section class="panel">
          <div class="table-header">
            <div>
              <p class="eyebrow">Plugin table</p>
              <h2>Filterable plugin inventory</h2>
            </div>
            <div class="table-controls">
              <label class="search-box">
                <span>Search</span>
                <input id="plugin-search" type="search" placeholder="Try ansible, junit, or github" />
              </label>
              <div class="filter-group" aria-label="Plugin status filters">
                <button class="filter-button is-active" data-filter="all" type="button">All</button>
                <button class="filter-button" data-filter="attention" type="button">Attention</button>
                <button class="filter-button" data-filter="clean" type="button">Clean</button>
              </div>
            </div>
          </div>
          <p id="results-count" class="results-count">Showing ${dataset.plugins.length} plugins</p>
          <div class="table-wrap">
            <table class="plugin-table">
              <thead>
                <tr>
                  <th>pluginName</th>
                  <th>total migrations</th>
                  <th>successCount</th>
                  <th>failureCount</th>
                  <th>latestTimestamp</th>
                  <th>latestMigration</th>
                  <th>pluginRepository</th>
                </tr>
              </thead>
              <tbody>
                ${renderTableRows(dataset.plugins)}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    `
  });
}

function renderMethodologyPage(dataset) {
  return shellPage({
    title: "Methodology | Plugin Modernizer MVP",
    description: "How the prototype derives its metrics and plugin rows.",
    body: `
      <main class="page-shell narrow-shell">
        <section class="panel prose-panel">
          <a class="back-link" href="./index.html">Back to overview</a>
          <p class="kicker">Methodology note</p>
          <h1>How this MVP is built</h1>
          <p>
            The prototype reads the metadata repository during the build, not at runtime. That keeps the
            MVP deployable as a static site while still reflecting the latest committed modernization data.
          </p>
          <ul class="methodology-list">
            ${dataset.methodology
              .map((note) => `<li>${escapeHtml(note)}</li>`)
              .join("")}
          </ul>
          <p>
            Summary source timestamp: <strong>${escapeHtml(dataset.sourceGeneratedOn)}</strong>
          </p>
          <p>
            Validation cross-check:
            <strong>${dataset.validation.computedTotalMigrations}</strong> computed migrations and
            <strong>${dataset.validation.computedFailedMigrations}</strong> computed failures
            ${dataset.validation.summaryMatchesComputed ? "match" : "do not match"} the published summary.
          </p>
        </section>
      </main>
    `
  });
}

function renderDetailPage(plugin) {
  return shellPage({
    title: `${plugin.pluginName} | Plugin Modernizer MVP`,
    description: `Detail stub for ${plugin.pluginName} plugin modernization activity.`,
    relativeRoot: "..",
    body: `
      <main class="page-shell narrow-shell">
        <section class="panel plugin-hero">
          <a class="back-link" href="../index.html">Back to overview</a>
          <p class="kicker">Plugin detail stub</p>
          <h1>${escapeHtml(plugin.pluginName)}</h1>
          <p class="hero-text">
            This page is intentionally lightweight for the MVP: enough context to review a single plugin,
            plus a clear path for future charting and recipe-level drill-down.
          </p>
          <div class="detail-meta">
            <span class="status-chip status-${escapeHtml(
              statusTone(plugin)
            )}">${escapeHtml(statusLabel(plugin))}</span>
            <a class="text-link" href="${escapeHtml(plugin.pluginRepository)}">Repository</a>
            <span>Latest activity: ${escapeHtml(plugin.latestTimestampDisplay)}</span>
            ${
              plugin.unknownCount > 0
                ? `<span>Missing status values: ${plugin.unknownCount}</span>`
                : ""
            }
          </div>
        </section>

        <section class="metrics-grid detail-grid">
          ${metricCard("Total migrations", plugin.totalMigrations, "All recorded attempts")}
          ${metricCard("Successful", plugin.successCount, "migrationStatus = success")}
          ${metricCard("Failed", plugin.failureCount, "Requires investigation")}
          ${metricCard("Merged PRs", plugin.mergedPRCount, "Across recorded migrations")}
          ${metricCard("Open PRs", plugin.openPRCount, "Potential follow-up work")}
        </section>

        <section class="panel">
          <div class="panel-header">
            <p class="eyebrow">Recent migrations</p>
            <h2>Last recorded changes</h2>
          </div>
          <div class="migration-cards">
            ${plugin.recentMigrations
              .map(
                (migration) => `
                  <article class="migration-card">
                    <p class="eyebrow">${escapeHtml(migration.timestampDisplay)}</p>
                    <h3>${escapeHtml(migration.migrationName)}</h3>
                    <p>${escapeHtml(migration.migrationId)}</p>
                    <div class="migration-meta">
                      <span class="pill pill-${escapeHtml(
                        migration.migrationStatus
                      )}">${escapeHtml(migration.migrationStatus)}</span>
                      <span class="pill pill-neutral">${escapeHtml(
                        migration.pullRequestStatus
                      )}</span>
                    </div>
                  </article>
                `
              )
              .join("")}
          </div>
        </section>
      </main>
    `
  });
}

const repoRoot = process.cwd();
const distDir = path.join(repoRoot, "dist");
const assetsDir = path.join(repoRoot, "src", "assets");
const pluginsDir = path.join(distDir, "plugins");
const datasetPath = path.join(distDir, "data", "summary.json");
const dataset = JSON.parse(await fs.readFile(datasetPath, "utf8"));

await fs.mkdir(path.join(distDir, "assets"), { recursive: true });
await fs.mkdir(pluginsDir, { recursive: true });
await fs.copyFile(
  path.join(assetsDir, "styles.css"),
  path.join(distDir, "assets", "styles.css")
);
await fs.copyFile(
  path.join(assetsDir, "app.js"),
  path.join(distDir, "assets", "app.js")
);

await fs.writeFile(path.join(distDir, "index.html"), renderOverviewPage(dataset), "utf8");
await fs.writeFile(
  path.join(distDir, "methodology.html"),
  renderMethodologyPage(dataset),
  "utf8"
);

for (const plugin of dataset.plugins) {
  await fs.writeFile(
    path.join(pluginsDir, `${plugin.slug}.html`),
    renderDetailPage(plugin),
    "utf8"
  );
}

console.log(`Rendered ${dataset.plugins.length} plugin detail pages`);
