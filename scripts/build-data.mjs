import { promises as fs } from "node:fs";
import path from "node:path";
import { buildDataset } from "./lib/metadata.js";

const repoRoot = process.cwd();
const metadataRepoPath = path.resolve(
  repoRoot,
  process.env.METADATA_REPO_PATH ?? "../metadata-plugin-modernizer"
);
const distDataDir = path.join(repoRoot, "dist", "data");

const dataset = await buildDataset(metadataRepoPath);

await fs.mkdir(distDataDir, { recursive: true });
await fs.writeFile(
  path.join(distDataDir, "summary.json"),
  `${JSON.stringify(dataset, null, 2)}\n`,
  "utf8"
);

console.log(
  `Wrote dataset for ${dataset.plugins.length} plugins from ${metadataRepoPath}`
);

