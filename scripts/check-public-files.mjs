import { execFileSync } from "node:child_process";

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
const blocked = /(^|\/)(?:\.env(?!\.example$)|\.idea\/|\.vscode\/|test_snapshots\/|graphify-out\/|artifacts\/|private\/|recovery\/|AGENTS\.md$|CODEX_RULES\.md$|(?:mission|progress|internal|prompt)[_.-])|\.(?:pem|p12|pfx|key|log|zip|bundle|dump|sql\.gz|sqlite3?|bak|tsbuildinfo)$/i;
const allowedDocs = /^docs\/(?:(?:ARCHITECTURE|PROOF_BUNDLE_FORMAT|PUBLIC_SETUP|STELLAR|SUBMISSION_PERIOD_PROVENANCE|THIRD_PARTY_NOTICES)\.md|axiom\.svg|governance\.png)$/;
const rejected = files.filter((file) => blocked.test(file)
  || (file.startsWith("docs/") && !allowedDocs.test(file))
  || (file.endsWith(".json") && !["package.json", "package-lock.json", "tsconfig.json"].includes(file)));
if (rejected.length) {
  console.error("Review these files before publication:", rejected);
  process.exitCode = 1;
}
