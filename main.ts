// DealHound entry for black-friday-deal-finder-01 (Node 22, stdlib only).
//
// The site lives in app/ next to this file: plain static files, ES modules,
// no build step, no network loads. This program hands it in: it copies app/
// and screenshots/ into the output directory and writes dossier.json with
// the vendored make.fun library, exactly the dossier the scorer rebuilds
// and compares byte for byte. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-frontend.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Refuse to run without the site's entry point: a missing index.html
// would hand in an empty app.
if (!existsSync(join(here, "app", "index.html"))) {
  throw new Error("app/index.html is missing — refusing to build the dossier");
}

// The grader runs as an unprivileged user on a read-only filesystem with a
// writable /output mount, so never remove /output itself — mkdir + copy is
// enough because the grader guarantees an empty /output.
mkdirSync(outDir, { recursive: true });
cpSync(join(here, "app"), join(outDir, "app"), { recursive: true });

const shotsDir = join(here, "screenshots");
mkdirSync(join(outDir, "screenshots"), { recursive: true });
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outDir, "screenshots"), { recursive: true });
}

// Caps mirror the gate in the kit's RULES.txt: at most 4 screenshots of at
// most 256 KiB, at most 993 files / 16 MiB under app/, dossier text capped
// at 160 KiB. buildDossier refuses anything over those limits.
writeFileSync(
  join(outDir, "dossier.json"),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);
