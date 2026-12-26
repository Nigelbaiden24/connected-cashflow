// The public version of an opportunity: enough to interest a buyer, nothing that lets them find it without us.
// The real record is readable only by admins and by members it has been released to (migration 20261224150000).
// This file is the leak check. The same file is used by the site (src/flowpulse/shared/anonymise.ts); keep them identical.
export interface PublicVersion {
  headline: string; summary: string; area: string;
  /** The explanation, what makes it attractive, and what to weigh up. */
  brief?: string | null; points?: string[]; weigh?: string | null;
  /** Numbers with a source. */
  figures?: { label: string; value: string; source: string }[];
  /** A market price for this kind of asset, used only while the item has no confirmed price. */
  guide?: { text: string; label: string; source: string } | null;
}
export interface RealDeal { title: string; location?: string | null; country?: string | null; category?: string | null; product_details?: Record<string, unknown> | null }

/** Places wide enough to be harmless, and other capitalised words that identify nothing. Everything else with a capital is treated as a name. */
const WIDE = new Set(`uk united kingdom england scotland wales northern ireland britain british english scottish welsh irish europe european eu western eastern southern central north south east west asia asian africa african america american americas latin
middle gulf mediterranean iberia iberian balkans balkan caribbean scandinavia nordic oceania pacific atlantic alps alpine baltic
usa us united states canada canadian mexico mexican brazil brazilian argentina chile colombia peru france french germany german italy italian spain spanish portugal portuguese greece greek malta maltese cyprus netherlands dutch belgium belgian
switzerland swiss austria austrian poland polish romania romanian bulgaria bulgarian croatia croatian serbia bosnia herzegovina hungary hungarian czech slovakia slovenia sweden swedish norway norwegian denmark danish finland finnish iceland estonia latvia lithuania
turkey turkish georgia georgian ukraine israel israeli emirates uae saudi arabia qatar bahrain oman egypt egyptian morocco moroccan tunisia nigeria nigerian ghana kenya kenyan tanzania tanzanian zambia zambian rwanda uganda ethiopia south-african
india indian china chinese japan japanese korea korean taiwan taiwanese singapore malaysia malaysian thailand thai vietnam vietnamese indonesia indonesian philippines hong kong australia australian zealand
january february march april may june july august september october november december victorian edwardian georgian i ai esg eu-wide hmo gbp usd eur nhs vat ftse-listed`.split(/\s+/));
/** Ordinary words that often start a title. They are only checked at the start of a sentence, where a capital proves nothing. */
const PLAIN = new Set(`a an the this that these those one two three four five six ten hundred both each it its and or but with without for from in on at of to by as over under near close about around after before
new old early late rare fine physical digital private public prime premium luxury modern historic traditional rural urban coastal beachfront riverfront regional national international global strategic direct listed unlisted small large mid-sized
property properties real estate land plot plots site sites home homes house houses villa villas flat flats apartment apartments condo residential commercial retail office offices industrial logistics warehouse warehousing hotel hospitality holiday resort student workforce affordable multi-family
mixed-use development development-ready investment income yield rental rent tenant tenanted portfolio fund funds finance financing bond bonds royalty royalties songwriter catalogue music business businesses company companies trading
greenfield brownfield off-plan mint minted regeneration restoration plan plans
gold silver platinum palladium copper bullion bar bars coin coins metal metals precious commodity commodities futures exchange-traded farm farmland agricultural energy infrastructure
car cars vehicle racing road classic collector watch watches timepiece art painting print wine whisky case cask bottle collectable collectible trainer handbag
stock share shares crypto coin network protocol token software healthcare engineering bank lender supplier maker manufacturer specialist profitable growing established independent owner family buyers buyer
residence housing distribution distributor park garage tower building project strategy contract round rounds convertible complex potential digital app market opportunity asset offer sale share stake group
short term long mid mixed use build built let buy sell make made value growth demand supply storage delivery transport technology medical data payment lending mining oil gas solar wind battery water food
sports sport racing model edition limited special design series original signed graded certified vintage antique steel leather bronze oak malt grape barrel cellar boat yacht aircraft jet motorcycle
short-stay serviced planning unplanned emerging established village city town farmstead residency golden visa programme program savings storage vault vaulted account platform lease leasing`.split(/\s+/));

const words = (t: string): string[] => t.match(/[\p{L}][\p{L}\p{N}'’&.-]*[\p{L}\p{N}]|[\p{L}]/gu) ?? [];
const low = (w: string) => w.toLowerCase().replace(/['’]s$/, "").replace(/[.]+$/, "");
const known = (p: string) => PLAIN.has(p) || WIDE.has(p) || (p.endsWith("s") && PLAIN.has(p.slice(0, -1))) || (p.endsWith("ies") && PLAIN.has(p.slice(0, -3) + "y"));
const plainOf = (w: string) => { const l = low(w); return known(l) || l.split("-").every(known); };
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Names held in the record itself: the seller, the website, a share code. */
function heldNames(d: RealDeal): string[] {
  const p = d.product_details ?? {}, out: string[] = [];
  for (const k of ["company", "company_name", "seller", "seller_name", "broker", "agent", "developer", "brand", "maker", "model", "artist", "code", "symbol", "ticker", "source_website", "address", "city", "postcode"]) if (typeof p[k] === "string") out.push(...words(p[k] as string));
  for (const k of ["source_url", "url"]) try { out.push(new URL(String(p[k])).hostname.replace(/^www\./, "").split(".")[0]!); } catch { /* none */ }
  return out;
}

const HYPE = /\b(guarantee[ds]?|risk[- ]free|undervalued|bargain|can'?t lose|no risk|high returns?|once[- ]in[- ]a[- ]lifetime|act (now|fast)|don'?t miss|must[- ]buy|sure to rise|will (rise|double|grow in value))\b/i;
/** Shares, funds, futures and lending are regulated: they may be explained, never promoted. */
export const regulatedLike = (d: RealDeal) => /^(stocks|crypto|mini_bonds|capital_protected_notes|copy_trading|fractional_pe_vc|private_market_platforms|thematics_packaged)$/.test(d.category ?? "") || /\b(funds?|etfs?|futures|bonds?|shares?|securities|loan notes?|lease program(me)?|royalty streams)\b|\btrust \([a-z]+\)/i.test(d.title);

/** What is wrong with a public version, in words an admin (or the writer) can act on. Empty means nothing was found. */
export function leaks(v: PublicVersion, deal: RealDeal): string[] {
  const out = new Set<string>(), all = [v.headline, v.summary, v.brief, ...(v.points ?? []), v.weigh, ...(v.figures ?? []).map((f) => f.label), v.guide?.label].filter(Boolean).join(". ");
  if (v.headline.trim().length < 8 || v.headline.length > 90) out.add("The headline should be 8 to 90 characters.");
  if (v.summary.trim().length < 20 || v.summary.length > 320) out.add("The summary should be 20 to 320 characters.");
  if ((v.brief ?? "").length > 600 || (v.weigh ?? "").length > 300) out.add("Keep the explanation under 600 characters and the caution under 300.");
  const hype = all.match(HYPE); if (hype) out.add(`"${hype[0]}" promises too much.`);
  if (v.points?.length && regulatedLike(deal)) out.add("This looks like a regulated investment, so explain it without saying what makes it attractive.");
  if (v.points?.length && !v.weigh) out.add("Say what to weigh up as well as what makes it attractive.");
  if ((v.figures ?? []).some((f) => !f.label || !f.value || !f.source) || (v.guide && !(v.guide.text && v.guide.label && v.guide.source))) out.add("Every number needs a label and a source.");
  if (/https?:|www\.|@|\b[a-z0-9-]+\.(com|co|uk|net|org|io|eu|es|it|pt|gr|app)\b/i.test(`${all} ${v.area}`)) out.add("It contains a web or email address.");
  // Places in the record are secret unless they are a whole country or wider.
  const places = [...words(`${d(deal.location)} ${d(deal.country)}`)].filter((w) => /^\p{Lu}/u.test(w) && w.length > 2 && !plainOf(w) && !/^(global|multiple|nationwide|zones?|vaults?|marketplace|sales|sealed|auction|distribution|streets?|towns?|locations?|villages|areas?|multi-region|strategic|growth|high)$/i.test(w));
  const secret = new Set([...places, ...heldNames(deal).filter((w) => w.length > 1 && !plainOf(w))].map((w) => fold(low(w))));
  // A made-up or foreign word from the title is a giveaway in lower case too. Ordinary ones ("villa") are not.
  for (const w of words(deal.title)) if (/^\p{Lu}/u.test(w) && !plainOf(w)) secret.add(fold(low(w)));
  for (const w of words(`${all} ${v.area}`)) if (secret.has(fold(low(w)))) out.add(`"${w}" gives away who or where it is.`);
  for (const w of words(v.area)) if (/^\p{Lu}/u.test(w) && !WIDE.has(low(w)) && !/^(global|worldwide|online)$/i.test(w)) out.add(`The area should be a country or wider: "${w}".`);
  const titleNames = new Set(words(deal.title).filter((w) => /^\p{Lu}/u.test(w) && !plainOf(w)).map((w) => fold(low(w))));
  for (const sentence of all.split(/[.!?:]\s+/)) {
    words(sentence).forEach((w, i) => {
      if (!/\p{Lu}/u.test(w) || WIDE.has(low(w)) || w.split("-").every((p) => WIDE.has(low(p)) || !/\p{Lu}/u.test(p))) return; // "UK-listed" is fine, "Rolex-made" isn't
      if (i > 0 || /\p{Lu}.*\p{Lu}/u.test(w)) out.add(`"${w}" looks like a name.`);
      else if (titleNames.has(fold(low(w)))) out.add(`"${w}" is taken from the real title.`);
    });
  }
  // Exact figures can be searched for. Decades are fine.
  const titled = new Set((deal.title.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]/g, "")).filter((n) => n.length > 1));
  for (const m of all.matchAll(/\d[\d,.]*\d|\d/g)) {
    const n = m[0].replace(/[,.]/g, ""), decade = /^(1[5-9]|20)\d0$/.test(n) && all[m.index! + m[0].length] === "s";
    if (!decade && (n.length > 3 || titled.has(n))) out.add(`"${m[0]}" is an exact figure that could be searched for.`);
  }
  return [...out];
}
function d(v: unknown): string { return typeof v === "string" ? v : ""; }

/** The reference a visitor quotes. The admin's list shows the same one. */
export const refOf = (id: string) => `SB-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
