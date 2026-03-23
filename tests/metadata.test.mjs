import test from "node:test";
import assert from "node:assert/strict";
import {
  parseSummaryMarkdown,
  summarizePlugin,
  slugify
} from "../scripts/lib/metadata.js";

test("parseSummaryMarkdown extracts overview and PR metrics", () => {
  const summary = parseSummaryMarkdown(`
# Jenkins Plugin Modernizer Report
Generated on: 2026-03-22 00:51:34 UTC

## Overview
- **Total Migrations**: 1244
- **Failed Migrations**: 587
- **Success Rate**: 52.81%

## Pull Request Statistics
| Status | Count | Percentage |
|--------|-------|------------|
| Total PRs | 541 | - |
| Open PRs | 91 | 16.82% |
| Closed PRs | 26 | 4.81% |
| Merged PRs | 424 | 78.37% |
`);

  assert.equal(summary.generatedOn, "2026-03-22 00:51:34 UTC");
  assert.equal(summary.totalMigrations, 1244);
  assert.equal(summary.failedMigrations, 587);
  assert.equal(summary.successRate, 52.81);
  assert.equal(summary.totalPRs, 541);
  assert.equal(summary.mergedPRs, 424);
});

test("summarizePlugin produces row-ready counts and latest migration", () => {
  const plugin = summarizePlugin({
    pluginName: "ansible",
    pluginRepository: "https://github.com/jenkinsci/ansible-plugin.git",
    migrations: [
      {
        timestamp: "2026-01-13T09-24-10",
        migrationName: "Upgrade core",
        migrationId: "io.jenkins.tools.pluginmodernizer.UpgradeToRecommendCoreVersion",
        migrationStatus: "success",
        pullRequestStatus: "merged",
        pullRequestUrl: "https://github.com/example/pull/1",
        targetBaseline: "2.479",
        additions: 10,
        deletions: 2
      },
      {
        timestamp: "2026-01-13T09-18-51",
        migrationName: "Setup Jenkinsfile",
        migrationId: "io.jenkins.tools.pluginmodernizer.SetupJenkinsfile",
        migrationStatus: "fail",
        pullRequestStatus: "open",
        targetBaseline: "2.361",
        additions: 4,
        deletions: 1
      },
      {
        timestamp: "2026-01-13T09-10-00",
        migrationName: "Legacy migration",
        migrationId: "io.jenkins.tools.pluginmodernizer.LegacyRecipe",
        pullRequestStatus: "closed",
        targetBaseline: "2.346",
        additions: 1,
        deletions: 1
      }
    ]
  });

  assert.equal(plugin.slug, "ansible");
  assert.equal(plugin.totalMigrations, 3);
  assert.equal(plugin.successCount, 1);
  assert.equal(plugin.failureCount, 1);
  assert.equal(plugin.unknownCount, 1);
  assert.equal(plugin.latestMigration, "Upgrade core");
  assert.equal(plugin.latestMigrationStatus, "success");
  assert.equal(plugin.mergedPRCount, 1);
  assert.equal(plugin.openPRCount, 1);
});

test("slugify collapses separators", () => {
  assert.equal(slugify("Office 365 Connector"), "office-365-connector");
});
