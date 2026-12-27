import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";

const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
if (process.env.GITHUB_SHA && process.env.GITHUB_SHA !== revision) throw new Error("Checkout revision mismatch");
if (process.env.GITHUB_ACTIONS && execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim()) {
  throw new Error("Refusing to label a modified checkout as a release");
}

// Only the same browser component used at /demo and its public imports belong in this artifact.
const result = await build({
  stdin: {
    contents: `import { createRoot } from "react-dom/client";
      import { DecisionLab } from "./src/components/decision-lab";
      createRoot(document.querySelector("#root")).render(<DecisionLab revision="${revision}" />);`,
    resolveDir: process.cwd(), loader: "tsx",
  },
  loader: { ".woff2": "file", ".svg": "file" }, bundle: true, platform: "browser", jsx: "automatic", minify: true,
  outfile: "out/lab.js", metafile: true, write: false,
});
for (const file of Object.keys(result.metafile.inputs)) {
  if (!/^(?:node_modules\/(?:react|react-dom|scheduler)\/|src\/(?:shared\/|components\/(?:decision-lab\.(?:tsx|css)|frame\.tsx|foundation\.css|ledger-block\.tsx|optics\.svg|inter-latin\.woff2)$)|<stdin>)/.test(file)) {
    throw new Error("Unexpected lab dependency: " + file);
  }
}
mkdirSync("out/api/version", { recursive: true });
for (const file of result.outputFiles) writeFileSync(file.path, file.contents);
// Match the committed text on Windows checkouts using core.autocrlf.
for (const [target, source] of [["icon.svg", "src/app/icon.svg"], ["notices.txt", "docs/THIRD_PARTY_NOTICES.md"]]) {
  writeFileSync("out/" + target, readFileSync(source, "utf8").replaceAll("\r\n", "\n"));
}
const version = JSON.stringify({ revision, scope: "public-lab" });
writeFileSync("out/api/version.json", version);
writeFileSync("out/api/version/index.html", version);
writeFileSync("out/index.html", `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'; font-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; connect-src 'none'">
<link rel="icon" href="./icon.svg">
<title>AXIOM — Financial Black Box for AI</title><link rel="stylesheet" href="./lab.css">
<script defer src="./lab.js"></script></head>
<body class="ax-public"><div id="root"><p>Loading AXIOM…</p><noscript>Enable JavaScript for local verification.</noscript></div></body></html>`);
