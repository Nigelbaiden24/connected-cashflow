// A price without a recent date isn't a price. One Egyptian share came back in December 2026 with a price from July 2024.
/** Ten days covers a weekend and long public holidays. */
export const MAX_AGE_DAYS = 10;
export const ageDays = (date: string | null | undefined, now = Date.now()): number | null => { const t = Date.parse(`${String(date ?? "").slice(0, 10)}T00:00:00Z`); return Number.isFinite(t) ? Math.max(0, Math.floor((now - t) / 86_400_000)) : null; };
export const tooOld = (date: string | null | undefined, now = Date.now()) => { const a = ageDays(date, now); return a === null || a > MAX_AGE_DAYS; };
