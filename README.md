# Plugin Modernizer Stats Visualization MVP

Small static prototype for the Jenkins GSoC project idea "Plugin Modernizer Stats Visualization".

## What it does

- Ingests data at build time from the sibling `metadata-plugin-modernizer` repository.
- Generates a single overview page with ecosystem metrics, recent activity, and a filterable plugin table.
- Generates one detail page per plugin with a stub drill-down view.
- Produces a simple screenshot artifact for public updates.

## Requirements

- Node.js 20+ (Node 22 recommended)
- The sibling `metadata-plugin-modernizer` repository, or a custom path supplied with `METADATA_REPO_PATH`

## Commands

```sh
npm test
npm run build
npm run preview
```

## Data source

By default the build reads from `../metadata-plugin-modernizer`. Override with:

```sh
METADATA_REPO_PATH=/path/to/metadata-plugin-modernizer npm run build
```

