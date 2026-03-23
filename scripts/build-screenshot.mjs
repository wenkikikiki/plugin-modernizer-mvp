import { promises as fs } from "node:fs";
import path from "node:path";

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

const repoRoot = process.cwd();
const distDir = path.join(repoRoot, "dist");
const dataset = JSON.parse(
  await fs.readFile(path.join(distDir, "data", "summary.json"), "utf8")
);

const metrics = [
  ["Total migrations", String(dataset.overview.totalMigrations)],
  ["Failed migrations", String(dataset.overview.failedMigrations)],
  ["Success rate", `${dataset.overview.successRate.toFixed(2)}%`],
  ["Total PRs", String(dataset.overview.totalPRs)],
  ["Merged PRs", String(dataset.overview.mergedPRs)]
];

const rows = dataset.plugins.slice(0, 5);

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1600" height="980" viewBox="0 0 1600 980" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="1600" height="980" fill="#F6F0E6"/>
  <rect x="36" y="36" width="1528" height="908" rx="28" fill="url(#panel)"/>
  <rect x="36" y="36" width="1528" height="908" rx="28" stroke="#1D2733" stroke-opacity="0.12"/>
  <text x="84" y="120" fill="#A15022" font-size="22" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">Jenkins GSoC MVP</text>
  <text x="84" y="180" fill="#1D2733" font-size="54" font-weight="700" font-family="'Iowan Old Style', 'Palatino Linotype', serif">Plugin Modernizer Stats Visualization</text>
  <text x="84" y="220" fill="#475467" font-size="24" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">Build-time view over metadata-plugin-modernizer with overview, triage table, and detail stubs.</text>
  ${metrics
    .map((metric, index) => {
      const x = 84 + index * 286;
      return `
        <rect x="${x}" y="276" width="250" height="140" rx="22" fill="#FFF9F1"/>
        <text x="${x + 28}" y="320" fill="#A15022" font-size="18" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">${escapeXml(metric[0])}</text>
        <text x="${x + 28}" y="380" fill="#1D2733" font-size="42" font-weight="700" font-family="'Iowan Old Style', 'Palatino Linotype', serif">${escapeXml(metric[1])}</text>
      `;
    })
    .join("")}
  <rect x="84" y="470" width="1432" height="402" rx="24" fill="#FFFDF8"/>
  <text x="116" y="526" fill="#1D2733" font-size="30" font-weight="700" font-family="'Iowan Old Style', 'Palatino Linotype', serif">Top recent plugins</text>
  <text x="116" y="570" fill="#475467" font-size="18" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">Preview rows from the generated filterable table.</text>
  ${rows
    .map((plugin, index) => {
      const y = 626 + index * 52;
      return `
        <text x="116" y="${y}" fill="#1D2733" font-size="22" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">${escapeXml(plugin.pluginName)}</text>
        <text x="472" y="${y}" fill="#1D2733" font-size="22" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">${plugin.totalMigrations}</text>
        <text x="628" y="${y}" fill="#1D2733" font-size="22" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">${plugin.successCount}</text>
        <text x="772" y="${y}" fill="#C4320A" font-size="22" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">${plugin.failureCount}</text>
        <text x="916" y="${y}" fill="#475467" font-size="20" font-family="'Avenir Next', 'Trebuchet MS', sans-serif">${escapeXml(plugin.latestTimestampDisplay)}</text>
      `;
    })
    .join("")}
  <defs>
    <linearGradient id="panel" x1="36" y1="36" x2="1564" y2="944" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FFF5E6"/>
      <stop offset="1" stop-color="#F3FAF7"/>
    </linearGradient>
  </defs>
</svg>
`;

await fs.writeFile(path.join(distDir, "overview-screenshot.svg"), svg, "utf8");
console.log("Wrote dist/overview-screenshot.svg");

