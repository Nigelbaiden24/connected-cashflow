// Writes a DealDoc as an editable Word document with real headings, lists and tables.
import { AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, LevelFormat, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, VerticalAlign, WidthType } from "npm:docx@9.5.1";
import { BRAND, type DealDoc } from "./content.ts";
import type { Photo } from "./photo.ts";

const W = 9638, NAVY = "0B1F3A", MUTED = "64748B", GOLD = "B08D57", PALE = "F4F6F9", LINE = "DCE2EA";
const none = { style: BorderStyle.NONE, size: 0, color: "auto" }, rule = { style: BorderStyle.SINGLE, size: 4, color: LINE };
const BARE = { top: none, left: none, right: none, bottom: none, insideHorizontal: none, insideVertical: none };
// eslint-disable-next-line no-control-regex -- Word rejects these characters
const safe = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const text = (s: string, o: Record<string, unknown> = {}) => new TextRun({ text: safe(s), ...o });
const para = (s: string, o: Record<string, unknown> = {}, p: Record<string, unknown> = {}) => new Paragraph({ children: [text(s, o)], ...p });

function table(head: string[], rows: string[][], widths: number[]): Table {
  const ws = widths.map((w) => Math.round((w / 100) * W)), margins = { top: 90, bottom: 90, left: 110, right: 110 };
  const row = (cells: string[], top: boolean) => new TableRow({ tableHeader: top, cantSplit: true, children: cells.map((s, i) => new TableCell({
    width: { size: ws[i]!, type: WidthType.DXA }, margins, verticalAlign: VerticalAlign.TOP, borders: { top: none, left: none, right: none, bottom: rule },
    shading: top ? { type: ShadingType.CLEAR, fill: NAVY, color: "auto" } : undefined, children: [para(s, { size: 18, bold: top, color: top ? "FFFFFF" : undefined }, { spacing: { before: 0, after: 0 } })] })) });
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ws, rows: [row(head, true), ...rows.map((r) => row(r, false))] });
}
const gap = (after = 120) => new Paragraph({ spacing: { before: 0, after }, children: [] });

export async function toDocx(d: DealDoc, photo: Photo | null): Promise<Uint8Array> {
  const body: (Paragraph | Table)[] = [
    para(d.kicker, { bold: true, size: 19, color: "8A6A35" }, { spacing: { after: 60 } }),
    new Paragraph({ heading: HeadingLevel.TITLE, children: [text(d.title)] }),
  ];
  if (d.subtitle) body.push(para(d.subtitle, { size: 23, color: "475569" }, { spacing: { after: 100 } }));
  body.push(para(d.date, { size: 18, color: MUTED }, { spacing: { after: 200 }, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: GOLD, space: 8 } } }));
  if (d.photo && photo) {
    const s = Math.min(642 / photo.width, 300 / photo.height);
    body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 180 }, children: [new ImageRun({ type: photo.kind, data: photo.bytes, transformation: { width: Math.round(photo.width * s), height: Math.round(photo.height * s) }, altText: { title: "Deal photo", description: d.title, name: "Photo" } })] }));
  }
  if (d.facts.length) {
    const ws = [3213, 3213, 3212], rows: TableRow[] = [];
    for (let i = 0; i < d.facts.length; i += 3) rows.push(new TableRow({ cantSplit: true, children: ws.map((w, k) => {
      const f = d.facts[i + k];
      return new TableCell({ width: { size: w, type: WidthType.DXA }, margins: { top: 100, bottom: 100, left: 140, right: 100 }, shading: { type: ShadingType.CLEAR, fill: PALE, color: "auto" },
        children: f ? [para(f[0], { size: 16, color: MUTED }, { spacing: { after: 20 } }), para(f[1], { size: 21, bold: true, color: NAVY }, { spacing: { after: 0 } })] : [gap(0)] });
    }) }));
    body.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: ws, borders: BARE, rows }), gap());
  }
  for (const b of d.blocks) {
    if (b.t === "h") body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, keepNext: true, children: [text(b.text)] }));
    else if (b.t === "p") body.push(para(b.text));
    else if (b.t === "ul") b.items.forEach((s) => body.push(para(s, {}, { numbering: { reference: "dots", level: 0 }, spacing: { after: 60 } })));
    else if (b.t === "table") body.push(table(b.head, b.rows, b.widths), gap());
    else if (b.t === "note") body.push(gap(60), new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [W], borders: BARE, rows: [new TableRow({ cantSplit: true, children: [new TableCell({
      width: { size: W, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill: PALE, color: "auto" }, margins: { top: 140, bottom: 140, left: 200, right: 200 },
      children: [para(b.title, { bold: true, size: 18, color: NAVY }, { spacing: { after: 40 } }), para(b.text, { size: 17, color: "475569" }, { spacing: { after: 0 } })] })] })] }));
    else if (b.t === "sign") body.push(gap(60), new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [4819, 4819], borders: BARE, rows: [new TableRow({ cantSplit: true, children: [b.left, b.right].map((s) => new TableCell({
      width: { size: 4819, type: WidthType.DXA }, borders: { top: none, left: none, right: none, bottom: none }, margins: { right: 300 },
      children: [para(s, { bold: true, color: NAVY }), ...["Name", "Signature", "Date"].map((l) => para(`${l}:`, { color: MUTED, size: 18 }, { spacing: { before: 200, after: 0 }, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "94A3B8", space: 4 } } }))] })) })] }), gap());
  }
  const doc = new Document({
    creator: BRAND, title: `${d.kicker}: ${d.title}`, description: d.footer,
    styles: {
      default: {
        document: { run: { font: "Calibri", size: 21, color: "1F2937" }, paragraph: { spacing: { after: 130, line: 278, lineRule: "auto" } } },
        title: { run: { font: "Georgia", size: 48, bold: true, color: NAVY }, paragraph: { spacing: { after: 90, line: 250, lineRule: "auto" } } },
        heading1: { run: { font: "Georgia", size: 28, bold: true, color: NAVY }, paragraph: { spacing: { before: 300, after: 110 } } },
      },
    },
    numbering: { config: [{ reference: "dots", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 260 } }, run: { color: GOLD } } }] }] },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, bottom: 1200, left: 1134, right: 1134 } } },
      headers: { default: new Header({ children: [para(BRAND, { size: 17, bold: true, color: NAVY })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ tabStops: [{ type: "right", position: W }], children: [text(d.footer, { size: 16, color: MUTED }), new TextRun({ size: 16, color: MUTED, children: ["\tPage ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES] })] })] }) },
      children: body,
    }],
  });
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
}
