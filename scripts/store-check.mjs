// Run `npm run store:check` before sending a build to a store. It stops on anything known to cause a refusal.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
const read = (p) => readFileSync(p, "utf8"), wrong = [], ask = (ok, text) => { if (!ok) wrong.push(text); };
const png = (p) => { if (!existsSync(p)) return null; const b = readFileSync(p); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), clear: [4, 6].includes(b[25]) }; };
const files = (d) => (existsSync(d) ? readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? files(p) : [p]; }) : []);

const legal = read("src/app/legal.ts");
for (const [key, name] of [["legalName", "owner's or company's legal name"], ["address", "owner's or company's address"], ["icoNumber", "ICO registration number"]]) ask(!new RegExp(`${key}: ""`).test(legal), `src/app/legal.ts: the ${name} is missing from the privacy notice`);

const text = existsSync("store/listing.md") ? read("store/listing.md") : "";
const field = (name) => text.match(new RegExp(`## ${name}\\n+([\\s\\S]*?)(?=\\n## |$)`))?.[1].trim() ?? "";
for (const [name, max] of [["Name", 30], ["Apple subtitle", 30], ["Google short description", 80], ["Apple keywords", 100], ["Full description", 4000]]) ask(field(name) && field(name).length <= max, `store/listing.md: "${name}" is ${field(name).length} characters, and the most is ${max}`);

for (const [p, w, h] of [["ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", 1024, 1024], ["store/google/icon-512.png", 512, 512], ["store/google/feature-1024x500.png", 1024, 500]]) { const i = png(p); ask(i && i.w === w && i.h === h && !i.clear, `${p} must be ${w} x ${h} with no transparency`); }
for (const shop of ["google", "apple"]) ask(files(`store/${shop}/screens`).filter((f) => f.endsWith(".png")).length >= 2, `store/${shop}/screens needs at least two pictures of the real app`);

ask(existsSync("android/key.properties"), "android/key.properties (the Android upload key) is missing");
ask(!/DEVELOPMENT_TEAM = "";/.test(read("ios/App/App.xcodeproj/project.pbxproj")) && /DEVELOPMENT_TEAM/.test(read("ios/App/App.xcodeproj/project.pbxproj")), "The iPhone project has no Apple developer team yet");
const web = files("dist").filter((f) => /\.(js|html)$/.test(f));
ask(web.length > 0, "Run npm run build:mobile first");
for (const f of web) if (/create-checkout-session|create-report-payment|buy\.stripe\.com|checkout\.stripe\.com/.test(read(f))) wrong.push(`${f} contains a payment page, which the stores don't allow for digital content`);

if (wrong.length) { console.error(`Not ready for the stores:\n- ${wrong.join("\n- ")}`); process.exit(1); }
console.log("Ready to send.");
