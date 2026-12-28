// Where the scraper looks, per Opportunity Intelligence category.
//   major      = well-known marketplaces, auction houses and platforms
//   specialist = smaller, long-established names
// Every address was opened on 2026-12-17 to confirm that it is live and still the same business. Sites that
// had closed or changed hands were left out. Being listed means "a known platform", not that a deal is sound.
// Companies found beyond this list go through verify.ts and are remembered in public.sourcing_sites.
// The sourcing network (network.ts, 2026-12-21) adds the open listing sites from the administrator's research.
import { NETWORK, scrapeTargets } from "./network.ts";

export interface SiteList { major: string[]; specialist: string[] }
const PROPERTY_AUCTIONS = ["allsop.co.uk", "sdlauctions.co.uk", "auctionhouse.co.uk"];
const BUSINESS = ["businessesforsale.com", "daltonsbusiness.com", "rightbiz.co.uk"];

export const DIRECTORY: Record<string, SiteList> = {
  real_estate: { major: ["rightmove.co.uk", "savills.co.uk", "knightfrank.co.uk", "onthemarket.com", ...PROPERTY_AUCTIONS], specialist: ["acuitus.co.uk", "barnardmarcusauctions.co.uk", "cliveemson.co.uk", "strettons.co.uk", "crowdproperty.com", "kuflink.com", "londonhouseexchange.com"] },
  overseas_property: { major: ["idealista.com", "kyero.com", "property24.com", "knightfrank.co.uk", "savills.co.uk"], specialist: ["green-acres.fr", "buyrentkenya.com", "jamesedition.com"] },
  land: { major: ["savills.co.uk", "knightfrank.co.uk", "rightmove.co.uk", "onthemarket.com"], specialist: ["woodlands.co.uk", "johnclegg.co.uk", "tilhill.com", "galbraithgroup.com", "carterjonas.co.uk", "plotfinder.net", "cliveemson.co.uk", "acretrader.com", "farmtogether.com"] },
  rent_to_rent: { major: ["openrent.co.uk", "spareroom.co.uk", "rightmove.co.uk"], specialist: ["daltonsbusiness.com", "rightbiz.co.uk"] },
  rent_to_sa: { major: ["businessesforsale.com", "rightmove.co.uk"], specialist: ["christie.com", "daltonsbusiness.com", "rightbiz.co.uk"] },
  commodities: { major: ["royalmint.com", "bullionvault.com", "bullionbypost.co.uk", "wisdomtree.eu"], specialist: ["chards.co.uk", "atkinsonsbullion.com", "goldmoney.com"] },
  alternatives: { major: ["moonfare.com", "wealthclub.co.uk", "hl.co.uk"], specialist: ["percent.com", "acretrader.com", "farmtogether.com", "kuflink.com"] },
  esg: { major: ["abundanceinvestment.com", "ethex.org.uk", "energiseafrica.com"], specialist: ["thriverenewables.co.uk", "lendahand.com", "downing.co.uk"] },
  fractional_pe_vc: { major: ["crowdcube.com", "europe.republic.com", "wefunder.com", "startengine.com"], specialist: ["syndicateroom.com", "sfccapital.com", "angelinvestmentnetwork.co.uk", "wealthclub.co.uk"] },
  private_market_platforms: { major: ["forgeglobal.com", "equityzen.com", "clarity.com", "moonfare.com"], specialist: ["jpjenkins.com", "assetmatch.com", "crowdcube.com"] },
  capital_protected_notes: { major: ["hl.co.uk"], specialist: ["meteoram.com", "idad.com"] },
  thematics_packaged: { major: ["justetf.com", "wisdomtree.eu", "globalxetfs.eu", "vaneck.com"], specialist: ["investengine.com"] },
  copy_trading: { major: ["etoro.com", "zulutrade.com"], specialist: ["darwinex.com", "collective2.com"] },
  royalties: { major: ["royaltyexchange.com", "songvest.com"], specialist: ["anotemusic.com", "jkbx.com"] },
  businesses: { major: [...BUSINESS, "bizbuysell.com", "flippa.com"], specialist: ["christie.com", "hiltonsmythe.com", "acquire.com", "empireflippers.com"] },
  mini_bonds: { major: ["abundanceinvestment.com", "ethex.org.uk"], specialist: ["energiseafrica.com", "lendahand.com", "downing.co.uk"] },
  timepieces: { major: ["chrono24.co.uk", "watchfinder.co.uk", "phillips.com", "sothebys.com", "christies.com"], specialist: ["subdial.com", "acollectedman.com", "collecting.com", "bobswatches.com", "fellows.co.uk"] },
  fine_wine: { major: ["bbr.com", "sothebys.com", "cultwines.com"], specialist: ["bordeauxindex.com", "whiskyauctioneer.com", "scotchwhiskyauctions.com", "whiskyinvestdirect.com", "vinovest.co"] },
  art: { major: ["sothebys.com", "christies.com", "phillips.com", "bonhams.com", "artsy.net"], specialist: ["roseberys.co.uk", "forumauctions.co.uk", "lyonandturnbull.com", "sworder.co.uk", "the-saleroom.com", "saatchiart.com", "masterworks.com"] },
  collectibles: { major: ["ha.com", "goldin.co", "sothebys.com", "propstore.com"], specialist: ["stanleygibbons.com", "noonans.co.uk", "baldwin.co.uk", "spink.com", "vectis.co.uk", "comicconnect.com", "fanaticscollect.com"] },
  luxury_assets: { major: ["rmsothebys.com", "bonhams.com", "collectingcars.com", "yachtworld.com", "vestiairecollective.com"], specialist: ["handh.co.uk", "carandclassic.com", "bringatrailer.com", "avbuyer.com", "boatinternational.com", "fashionphile.com", "fellows.co.uk"] },
  entertainment_finance: { major: ["wealthclub.co.uk", "crowdcube.com"], specialist: ["slated.com", "greenlit.com"] },
  insurance_investments: { major: ["hl.co.uk", "legalandgeneral.com"], specialist: ["retirementline.co.uk", "moneyfactscompare.co.uk", "lisa.org"] },
  sports_investments: { major: ["tattersalls.com", "goffs.com", "businessesforsale.com"], specialist: ["ownaracehorse.co.uk", "myracehorse.com", "tifosy.com", "crowdcube.com"] },
};

// Since 2026-12-28 the scan of these two categories keeps to handbags, signed jewellery and cards (focus.ts). The car, yacht,
// coin and memorabilia sites stay known, under the older admin categories.
const FOCUS_SITES: Record<string, { sites: SiteList; rest: string }> = {
  luxury_assets: { rest: "vehicles", sites: { major: ["vestiairecollective.com", "bonhams.com", "sothebys.com", "christies.com"], specialist: ["fellows.co.uk", "fashionphile.com"] } },
  collectibles: { rest: "memorabilia", sites: { major: ["ha.com", "goldin.co"], specialist: ["ewbankauctions.co.uk", "fanaticscollect.com", "vectis.co.uk"] } },
};

// Energy infrastructure had no platforms of its own until the network gave it some.
DIRECTORY.infrastructure_energy ??= { major: [], specialist: [] };
for (const [category, list] of Object.entries(DIRECTORY)) {
  const have = new Set([...list.major, ...list.specialist]);
  list.specialist = [...list.specialist, ...scrapeTargets(category).filter((s) => !have.has(s))];
}

for (const [category, { sites, rest }] of Object.entries(FOCUS_SITES)) { DIRECTORY[rest] = DIRECTORY[category]!; DIRECTORY[category] = sites; }

/** Older admin categories that draw on the same markets. Anything not here (stocks, funds, FX…) keeps its own research route. */
export const ALIAS: Record<string, string> = {
  uk_property: "real_estate", property_opportunities: "real_estate", music_royalties: "royalties",
  crowdfunding: "fractional_pe_vc", private_equity: "fractional_pe_vc", venture_capital: "fractional_pe_vc", startup_funding: "fractional_pe_vc", sme_acquisitions: "businesses", private_business: "businesses",
};

/** Financial products: passing company checks is not enough here, because the firm may also need FCA authorisation. */
export const FINANCIAL = new Set(["alternatives", "esg", "fractional_pe_vc", "private_market_platforms", "capital_protected_notes", "thematics_packaged", "copy_trading", "royalties", "mini_bonds", "insurance_investments", "entertainment_finance", "sports_investments"]);

/** What to ask for on a site, so the search lands on live listings and not articles. */
export const SITE_TERM: Record<string, string> = {
  real_estate: "property for sale guide price", overseas_property: "property for sale price", land: "land for sale guide price", rent_to_rent: "HMO property to rent landlord", rent_to_sa: "serviced accommodation holiday let business for sale",
  commodities: "buy price per oz", alternatives: "open investment minimum", esg: "open offer invest interest rate", fractional_pe_vc: "live raise invest", private_market_platforms: "shares available price",
  capital_protected_notes: "plan open for investment", thematics_packaged: "thematic ETF", copy_trading: "trader profile minimum copy", royalties: "royalty listing price annual earnings", businesses: "business for sale asking price turnover",
  mini_bonds: "bond open offer interest rate minimum", timepieces: "watch for sale price", fine_wine: "price per case lot", art: "lot estimate", collectibles: "graded trading card PSA price", luxury_assets: "handbag price", vehicles: "for sale price", memorabilia: "lot estimate", entertainment_finance: "film EIS open investment",
  insurance_investments: "annuity rates", sports_investments: "racehorse shares price available",
};

/** Pages about a market, opinion, reviews or chat: never where a deal is listed. */
const NOISE = /(^|\.)(wikipedia\.org|youtube\.com|reddit\.com|facebook\.com|instagram\.com|tiktok\.com|x\.com|twitter\.com|linkedin\.com|pinterest\.\w+|quora\.com|medium\.com|substack\.com|trustpilot\.com|glassdoor\.\w+|forbes\.com|bloomberg\.com|reuters\.com|ft\.com|bbc\.co\.uk|bbc\.com|theguardian\.com|telegraph\.co\.uk|cnbc\.com|investopedia\.com|techcrunch\.com|google\.\w+|amazon\.\w+(\.\w+)?|ebay\.\w+(\.\w+)?|gumtree\.com|craigslist\.org|gov\.uk|sec\.gov)$/;
export const isNoise = (host: string) => NOISE.test(host);

const TWO_PART = /\.(co|org|ac|gov|ltd|plc|me|net|com)\.[a-z]{2}$/;
/** "www.shop.example.co.uk" to "example.co.uk", keeping subdomains the directory names. */
export function siteOf(url: string): string | null {
  let h: string;
  try { const u = new URL(/^https?:/.test(url) ? url : `https://${url}`); h = u.hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; }
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h)) return null;
  if (BUILT_IN.has(h)) return h;
  return h.split(".").slice(TWO_PART.test(h) ? -3 : -2).join(".");
}
// Known businesses: every platform above and every confirmed source in the network, including the ones whose sites
// turn away automated readers. Known means its company checks are skipped; financial categories still need a decision.
const BUILT_IN = new Set([...Object.values(DIRECTORY).flatMap((s) => [...s.major, ...s.specialist]), ...NETWORK.flatMap((s) => (s.site ? [s.site] : []))]);
export const builtIn = (site: string) => BUILT_IN.has(site);

/** Takes n items from a list, moving along each time so that every site gets its turn. */
export function rotate<T>(list: T[], n: number, turn: number): T[] {
  if (list.length <= n) return [...list];
  return Array.from({ length: n }, (_, i) => list[(turn * n + i) % list.length]!);
}
