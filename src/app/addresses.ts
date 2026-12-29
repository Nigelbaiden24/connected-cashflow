// Which pages are still the older website's, and where its retired addresses lead now. Both apps use this, so they always agree.

/** Administration, private-access links, opportunities, payments, portfolio reviews and the business contact list stay with the older pages. */
const OLD = /^\/(admin|access|intelligence|opportunities|pricing|payment-success|subscription-success|business|login-business|login-crm|crm-standalone|organisation|contact|install|(investor|finance)\/opportunities|investor\/(premium-reports|portfolio-review))(\/|$)/;
export const isOldPage = (pathname: string, search = "") => OLD.test(pathname) || (/^\/research\/?$/.test(pathname) && /[?&](asset=premium|show=|paid=)/.test(search));

const REPORTS = "/investor/crypto-research", SIGNALS = "/investor/crypto-alerts";
/** The new screen for an address from the older website: links in emails, notifications and bookmarks. */
export function newAddress(pathname: string, search = ""): string {
  const p = pathname.replace(/\/+$/, "") || "/", one = /^\/reports\/([^/]+)$/.exec(p);
  if (/^\/(login|login-investor)$/.test(p)) return "/sign-in";
  if (one) return `${REPORTS}?report=${one[1]}`;
  if (/^\/(reports|research|research-reports|finance\/reports|investor\/(research|stock-research|analysis))$/.test(p)) return REPORTS + search;
  if (p === "/investor/alerts") return SIGNALS;
  if (p === "/investor/learning") return "/learn";
  if (/^\/(risk|compliance|investor\/risk-compliance)$/.test(p)) return "/risk";
  if (p === "/settings") return "/account";
  return "/";
}
