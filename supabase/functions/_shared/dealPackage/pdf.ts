// Draws a DealDoc as an A4 PDF with real, selectable text.
import { clip, concatTransformationMatrix, drawObject, endPath, PDFDocument, PDFName, PDFString, popGraphicsState, pushGraphicsState, rectangle, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage, type PDFRef } from "npm:pdf-lib@1.17.1";
import { BRAND, cellOf, type Chart, dateText, type DealDoc, money } from "./content.ts";
import { whenOf } from "./finance.ts";
import type { Photo } from "./photo.ts";

const W = 595.28, H = 841.89, M = 50, CW = W - M * 2, BOTTOM = 66;
const c = (hex: string) => rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
const NAVY = c("0B1F3A"), INK = c("1F2937"), MUTED = c("64748B"), GOLD = c("B08D57"), LINE = c("DCE2EA"), PALE = c("F4F6F9"), WHITE = c("FFFFFF"), GREEN = c("1B7F5A"), RED = c("B3261E"), BLUE = c("1F5FBF"), BAND = c("E3ECF7"), ZEBRA = c("FAFBFC");

/** The built-in PDF fonts cover Western European text only; anything else is simplified or dropped. */
const EXTRA = "\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178";
export const printable = (s: string) => [...s.replace(/[\u00a0\u2007-\u200a\u202f]/g, " ").replace(/‑/g, "-").replace(/−/g, "-")]
  .map((ch) => (/[\x20-\x7e\xa1-\xff]/.test(ch) || EXTRA.includes(ch) ? ch : ch.normalize("NFKD").replace(/[^\x20-\x7e]/g, ""))).join("");

const drawX = (name: PDFName, x: number, y: number, w: number, h: number) =>
  [pushGraphicsState(), concatTransformationMatrix(w, 0, 0, h, x, y), drawObject(name), popGraphicsState()];

/** PNG data is already in a form PDF understands, so plain ones go in as they are: decoding them would cost seconds. */
function rawPng(pdf: PDFDocument, p: Photo): PDFRef | null {
  if (!p.idat) return null;
  return pdf.context.register(pdf.context.stream(p.idat, {
    Type: "XObject", Subtype: "Image", Width: p.width, Height: p.height, BitsPerComponent: 8, ColorSpace: p.channels === 1 ? "DeviceGray" : "DeviceRGB",
    Filter: "FlateDecode", DecodeParms: { Predictor: 15, Colors: p.channels, BitsPerComponent: 8, Columns: p.width },
  } as any));
}

/** A cell holding only a figure lines up on the right, so amounts can be compared down the column. */
const FIGURE = /^(?:-?[£$€]?[\d,.]+(?:[kmb]|bn)?%?|n\/a|)$/i;
/** £158,000 as £158k, for the side of a chart. */
function shortMoney(n: number, currency: string): string {
  const a = Math.abs(n), [d, u] = a >= 1e6 ? [1e6, "m"] : a >= 10_000 ? [1000, "k"] : [1, ""], v = n / d;
  return money(u ? Math.round(v * 10) / 10 : Math.round(v), currency).replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1") + u;
}
/** Round steps that cover a range: 100k, 120k, 140k. */
function ticks(lo: number, hi: number, want = 4): number[] {
  const raw = (hi - lo || Math.abs(hi) || 1) / want, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw)!, out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step * 0.999; v += step) out.push(Math.abs(v) < step / 1e6 ? 0 : v);
  return out;
}

export async function toPdf(d: DealDoc, photo: Photo | null): Promise<Uint8Array> {
  // A last page holding only a line or two looks like a mistake, so the spacing is tightened a little to pull it back.
  let first: Uint8Array | null = null;
  for (const k of [1, 0.94, 0.88, 0.78]) {
    const r = await draw(d, photo, k);
    if (r.pages === 1 || r.last >= 0.2) return r.bytes;
    first ??= r.bytes;
  }
  return first!;
}

async function draw(d: DealDoc, photo: Photo | null, k: number): Promise<{ bytes: Uint8Array; pages: number; last: number }> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(printable(`${d.kicker}: ${d.title}`)); pdf.setAuthor(BRAND); pdf.setCreator(BRAND); pdf.setProducer(BRAND); pdf.setLanguage("en-GB"); pdf.setSubject(printable(d.footer));
  const [sans, bold, serif] = await Promise.all([StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.TimesRomanBold].map((f) => pdf.embedFont(f))) as [PDFFont, PDFFont, PDFFont];
  let page!: PDFPage, y = 0;

  const wrap = (s: string, f: PDFFont, size: number, w: number): string[] => {
    const out: string[] = []; let line = "";
    for (let word of printable(s).split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (f.widthOfTextAtSize(next, size) <= w) { line = next; continue; }
      if (line) out.push(line);
      while (f.widthOfTextAtSize(word, size) > w && word.length > 1) { // long web addresses
        let n = word.length - 1; while (n > 1 && f.widthOfTextAtSize(word.slice(0, n), size) > w) n--;
        out.push(word.slice(0, n)); word = word.slice(n);
      }
      line = word;
    }
    if (line) out.push(line);
    return out;
  };
  /** Makes part of a page open a web address, or jump to a heading. */
  const link = (on: PDFPage, x: number, at: number, w: number, h: number, to: string | { page: PDFPage; y: number }) => {
    const act = typeof to === "string" ? { A: { Type: "Action", S: "URI", URI: PDFString.of(to) } } : { Dest: [to.page.ref, PDFName.of("XYZ"), null, to.y, null] };
    on.node.addAnnot(pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: [x, at, x + w, at + h], Border: [0, 0, 0], ...act } as any)));
  };
  const right = (t: string, x: number, at: number, f: PDFFont, size: number, color = INK) => put(t, x - f.widthOfTextAtSize(printable(t), size), at, f, size, color);
  const centre = (t: string, x: number, at: number, f: PDFFont, size: number, color = INK) => put(t, x - f.widthOfTextAtSize(printable(t), size) / 2, at, f, size, color);
  const put = (s: string, x: number, at: number, f: PDFFont, size: number, color = INK) => page.drawText(printable(s), { x, y: at, size, font: f, color });
  const newPage = () => {
    page = pdf.addPage([W, H]); y = H - 78;
    put(BRAND, M, H - 42, bold, 8, NAVY);
    const t = wrap(d.title, sans, 8, 280)[0] ?? ""; put(t, W - M - sans.widthOfTextAtSize(t, 8), H - 42, sans, 8, MUTED);
    page.drawLine({ start: { x: M, y: H - 52 }, end: { x: W - M, y: H - 52 }, thickness: 0.6, color: LINE });
  };
  const room = (h: number) => { if (y - h < BOTTOM) newPage(); };
  const lines = (ls: string[], x: number, f: PDFFont, size: number, lead: number, color = INK) => { for (const l of ls) { room(lead); y -= lead; put(l, x, y + lead * 0.28, f, size, color); } };

  // Cover band
  page = pdf.addPage([W, H]);
  const size = d.photo && photo ? 26 : 22, step = size * 1.2;
  const tl = wrap(d.title, serif, size, CW).slice(0, 4), sl = d.subtitle ? wrap(d.subtitle, sans, 11, CW - 40).slice(0, 3) : [];
  const band = 100 + tl.length * step + sl.length * 15.5;
  page.drawRectangle({ x: 0, y: H - band, width: W, height: band, color: NAVY });
  page.drawRectangle({ x: 0, y: H - band - 3, width: W, height: 3, color: GOLD });
  put(BRAND, M, H - 42, bold, 9.5, WHITE); right(d.date, W - M, H - 42, sans, 9, c("C9D3E0"));
  put(d.kicker, M, H - 70, bold, 9.5, c("DDBF8E"));
  y = H - 76; for (const l of tl) { y -= step; put(l, M, y + 5, serif, size, WHITE); } y -= 4; for (const l of sl) { y -= 15.5; put(l, M, y + 4, sans, 11, c("DCE4EE")); }
  y = H - band - 23;

  if (d.photo && photo) {
    let img: PDFImage | null = null, ref: PDFRef | null = null;
    try { if (photo.kind === "jpg") img = await pdf.embedJpg(photo.bytes); else ref = rawPng(pdf, photo); } catch { /* the document is complete without a picture */ }
    if (img || ref) {
      // A landscape picture fills the width and loses a little off the top and bottom. Any other shape is shown whole.
      const shape = photo.width / photo.height, fill = shape >= 1.3 && shape <= 3.2, box = fill ? Math.min(CW / shape, d.compact ? 150 : 205) : d.compact ? 150 : 205;
      const s = fill ? CW / photo.width : Math.min(CW / photo.width, box / photo.height), w = photo.width * s, h = photo.height * s, x = M + (CW - w) / 2, at = y - box - (h - box) / 2;
      if (!fill) page.drawRectangle({ x: M, y: y - box, width: CW, height: box, color: PALE });
      const name = page.node.newXObject("Photo", img ? img.ref : ref!); if (img) await img.embed();
      page.pushOperators(pushGraphicsState(), rectangle(M, y - box, CW, box), clip(), endPath(), ...drawX(name, x, at, w, h), popGraphicsState());
      y -= box; if (d.photoNote) { y -= 13; put(d.photoNote, M, y + 2, sans, 8, MUTED); }
      y -= 14;
    }
  }
  if (d.facts.length) {
    const cols = d.facts.length === 4 || d.facts.length === 2 ? d.facts.length : 3, cell = CW / cols;
    for (let i = 0; i < d.facts.length; i += cols) {
      const row = d.facts.slice(i, i + cols).map(([l, v]) => [l, wrap(v, bold, 10.5, cell - 18).slice(0, 2)] as const), h = 29 + Math.max(...row.map(([, v]) => v.length)) * 13;
      row.forEach(([l, v], n) => { put(l, M + cell * n, y - 12, sans, 8.2, MUTED); v.forEach((t, q) => put(t, M + cell * n, y - 27 - q * 13, bold, 10.5, NAVY)); });
      y -= h; page.drawLine({ start: { x: M, y: y + 4 }, end: { x: W - M, y: y + 4 }, thickness: 0.6, color: LINE });
    }
    y -= 8;
  }

  const L = 15 * k, gap = (n: number) => { y -= n * k; }, heads: { text: string; page: PDFPage; no: number; y: number }[] = [];
  let toc: { page: PDFPage; y: number; rows: number } | null = null;

  const chart = (title: string, caption: string, g: Chart) => {
    const cap = wrap(caption, sans, 8.6, CW), h = (g.kind === "bars" ? 128 : 142) * (k < 0.85 ? 0.8 : 1), total = 26 + h + 24 + cap.length * 11.5; room(total);
    y -= 14; put(title, M, y, bold, 10, NAVY); y -= 10;
    const top = y, base = y - h, x0 = M + 44, x1 = W - M - 6, X = x1 - x0;
    if (g.kind === "bars") {
      const vals = g.groups.flatMap((q) => q.bars.map((b) => b.value)), t = ticks(Math.min(0, ...vals) * 1.05, Math.max(0, ...vals) * 1.05), lo = t[0]!, hi = t[t.length - 1]!, Y = (v: number) => base + 8 + ((v - lo) / (hi - lo)) * (h - 18);
      for (const v of t) { page.drawLine({ start: { x: x0, y: Y(v) }, end: { x: x1, y: Y(v) }, thickness: v === 0 ? 0.9 : 0.5, color: v === 0 ? MUTED : LINE }); right(`${Math.round(v * 1000) / 10}%`, x0 - 7, Y(v) - 3, sans, 8, MUTED); }
      const slot = X / g.groups.length;
      g.groups.forEach((q, i) => {
        const n = q.bars.length, bw = Math.min(46, (slot - 30) / n - 10), left = x0 + slot * i + (slot - n * (bw + 10) + 10) / 2;
        q.bars.forEach((b, m) => {
          const x = left + m * (bw + 10), up = b.value >= 0; page.drawRectangle({ x, y: up ? Y(0) : Y(b.value), width: bw, height: Math.max(0.8, Math.abs(Y(b.value) - Y(0))), color: up ? (b.label === "Middle" ? BLUE : c("9DB9DF")) : c("D98A84") });
          centre(`${(b.value * 100).toFixed(1).replace(/\.0$/, "")}%`, x + bw / 2, up ? Y(b.value) + 4 : Y(b.value) - 10, bold, 8.4, up ? NAVY : RED);
          centre(b.label, x + bw / 2, base - 10, sans, 8, MUTED);
        });
        centre(q.name, x0 + slot * i + slot / 2, base - 22, bold, 8.6, NAVY);
      });
      y = base - 30;
    } else {
      const pts = g.points.map((q) => ({ ...q, at: whenOf(q.date) })).filter((q) => Number.isFinite(q.at)).sort((a, b) => a.at - b.at), sales = g.kind === "sales" ? g : null;
      const all = [...pts.map((q) => q.value), ...(sales ? [sales.price, sales.low, sales.high].filter((v): v is number => !!v) : [])], t = ticks(Math.min(...all) * 0.96, Math.max(...all) * 1.02), lo = t[0]!, hi = t[t.length - 1]!;
      const a = pts[0]!.at, z = pts[pts.length - 1]!.at, pad = 18, XX = (v: number) => x0 + pad + (z === a ? 0.5 : (v - a) / (z - a)) * (X - pad * 2), Y = (v: number) => base + ((v - lo) / (hi - lo)) * h;
      if (sales?.low && sales.high) page.drawRectangle({ x: x0, y: Y(sales.low), width: X, height: Y(sales.high) - Y(sales.low), color: BAND });
      for (const v of t) { page.drawLine({ start: { x: x0, y: Y(v) }, end: { x: x1, y: Y(v) }, thickness: 0.5, color: LINE }); right(shortMoney(v, g.currency), x0 - 7, Y(v) - 3, sans, 8, MUTED); }
      if (sales?.mid) { page.drawLine({ start: { x: x0, y: Y(sales.mid) }, end: { x: x1, y: Y(sales.mid) }, thickness: 1, color: BLUE }); }
      if (!sales) pts.slice(1).forEach((q, i) => page.drawLine({ start: { x: XX(pts[i]!.at), y: Y(pts[i]!.value) }, end: { x: XX(q.at), y: Y(q.value) }, thickness: 1.8, color: BLUE }));
      if (sales?.price) { page.drawLine({ start: { x: x0, y: Y(sales.price) }, end: { x: x1, y: Y(sales.price) }, thickness: 1.4, color: GOLD, dashArray: [6, 4] }); right(`${sales.priceLabel} ${money(sales.price, g.currency)}`, x1 - 4, Y(sales.price) + (Y(sales.price) - base < 14 ? 5 : -11), bold, 8.4, c("8A6A35")); }
      pts.forEach((q, i) => { const o = { x: XX(q.at), y: Y(q.value) }; page.drawCircle({ ...o, size: 4, color: !sales || q.sale ? BLUE : WHITE, borderColor: BLUE, borderWidth: 1.4 }); if (!sales && (i === 0 || i === pts.length - 1)) centre(shortMoney(q.value, g.currency), o.x, o.y + 8, bold, 8.4, NAVY); });
      // Dates that would run into each other are left out.
      let used = -99; pts.forEach((q) => { const s = sales ? dateText(q.date.slice(0, 7)) : dateText(q.date), x = XX(q.at); if (x - used > 46) { centre(s, x, base - 12, sans, 8, MUTED); used = x; } });
      y = base - 20;
      if (sales) {
        let x = x0; const key = (s: string, mark: (x: number) => void) => { mark(x); put(s, x + 14, y - 3, sans, 8, MUTED); x += 26 + sans.widthOfTextAtSize(s, 8); };
        key("Completed sale", (q) => page.drawCircle({ x: q + 4, y, size: 3.4, color: BLUE }));
        if (pts.some((q) => !q.sale)) key("Dealer or asking price", (q) => page.drawCircle({ x: q + 4, y, size: 3, color: WHITE, borderColor: BLUE, borderWidth: 1.3 }));
        if (sales.low) { key("Usual range", (q) => page.drawRectangle({ x: q, y: y - 4, width: 9, height: 8, color: BAND })); key("Middle", (q) => page.drawLine({ start: { x: q, y }, end: { x: q + 9, y }, thickness: 1.2, color: BLUE })); }
        y -= 8;
      }
    }
    lines(cap, M, sans, 8.6, 11.5, MUTED); y -= 10;
  };

  /** The full height of a table, and whether it should start a new page rather than split. */
  const tableHeight = (b: { head: string[]; rows: string[][]; widths: number[] }) => [b.head, ...b.rows].reduce((n, row) => n + Math.max(1, ...row.map((s, i) => wrap(cellOf(s).text, sans, 8.9, (b.widths[i]! / 100) * CW - 12).length)) * 12 + 10 * k, 0);
  const moves = (whole: number, left: number) => whole > left && whole < 400 && left < 170;
  /** A heading or a lead-in line goes to the next page with the table it introduces. */
  const keepWithTable = (at: number) => {
    let used = 0;
    for (let i = at; i < Math.min(at + 3, d.blocks.length); i++) {
      const q = d.blocks[i]!;
      if (q.t === "h" && i === at) used += 14 * k + wrap(q.text, serif, 15, CW).length * 19;
      else if (q.t === "p") { const n = wrap(q.text, sans, 10, CW).length; if (n > 4) return; used += n * L + 7 * k; }
      else if (q.t === "table") { const left = y - BOTTOM - used; if (left < 80 || moves(tableHeight(q), left)) newPage(); return; }
      else return;
    }
  };
  d.blocks.forEach((b, at) => {
    if (b.t === "h" || (b.t === "p" && d.blocks[at + 1]?.t === "table")) keepWithTable(at);
    if (b.t === "h") {
      const ls = wrap(b.text, serif, 15, CW), next = d.blocks[at + 1]; gap(10);
      room(ls.length * 19 + (next?.t === "chart" ? 200 : next?.t === "table" ? 78 : next?.t === "note" || next?.t === "stats" || next?.t === "split" ? 90 : 46));
      lines(ls, M, serif, 15, 19, NAVY); heads.push({ text: b.text, page, no: pdf.getPageCount(), y: y + 24 }); gap(4);
    } else if (b.t === "p") {
      const ls = wrap(b.text, sans, 10, CW); room(Math.min(ls.length, 2) * L); lines(ls, M, sans, 10, L); gap(7);
    } else if (b.t === "ul") {
      for (const it of b.items) {
        const ls = wrap(it, sans, 10, CW - 16); room(Math.min(ls.length, 2) * L);
        page.drawCircle({ x: M + 4, y: y - L / 2, size: 1.7, color: GOLD }); lines(ls, M + 16, sans, 10, L); gap(3);
      }
      gap(5);
    } else if (b.t === "stats") {
      const n = b.items.length > 4 ? 3 : b.items.length, w = CW / n; gap(2);
      for (let i = 0; i < b.items.length; i += n) {
        const row = b.items.slice(i, i + n).map((q) => ({ ...q, big: [17, 15, 13, 11].find((s) => bold.widthOfTextAtSize(printable(q.value), s) <= w - 24) ?? 10, notes: wrap(q.note ?? "", sans, 8.2, w - 24).slice(0, 3) })), h = 50 + Math.max(...row.map((q) => q.notes.length)) * 10.5;
        room(h + 6);
        row.forEach((q, m) => { const x = M + w * m; page.drawRectangle({ x, y: y - h, width: w - (m === n - 1 ? 0 : 6), height: h, color: PALE });
          put(q.label, x + 11, y - 16, sans, 8.4, MUTED); put(q.value, x + 11, y - 36, bold, q.big, q.tone === "good" ? GREEN : q.tone === "bad" ? RED : NAVY); q.notes.forEach((s, z) => put(s, x + 11, y - 49 - z * 10.5, sans, 8.2, MUTED)); });
        y -= h + 6;
      }
      gap(8);
    } else if (b.t === "split") {
      const w = (CW - 22) / 2, side = [b.left, b.right].map((q) => ({ title: q.title, items: q.items.map((s) => wrap(s, sans, 9.6, w - 14)) })), tall = Math.max(...side.map((q) => q.items.reduce((n, l) => n + l.length * 13.5 + 4, 0))) + 24; room(Math.min(tall, 480)); y -= 6;
      const top = y; side.forEach((q, i) => { const x = M + i * (w + 22); let yy = top; page.drawRectangle({ x, y: yy, width: w, height: 1.6, color: i ? RED : GREEN }); put(q.title, x, yy - 15, bold, 10.2, NAVY); yy -= 22;
        for (const l of q.items) { page.drawCircle({ x: x + 3, y: yy - 7, size: 1.7, color: i ? RED : GREEN }); for (const s of l) { yy -= 13.5; put(s, x + 14, yy + 3.5, sans, 9.6); } yy -= 4; } });
      y = top - tall - 4; gap(6);
    } else if (b.t === "chart") chart(b.title, b.caption, b.chart);
    else if (b.t === "contents") {
      const n = d.blocks.filter((q) => q.t === "h").length, rows = Math.ceil(n / 2); room(rows * 15 + 8); toc = { page, y, rows }; y -= rows * 15 + 8;
    } else if (b.t === "table") {
      const ws = b.widths.map((w) => (w / 100) * CW), body = b.rows.map((r) => r.map(cellOf)), num = b.head.map((_, i) => body.some((r) => /\d/.test(r[i]?.text ?? "")) && body.every((r) => FIGURE.test(printable(r[i]?.text ?? "")))), F = 8.9;
      let before = "", dark = false;
      const line = (cells: { text: string; url?: string }[], head: boolean) => {
        const total = !head && /^total\b/i.test(cells[0]?.text ?? ""), f = head || total ? bold : sans, ls = cells.map((s, i) => wrap(s.text, f, F, ws[i]! - 12)), h = Math.max(1, ...ls.map((l) => l.length)) * 12 + 10 * k;
        if (y - h < BOTTOM) { newPage(); before = ""; if (!head) line(b.head.map((text) => ({ text })), true); }
        const same = !!b.group && !head && cells[0]?.text === before; if (!head) { if (!same) dark = !dark; before = cells[0]?.text ?? ""; }
        if (head || total || (dark && b.group)) page.drawRectangle({ x: M, y: y - h, width: CW, height: h, color: head ? NAVY : total ? PALE : ZEBRA });
        let x = M;
        ls.forEach((l, i) => {
          const cell = cells[i]!, color = head ? WHITE : cell.url ? BLUE : num[i] && cell.text.startsWith("-") ? RED : INK;
          if (!(i === 0 && same)) l.forEach((s, n) => { const yy = y - 5 * k - 9 - n * 12; if (num[i]) right(s, x + ws[i]! - 8, yy, f, F, color); else put(s, x + 6, yy, f, F, color); });
          if (cell.url) link(page, x + 4, y - h + 1, ws[i]! - 8, h - 2, cell.url); x += ws[i]!;
        });
        y -= h; if (!head) page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: LINE });
      };
      const tall = (r: { text: string }[]) => Math.max(1, ...r.map((s, i) => wrap(s.text, sans, F, ws[i]! - 12).length)) * 12 + 10 * k, whole = tableHeight(b), left = y - BOTTOM;
      // A short table that would split moves to the next page whole, unless that would leave a large hole.
      if (moves(whole, left)) newPage();
      room(62); line(b.head.map((text) => ({ text })), true);
      body.forEach((r, i) => {
        // Rows of one case stay together, and one or two rows are never left alone at the top of a page.
        const first = r[0]?.text, start = b.group && first !== body[i - 1]?.[0]?.text, set = start ? body.slice(i).findIndex((q) => q[0]?.text !== first) : 1, need = start ? body.slice(i, set < 0 ? undefined : i + set) : i === body.length - 3 && i > 0 ? body.slice(i) : [r];
        if (need.length > 1 && need.length < 8 && y - need.reduce((n, q) => n + tall(q), 0) < BOTTOM) { newPage(); before = ""; line(b.head.map((text) => ({ text })), true); }
        line(r, false);
      }); gap(12);
    } else if (b.t === "note") {
      const ls = wrap(b.text, sans, 8.6, CW - 30), h = ls.length * 11.8 + 32; room(h + 8); gap(6);
      page.drawRectangle({ x: M, y: y - h, width: CW, height: h, color: PALE }); page.drawRectangle({ x: M, y: y - h, width: 2.5, height: h, color: GOLD });
      put(b.title, M + 15, y - 16, bold, 9.2, NAVY); ls.forEach((l, i) => put(l, M + 15, y - 30 - i * 11.8, sans, 8.6, c("475569"))); y -= h; gap(8);
    }
  });

  const contents = toc as { page: PDFPage; y: number; rows: number } | null;
  if (contents) heads.forEach((h, i) => {
    const w = (CW - 26) / 2, x = M + (i >= contents.rows ? w + 26 : 0), at = contents.y - 12 - (i % contents.rows) * 15, n = String(h.no); page = contents.page;
    put(h.text, x, at, sans, 9.4, NAVY); right(n, x + w, at, sans, 9.4, MUTED);
    const from = x + sans.widthOfTextAtSize(printable(h.text), 9.4) + 6, to = x + w - sans.widthOfTextAtSize(n, 9.4) - 6; if (to > from) page.drawLine({ start: { x: from, y: at + 2 }, end: { x: to, y: at + 2 }, thickness: 0.5, color: LINE });
    link(page, x, at - 3, w, 14, { page: h.page, y: h.y });
  });

  const last = (H - 78 - y) / (H - 78 - BOTTOM);
  pdf.getPages().forEach((p, i, all) => {
    p.drawLine({ start: { x: M, y: 46 }, end: { x: W - M, y: 46 }, thickness: 0.6, color: LINE });
    p.drawText(printable(d.footer), { x: M, y: 32, size: 8, font: sans, color: MUTED });
    const n = `Page ${i + 1} of ${all.length}`; p.drawText(n, { x: W - M - sans.widthOfTextAtSize(n, 8), y: 32, size: 8, font: sans, color: MUTED });
  });
  return { bytes: await pdf.save(), pages: pdf.getPageCount(), last };
}
