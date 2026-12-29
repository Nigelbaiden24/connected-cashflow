// Copies the app's screens into the Stanford Berkswell project, where the members' area shows them. Run it after changing src/app or src/alerts.
// Usage: npm run copy:site -- [folder of the Stanford Berkswell project]
// That project calls the same chart library "recharts-v2", because its own pages use a newer one.
// host.tsx and host.ts hold everything that differs between the two projects, so they are never copied.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const site = process.argv[2] ?? join(homedir(), "sb-merge"), to = join(site, "src/flowpulse");
if (!existsSync(to)) { console.error(`No Stanford Berkswell project at ${site}`); process.exit(1); }
const files = (d, at = "") => readdirSync(join(d, at)).flatMap((f) => { const p = join(at, f); return statSync(join(d, p)).isDirectory() ? files(d, p) : [p]; });
const keep = (f) => /^host\.tsx?$/.test(f);
let n = 0;
for (const part of ["app", "alerts"]) {
  const from = join("src", part), dest = join(to, part);
  mkdirSync(dest, { recursive: true });
  const mine = files(from).filter((f) => !keep(f));
  for (const old of files(dest)) if (!keep(old) && !mine.includes(old)) rmSync(join(dest, old));
  for (const f of mine) {
    mkdirSync(join(dest, f, ".."), { recursive: true });
    if (/\.(tsx?|css)$/.test(f)) writeFileSync(join(dest, f), readFileSync(join(from, f), "utf8").replaceAll('"@/', '"@flowpulse/').replaceAll('from "recharts"', 'from "recharts-v2"')); else cpSync(join(from, f), join(dest, f));
    n++;
  }
}
console.log(`${n} files copied to ${to}`);
