import { promises as fs } from "node:fs";
import path from "node:path";

function parseIntegerMetric(markdown, label) {
  const expression = new RegExp(`\\*\\*${label}\\*\\*:\\s+([0-9]+)`);
  const match = markdown.match(expression);

  if (!match) {
    throw new Error(`Could not find metric "${label}" in summary markdown.`);
  }

  return Number.parseInt(match[1], 10);
}

function parsePercentageMetric(markdown, label) {
  const expression = new RegExp(`\\*\\*${label}\\*\\*:\\s+([0-9]+(?:\\.[0-9]+)?)%`);
  const match = markdown.match(expression);

  if (!match) {
    throw new Error(`Could not find metric "${label}" in summary markdown.`);
  }

  return Number.parseFloat(match[1]);
}

function parseTableMetric(markdown, label) {
  const expression = new RegExp(`\\|\\s+${label}\\s+\\|\\s+([0-9]+)\\s+\\|`);
  const match = markdown.match(expression);

  if (!match) {
    throw new Error(`Could not find table metric "${label}" in summary markdown.`);
  }

  return Number.parseInt(match[1], 10);
}

export function normalizeTimestamp(timestamp) {
  if (!timestamp) {
    return null;
  }

  return timestamp.replace(/T(\d{2})-(\d{2})-(\d{2})$/, "T$1:$2:$3Z");
}

export function toDisplayTimestamp(timestamp) {
  const normalized = normalizeTimestamp(timestamp);

  if (!normalized) {
    return "Unknown";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC"
  }).format(new Date(normalized));
}

export function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function parseSummaryMarkdown(markdown) {
  const generatedOnMatch = markdown.match(/Generated on:\s+([^\n]+)/);

  if (!generatedOnMatch) {
    throw new Error('Could not find "Generated on" in summary markdown.');
  }

  return {
    generatedOn: generatedOnMatch[1].trim(),
    totalMigrations: parseIntegerMetric(markdown, "Total Migrations"),
    failedMigrations: parseIntegerMetric(markdown, "Failed Migrations"),
    successRate: parsePercentageMetric(markdown, "Success Rate"),
    totalPRs: parseTableMetric(markdown, "Total PRs"),
    mergedPRs: parseTableMetric(markdown, "Merged PRs")
  };
}

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

function countBy(items, selector) {
  return items.reduce((accumulator, item) => {
    const key = selector(item);
    accumulator[key] = (accumulator[key] ?? 0) + 1;
    return accumulator;
  }, {});
}

export function summarizePlugin(pluginData) {
  const migrations = [...pluginData.migrations].sort((left, right) => {
    const leftTime = Date.parse(normalizeTimestamp(left.timestamp) ?? "");
    const rightTime = Date.parse(normalizeTimestamp(right.timestamp) ?? "");
    return rightTime - leftTime;
  });
  const successCount = migrations.filter(
    (migration) => migration.migrationStatus === "success"
  ).length;
  const failureCount = migrations.filter(
    (migration) => migration.migrationStatus === "fail"
  ).length;
  const unknownCount = migrations.filter((migration) => !migration.migrationStatus).length;
  const prStatusCounts = countBy(
    migrations.filter((migration) => migration.pullRequestStatus),
    (migration) => migration.pullRequestStatus
  );
  const latestMigration = migrations[0] ?? null;

  return {
    slug: slugify(pluginData.pluginName),
    pluginName: pluginData.pluginName,
    pluginRepository: pluginData.pluginRepository,
    totalMigrations: migrations.length,
    successCount,
    failureCount,
    unknownCount,
    latestTimestamp: latestMigration?.timestamp ?? null,
    latestTimestampDisplay: toDisplayTimestamp(latestMigration?.timestamp ?? null),
    latestMigration: latestMigration?.migrationName ?? "No migrations recorded",
    latestMigrationId: latestMigration?.migrationId ?? null,
    latestMigrationStatus: latestMigration?.migrationStatus ?? "unknown",
    latestPullRequestStatus: latestMigration?.pullRequestStatus ?? "unknown",
    mergedPRCount: prStatusCounts.merged ?? 0,
    openPRCount: prStatusCounts.open ?? 0,
    closedPRCount: prStatusCounts.closed ?? 0,
    recentMigrations: migrations.slice(0, 6).map((migration) => ({
      timestamp: migration.timestamp,
      timestampDisplay: toDisplayTimestamp(migration.timestamp),
      migrationName: migration.migrationName,
      migrationId: migration.migrationId,
      migrationStatus: migration.migrationStatus,
      pullRequestStatus: migration.pullRequestStatus ?? "unknown",
      pullRequestUrl: migration.pullRequestUrl ?? null,
      targetBaseline: migration.targetBaseline || "n/a",
      additions: migration.additions ?? 0,
      deletions: migration.deletions ?? 0
    }))
  };
}

async function findPluginReportPaths(metadataRepoPath) {
  const topLevelEntries = await fs.readdir(metadataRepoPath, { withFileTypes: true });
  const reportPaths = [];

  for (const entry of topLevelEntries) {
    if (!entry.isDirectory()) {
      continue;
    }

    if (entry.name.startsWith(".") || entry.name === "reports") {
      continue;
    }

    const reportPath = path.join(
      metadataRepoPath,
      entry.name,
      "reports",
      "aggregated_migrations.json"
    );

    try {
      await fs.access(reportPath);
      reportPaths.push(reportPath);
    } catch {
      continue;
    }
  }

  return reportPaths.sort();
}

async function readRecipeHighlights(metadataRepoPath) {
  const recipesDir = path.join(metadataRepoPath, "reports", "recipes");
  const recipeFiles = (await fs.readdir(recipesDir))
    .filter((fileName) => fileName.endsWith(".json"))
    .sort();
  const recipes = [];

  for (const fileName of recipeFiles) {
    const recipe = await readJson(path.join(recipesDir, fileName));
    recipes.push({
      recipeId: recipe.recipeId,
      totalApplications: recipe.totalApplications,
      successCount: recipe.successCount,
      failureCount: recipe.failureCount
    });
  }

  return recipes.sort((left, right) => {
    if (right.failureCount !== left.failureCount) {
      return right.failureCount - left.failureCount;
    }

    return right.totalApplications - left.totalApplications;
  });
}

export async function buildDataset(metadataRepoPath) {
  const summaryPath = path.join(metadataRepoPath, "reports", "summary.md");
  const summaryMarkdown = await fs.readFile(summaryPath, "utf8");
  const summary = parseSummaryMarkdown(summaryMarkdown);
  const reportPaths = await findPluginReportPaths(metadataRepoPath);
  const plugins = [];

  for (const reportPath of reportPaths) {
    const pluginData = await readJson(reportPath);
    plugins.push(summarizePlugin(pluginData));
  }

  plugins.sort((left, right) => {
    const leftTime = Date.parse(normalizeTimestamp(left.latestTimestamp) ?? "");
    const rightTime = Date.parse(normalizeTimestamp(right.latestTimestamp) ?? "");

    if (rightTime !== leftTime) {
      return rightTime - leftTime;
    }

    return right.totalMigrations - left.totalMigrations;
  });

  const recentActivity = plugins
    .flatMap((plugin) =>
      plugin.recentMigrations.map((migration) => ({
        pluginName: plugin.pluginName,
        pluginSlug: plugin.slug,
        pluginRepository: plugin.pluginRepository,
        ...migration
      }))
    )
    .sort((left, right) => {
      const leftTime = Date.parse(normalizeTimestamp(left.timestamp) ?? "");
      const rightTime = Date.parse(normalizeTimestamp(right.timestamp) ?? "");
      return rightTime - leftTime;
    })
    .slice(0, 8);

  const computedTotalMigrations = plugins.reduce(
    (total, plugin) => total + plugin.totalMigrations,
    0
  );
  const computedFailedMigrations = plugins.reduce(
    (total, plugin) => total + plugin.failureCount,
    0
  );
  const recipeHighlights = await readRecipeHighlights(metadataRepoPath);
  const mostActivePlugin = [...plugins].sort(
    (left, right) => right.totalMigrations - left.totalMigrations
  )[0];
  const mostFailingPlugin = [...plugins].sort(
    (left, right) => right.failureCount - left.failureCount
  )[0];

  return {
    generatedAt: new Date().toISOString(),
    sourceGeneratedOn: summary.generatedOn,
    sourceRepoPath: metadataRepoPath,
    overview: {
      totalPlugins: plugins.length,
      totalMigrations: summary.totalMigrations,
      failedMigrations: summary.failedMigrations,
      successRate: summary.successRate,
      totalPRs: summary.totalPRs,
      mergedPRs: summary.mergedPRs
    },
    validation: {
      computedTotalMigrations,
      computedFailedMigrations,
      summaryMatchesComputed:
        computedTotalMigrations === summary.totalMigrations &&
        computedFailedMigrations === summary.failedMigrations
    },
    highlights: {
      topFailureRecipes: recipeHighlights.slice(0, 5),
      mostActivePlugin,
      mostFailingPlugin,
      recentActivity
    },
    methodology: [
      "Overview counts come from reports/summary.md to mirror the published metadata report.",
      "Plugin rows are derived from each plugin's reports/aggregated_migrations.json file.",
      "Success and failure counts are based on migrationStatus; PR counts are not one-to-one with migrations.",
      "Records with missing migrationStatus stay in total migration counts but are excluded from fail/success rollups.",
      "Timestamps are displayed in UTC and normalized from the metadata file naming format."
    ],
    plugins
  };
}
