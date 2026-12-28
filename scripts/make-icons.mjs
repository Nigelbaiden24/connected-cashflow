// Draws every icon, start-up picture and store graphic from one vector copy of the FlowPulse logo.
// Run: CHROME=/path/to/chrome-headless-shell node scripts/make-icons.mjs
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const CHROME = process.env.CHROME;
if (!CHROME || !existsSync(CHROME)) throw new Error("Set CHROME to a Chrome or chrome-headless-shell program.");
const root = resolve(import.meta.dirname, ".."), work = mkdtempSync(join(tmpdir(), "fp-icons-"));

// The logo's drawing area is 800 x 618, measured from flowpulse-logo.png.
const mark = (colour, hole) => `
  <g transform="translate(-137 -102)" fill="none" stroke="${colour}" stroke-linecap="round" stroke-linejoin="round">
    <path stroke-width="76" d="M175 682V250Q175 141 280 141H805Q898 141 898 250V345Q898 455 808 455H533V682M175 453H412"/>
    <path stroke-width="70" d="M350 319H762"/><path stroke-width="78" d="M771 329L786 296"/>
    <circle cx="786" cy="296" r="52" fill="${colour}" stroke="none"/><circle cx="786" cy="296" r="23" fill="${hole}" stroke="none"/>
  </g>`;
const BLUE = `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1583cc"/><stop offset="1" stop-color="#0a3d6b"/></linearGradient></defs>`;
/** share: how much of the width the logo takes. shape: full, round or none (see-through). */
const icon = (w, h, share, shape = "full", colour = "#fff") => {
  const s = (Math.min(w, h) * share) / 800, x = (w - 800 * s) / 2, y = (h - 618 * s) / 2;
  const back = shape === "none" ? "" : shape === "round" ? `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}" fill="url(#b)"/>` : `<rect width="${w}" height="${h}" fill="url(#b)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${BLUE}${back}<g transform="translate(${x} ${y}) scale(${s})">${mark(colour, shape === "none" ? "#0c5592" : "#0f62a0")}</g></svg>`;
};
/** Chrome draws the picture; ffmpeg then removes the transparency layer where the stores forbid one. */
function draw(file, w, h, body, clear = false) {
  const out = resolve(root, file), page = join(work, "p.html"), shot = join(work, "s.png");
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden;width:${w}px;height:${h}px;background:transparent}svg{display:block}</style>${body}`);
  // Very small windows are not honoured, so the window is never under 500 px and the picture is cropped.
  const W = Math.max(w, 500), H = Math.max(h, 500);
  execFileSync(CHROME, ["--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1", "--default-background-color=00000000", `--window-size=${W},${H}`, `--screenshot=${shot}`, `file://${page}`], { stdio: "ignore" });
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", shot, "-vf", `crop=${w}:${h}:0:0,format=${clear ? "rgba" : "rgb24"}`, "-frames:v", "1", out]);
  console.log(file);
}

// Web and installed web app
for (const n of [192, 512]) { draw(`public/icons/icon-${n}.png`, n, n, icon(n, n, 0.66)); draw(`public/icons/maskable-${n}.png`, n, n, icon(n, n, 0.52)); }
draw("public/icons/apple-touch-icon.png", 180, 180, icon(180, 180, 0.66));
draw("public/icons/favicon-48.png", 48, 48, icon(48, 48, 0.76));
draw("public/icons/badge-96.png", 96, 96, icon(96, 96, 0.86, "none"), true);

// iPhone and iPad
draw("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", 1024, 1024, icon(1024, 1024, 0.64));
draw("ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png", 2732, 2732, icon(2732, 2732, 0.16));
for (const n of [1, 2]) execFileSync("cp", [join(root, "ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png"), join(root, `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732-${n}.png`)]);

// Android: old-style icons, the layered icon's front, and the start-up pictures
const res = "android/app/src/main/res";
for (const [d, n] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
  draw(`${res}/mipmap-${d}/ic_launcher.png`, n, n, icon(n, n, 0.66));
  draw(`${res}/mipmap-${d}/ic_launcher_round.png`, n, n, icon(n, n, 0.58, "round"), true);
  const f = (n / 48) * 108; draw(`${res}/mipmap-${d}/ic_launcher_foreground.png`, f, f, icon(f, f, 0.4, "none"), true);
}
for (const d of readdirSync(join(root, res)).filter((x) => existsSync(join(root, res, x, "splash.png")))) {
  const png = readFileSync(join(root, res, d, "splash.png")), w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  draw(`${res}/${d}/splash.png`, w, h, icon(w, h, 0.34));
}

// Store pictures
draw("store/google/icon-512.png", 512, 512, icon(512, 512, 0.62));
const wide = (w, h, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${BLUE}<rect width="${w}" height="${h}" fill="url(#b)"/>
  <g transform="translate(${90 * k} ${(h - 618 * 0.36 * k) / 2}) scale(${0.36 * k})">${mark("#fff", "#0f62a0")}</g>
  <g font-family="Inter,Arial,sans-serif" fill="#fff"><text x="${440 * k}" y="${h / 2 - 14 * k}" font-size="${72 * k}" font-weight="700">FlowPulse</text>
  <text x="${443 * k}" y="${h / 2 + 32 * k}" font-size="${28 * k}" opacity=".9">by Stanford Berkswell</text>
  <text x="${443 * k}" y="${h / 2 + 84 * k}" font-size="${25 * k}" opacity=".9">Crypto facts, alerts and research</text></g></svg>`;
draw("store/google/feature-1024x500.png", 1024, 500, wide(1024, 500, 1));
draw("public/icons/share-1200x630.png", 1200, 630, wide(1200, 630, 1.17));
rmSync(work, { recursive: true, force: true });
