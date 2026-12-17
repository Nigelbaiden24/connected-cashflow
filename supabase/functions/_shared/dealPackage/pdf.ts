// Draws a DealDoc as an A4 PDF with real, selectable text.
import { concatTransformationMatrix, drawObject, PDFDocument, type PDFName, popGraphicsState, pushGraphicsState, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage, type PDFRef } from "npm:pdf-lib@1.17.1";
import { BRAND, type DealDoc } from "./content.ts";
import type { Photo } from "./photo.ts";

const W = 595.28, H = 841.89, M = 50, CW = W - M * 2, BOTTOM = 66;
const c = (hex: string) => rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
const NAVY = c("0B1F3A"), INK = c("1F2937"), MUTED = c("64748B"), GOLD = c("B08D57"), LINE = c("DCE2EA"), PALE = c("F4F6F9"), WHITE = c("FFFFFF");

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

export async function toPdf(d: DealDoc, photo: Photo | null): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(printable(`${d.kicker}: ${d.title}`)); pdf.setAuthor(BRAND); pdf.setCreator(BRAND); pdf.setProducer(BRAND); pdf.setLanguage("en-GB");
  const [sans, bold, serif] = await Promise.all([StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.TimesRomanBold].map((f) => pdf.embedFont(f)));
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
  const put = (s: string, x: number, at: number, f: PDFFont, size: number, color = INK) => page.drawText(s, { x, y: at, size, font: f, color });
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
  const tl = wrap(d.title, serif, 25, CW).slice(0, 4), sl = d.subtitle ? wrap(d.subtitle, sans, 11, CW).slice(0, 3) : [];
  const band = 112 + tl.length * 30 + sl.length * 16;
  page.drawRectangle({ x: 0, y: H - band, width: W, height: band, color: NAVY });
  put(BRAND, M, H - 44, bold, 9.5, WHITE); put(d.date, W - M - sans.widthOfTextAtSize(d.date, 9), H - 44, sans, 9, c("C9D3E0"));
  put(printable(d.kicker), M, H - 76, bold, 9.5, c("DDBF8E"));
  y = H - 82; for (const l of tl) { y -= 30; put(l, M, y + 5, serif, 25, WHITE); } y -= 3; for (const l of sl) { y -= 16; put(l, M, y + 4, sans, 11, c("DCE4EE")); }
  y = H - band - 20;

  if (d.photo && photo) {
    let img: PDFImage | null = null, ref: PDFRef | null = null;
    try { if (photo.kind === "jpg") img = await pdf.embedJpg(photo.bytes); else ref = rawPng(pdf, photo); } catch { /* the document is complete without a picture */ }
    if (img || ref) {
      const s = Math.min(CW / photo.width, (d.compact ? 135 : 185) / photo.height), w = photo.width * s, h = photo.height * s;
      page.drawRectangle({ x: M, y: y - h, width: CW, height: h, color: PALE });
      if (img) page.drawImage(img, { x: M + (CW - w) / 2, y: y - h, width: w, height: h });
      else { const name = page.node.newXObject("Photo", ref!); page.pushOperators(...drawX(name, M + (CW - w) / 2, y - h, w, h)); }
      y -= h + 16;
    }
  }
  if (d.facts.length) {
    const cell = CW / 3;
    for (let i = 0; i < d.facts.length; i += 3) {
      const row = d.facts.slice(i, i + 3).map(([l, v]) => [printable(l), wrap(v, bold, 10.5, cell - 18).slice(0, 2)] as const);
      const h = 27 + Math.max(...row.map(([, v]) => v.length)) * 13;
      page.drawRectangle({ x: M, y: y - h, width: CW, height: h - 2, color: PALE });
      row.forEach(([l, v], k) => { put(l, M + 10 + cell * k, y - 15, sans, 8, MUTED); v.forEach((s, n) => put(s, M + 10 + cell * k, y - 30 - n * 13, bold, 10.5, NAVY)); });
      y -= h;
    }
    y -= 12;
  }

  d.blocks.forEach((b) => {
    if (b.t === "h") {
      const ls = wrap(b.text, serif, 15, CW); room(ls.length * 19 + 62); y -= 9; lines(ls, M, serif, 15, 19, NAVY); y -= 3;
    } else if (b.t === "p") {
      const ls = wrap(b.text, sans, 10, CW); room(Math.min(ls.length, 2) * 15); lines(ls, M, sans, 10, 15); y -= 7;
    } else if (b.t === "ul") {
      for (const it of b.items) {
        const ls = wrap(it, sans, 10, CW - 16); room(Math.min(ls.length, 2) * 15);
        page.drawCircle({ x: M + 4, y: y - 7.5, size: 1.7, color: GOLD }); lines(ls, M + 16, sans, 10, 15); y -= 3;
      }
      y -= 5;
    } else if (b.t === "table") {
      const ws = b.widths.map((w) => (w / 100) * CW);
      const draw = (cells: string[], head: boolean) => {
        const f = head ? bold : sans, ls = cells.map((s, i) => wrap(s, f, 8.8, ws[i]! - 12)), h = Math.max(1, ...ls.map((l) => l.length)) * 12 + 11;
        if (y - h < BOTTOM) { newPage(); if (!head) draw(b.head, true); }
        if (head) page.drawRectangle({ x: M, y: y - h, width: CW, height: h, color: NAVY });
        let x = M; ls.forEach((l, i) => { l.forEach((s, n) => put(s, x + 6, y - 14 - n * 12, f, 8.8, head ? WHITE : INK)); x += ws[i]!; });
        y -= h; if (!head) page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: LINE });
      };
      room(62); draw(b.head, true); b.rows.forEach((r) => draw(r, false)); y -= 12;
    } else if (b.t === "note") {
      const ls = wrap(b.text, sans, 8.3, CW - 26), h = ls.length * 11.5 + 34; room(h + 8); y -= 8;
      page.drawRectangle({ x: M, y: y - h, width: CW, height: h, color: PALE });
      put(printable(b.title), M + 13, y - 17, bold, 9, NAVY); ls.forEach((l, i) => put(l, M + 13, y - 32 - i * 11.5, sans, 8.3, c("475569"))); y -= h + 8;
    }
  });

  pdf.getPages().forEach((p, i, all) => {
    p.drawLine({ start: { x: M, y: 46 }, end: { x: W - M, y: 46 }, thickness: 0.6, color: LINE });
    p.drawText(printable(d.footer), { x: M, y: 32, size: 8, font: sans, color: MUTED });
    const n = `Page ${i + 1} of ${all.length}`; p.drawText(n, { x: W - M - sans.widthOfTextAtSize(n, 8), y: 32, size: 8, font: sans, color: MUTED });
  });
  return await pdf.save();
}
