// The deal workbook: costs, break-even and price scenarios with live formulas. Written directly as
// Excel XML because a full spreadsheet library is too heavy for an edge function.
import { strToU8, zipSync } from "npm:fflate@0.8.2";
import { BRAND, factsOf, priceOf, type Deal } from "./content.ts";
import type { SaleCase } from "./figures.ts";
import { costsOf, type Comp, type Forecast, type Terms } from "./finance.ts";

// Style numbers match the cellXfs order in STYLES.
const S = { text: 0, title: 1, head: 2, label: 3, inMoney: 4, inPct: 5, inNum: 6, money: 7, pct: 8, strongMoney: 9, strongPct: 10, note: 11, strong: 12 } as const;
type Cell = { v?: string | number; f?: string; s: number } | null;
interface Sheet { name: string; cols: number[]; rows: Cell[][]; merges?: string[]; freeze?: number }

// eslint-disable-next-line no-control-regex -- Excel rejects these characters
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function sheetXml(s: Sheet): string {
  const rows = s.rows.map((r, i) => `<row r="${i + 1}"${i < 2 ? ` ht="${i ? 34 : 30}" customHeight="1"` : ""}>${r.map((c, k) => {
    if (!c) return "";
    const at = `r="${String.fromCharCode(65 + k)}${i + 1}" s="${c.s}"`;
    if (c.f) return `<c ${at}${typeof c.v === "string" ? ' t="str"' : ""}><f>${esc(c.f)}</f><v>${esc(String(c.v ?? 0))}</v></c>`;
    if (typeof c.v === "number") return `<c ${at}><v>${c.v}</v></c>`;
    return c.v ? `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>` : `<c ${at}/>`;
  }).join("")}</row>`).join("");
  const pane = s.freeze ? `<pane ySplit="${s.freeze}" topLeftCell="A${s.freeze + 1}" activePane="bottomLeft" state="frozen"/>` : "";
  return `${X}<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1"/><cols>${s.cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData>${s.merges?.length ? `<mergeCells count="${s.merges.length}">${s.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}<pageMargins left="0.6" right="0.6" top="0.7" bottom="0.7" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToHeight="0"/></worksheet>`;
}

function styles(currency: string): string {
  const sym = ({ GBP: "£", USD: "$", EUR: "€" } as Record<string, string>)[currency] ?? `${currency} `, m = esc(`"${sym}"#,##0;[Red]-"${sym}"#,##0`);
  const font = (o: string, sz = 11, color = "1F2937") => `<font>${o}<sz val="${sz}"/><color rgb="FF${color}"/><name val="Calibri"/></font>`;
  const fill = (h: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${h}"/></patternFill></fill>`;
  const xf = (num: number, f: number, fl: number, b: number, al = "") => `<xf numFmtId="${num}" fontId="${f}" fillId="${fl}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" ${al}/></xf>`;
  return `${X}<styleSheet xmlns="${NS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="${m}"/><numFmt numFmtId="165" formatCode="0.0%;[Red]-0.0%"/></numFmts><fonts count="6">${font("")}${font("<b/>", 16, "0B1F3A")}${font("<b/>", 11, "FFFFFF")}${font("", 11, "1D4ED8")}${font("<b/>", 11, "0B1F3A")}${font("", 10, "64748B")}</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill("0B1F3A")}${fill("FFF8E8")}${fill("F4F6F9")}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFDCE2EA"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13">${[
    xf(0, 0, 0, 1, 'wrapText="1"'), xf(0, 1, 0, 0), xf(0, 2, 2, 0, 'wrapText="1"'), xf(0, 0, 0, 1), xf(164, 3, 3, 1), xf(165, 3, 3, 1), xf(2, 3, 3, 1),
    xf(164, 0, 0, 1), xf(165, 0, 0, 1), xf(164, 4, 4, 1), xf(165, 4, 4, 1), xf(0, 5, 0, 0, 'wrapText="1"'), xf(0, 4, 4, 1)].join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}

export interface SheetData { terms?: Terms; assumed?: string[]; resale?: SaleCase[] | null; forecast?: Forecast | null; comps?: (Comp & { from: string })[] }
export function toXlsx(deal: Deal, x: SheetData = {}): Uint8Array {
  const T = x.terms ?? {}, r2 = (n: number) => Math.round(n * 100) / 100;
  const p = priceOf(deal), P = p.amount ?? 0, K = costsOf(P, T), feePct = (T.fee_pct ?? 0) / 100, other = r2(K.buying - P - P * feePct), sell = (T.selling_pct ?? 0) / 100, spent = r2(K.buying + K.yearly), got = r2(P * (1 - sell)), t = (v: string, s: number = S.text): Cell => ({ v, s });
  const ret = spent ? r2(((got - spent) / spent) * 1e4) / 1e4 : "";
  // Costs come from the figures saved for this deal and start at zero otherwise: the sheet never invents one.
  const costs: Sheet = { name: "Costs and return", cols: [38, 18, 62], merges: ["A2:C2"], rows: [
    [t("Costs and return", S.title)], [t(`Change the blue figures on a cream background. Everything else works itself out. ${x.assumed?.length ? `Not confirmed yet, so allowances are used: ${x.assumed.join("; ")}.` : "A zero means no figure has been confirmed yet."}`, S.note)], [],
    [t("Your figures", S.head), t("", S.head), t("Note", S.head)],
    [t("Purchase price", S.label), { v: P, s: S.inMoney }, t(p.basis)],
    [t("Our fee, % of price", S.label), { v: feePct, s: S.inPct }, t("Add auction fees, tax or duty here if they are a share of the price")],
    [t("Other buying costs", S.label), { v: other, s: S.inMoney }, t("VAT on our fee, delivery, inspection, legal work")],
    [t("Holding costs each year", S.label), { v: K.yearly, s: S.inMoney }, t("Storage, insurance, maintenance")],
    [t("Years held", S.label), { v: 1, s: S.inNum }, t("Use decimals for part years")],
    [t("Income each year", S.label), { v: 0, s: S.inMoney }, t("Rent or distributions, only if confirmed")],
    [t("Sale price", S.label), { v: P, s: S.inMoney }, t("Starts at the purchase price. This is not a forecast.")],
    [t("Selling costs, % of sale", S.label), { v: sell, s: S.inPct }, t("Commission, listing and payment fees")], [],
    [t("Result", S.head), t("", S.head), t("How it's worked out", S.head)],
    [t("Total cost", S.strong), { f: "B5*(1+B6)+B7+B8*B9", v: spent, s: S.strongMoney }, t("Price, buying costs and holding costs")],
    [t("Received after selling costs", S.label), { f: "B11*(1-B12)+B10*B9", v: got, s: S.money }, t("Sale less selling costs, plus income")],
    [t("Profit or loss before tax", S.strong), { f: "B16-B15", v: r2(got - spent), s: S.strongMoney }, t("Received less total cost")],
    [t("Return on total cost", S.label), { f: 'IF(B15>0,B17/B15,"")', v: ret, s: S.pct }, t("Whole period")],
    [t("Return each year", S.label), { f: 'IF(AND(B15>0,B16>0,B9>0),(B16/B15)^(1/B9)-1,"")', v: ret, s: S.pct }, t("Approximate: treats all costs and income as paid at the start and end")],
    [t("Break-even sale price", S.strong), { f: 'IF(B12<1,(B15-B10*B9)/(1-B12),"")', v: r2(spent / (1 - sell)), s: S.strongMoney }, t("The sale price that covers every cost")],
  ] };
  const steps = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3];
  const scen: Sheet = { name: "Price scenarios", cols: [24, 20, 20, 20, 18], merges: ["A2:E2"], freeze: 4, rows: [
    [t("Price scenarios", S.title)], [t("What happens to your result if the sale price changes. These are sums, not predictions.", S.note)], [],
    ["Change in price", "Sale price", "Received", "Profit or loss", "Return"].map((x) => t(x, S.head)),
    ...steps.map((s, i): Cell[] => { const r = i + 5, sale = Math.round(P * (1 + s) * 100) / 100; return [{ v: s, s: S.inPct }, { f: `'Costs and return'!$B$5*(1+A${r})`, v: sale, s: S.money },
      { f: `B${r}*(1-'Costs and return'!$B$12)+'Costs and return'!$B$10*'Costs and return'!$B$9`, v: r2(sale * (1 - sell)), s: S.money }, { f: `C${r}-'Costs and return'!$B$15`, v: r2(sale * (1 - sell) - spent), s: S.money },
      { f: `IF('Costs and return'!$B$15>0,D${r}/'Costs and return'!$B$15,"")`, v: spent ? (sale * (1 - sell) - spent) / spent : "", s: S.pct }]; }),
  ] };
  const sold = (x.comps ?? []).filter((q) => q.currency === p.currency && (q.basis === "sold" || q.basis === "hammer")).slice(0, 10), avg = sold.length ? r2(sold.reduce((n, q) => n + q.price, 0) / sold.length) : 0;
  // Predictions appear only when the evidence supports them. The rates are in blue, so anyone can test their own.
  const F = x.forecast, pred: Sheet | null = F ? { name: "Predicted returns", cols: [16, 14, 12, 18, 18, 18, 18, 14], merges: ["A2:H2"], freeze: 6, rows: [
    [t("Predicted returns", S.title)], [t("Calculated from past prices and stated assumptions. Not a promise. The result could be worse than the low case, and you could lose everything.", S.note)],
    [t("Starting value", S.label), { v: F.start, s: S.inMoney }], [],  [t("Change the blue rates to test your own view. Documents 22 and 23 explain them.", S.note)],
    ["Case", "Rate a year", "Years", "Sale price", "You receive", "Total spent", "Profit or loss", "Each year"].map((k) => t(k, S.head)),
    ...F.cases.flatMap((k) => k.years.map((y) => [k, y] as const)).map(([k, y], i): Cell[] => { const n = i + 7, sale = F.start * Math.pow(1 + k.rate, y.year), take = sale * (1 - sell), out = K.buying + K.yearly * y.year; return [t(k.name, S.label), { v: k.rate, s: S.inPct }, { v: y.year, s: S.inNum },
      { f: `$B$3*(1+B${n})^C${n}`, v: r2(sale), s: S.money }, { f: `D${n}*(1-'Costs and return'!$B$12)`, v: r2(take), s: S.money }, { f: `'Costs and return'!$B$5*(1+'Costs and return'!$B$6)+'Costs and return'!$B$7+'Costs and return'!$B$8*C${n}`, v: r2(out), s: S.money },
      { f: `E${n}-F${n}`, v: r2(take - out), s: S.money }, { f: `IF(AND(E${n}>0,F${n}>0),(E${n}/F${n})^(1/C${n})-1,"")`, v: out > 0 ? Math.pow(take / out, 1 / y.year) - 1 : "", s: S.pct }]; }),
  ] } : null;
  const R = x.resale, quick: Sheet | null = R?.length ? { name: "Quick resale", cols: [28, 18, 18, 18, 18, 14], merges: ["A2:F2"], freeze: 4, rows: [
    [t("Resale within a year", S.title)], [t("Sale prices come from similar sales. Change the blue prices to test your own. Not a promise.", S.note)], [], ["Case", "Sale price", "You receive", "Total spent", "Profit or loss", "Each year"].map((q) => t(q, S.head)),
    ...R.map((q, i): Cell[] => { const n = i + 5; return [t(q.name, S.label), { v: q.sale, s: S.inMoney }, { f: `B${n}*(1-'Costs and return'!$B$12)`, v: r2(q.sale * (1 - sell)), s: S.money }, { f: "'Costs and return'!$B$5*(1+'Costs and return'!$B$6)+'Costs and return'!$B$7+'Costs and return'!$B$8", v: spent, s: S.money },
      { f: `C${n}-D${n}`, v: r2(q.sale * (1 - sell) - spent), s: S.money }, { f: `IF(D${n}>0,C${n}/D${n}-1,"")`, v: spent ? (q.sale * (1 - sell)) / spent - 1 : "", s: S.pct }]; }),
  ] } : null;
  const comp: Sheet = { name: "Comparable sales", cols: [44, 16, 18, 18, 48], merges: ["A2:E2"], freeze: 4, rows: [
    [t("Comparable sales", S.title)], [t("Completed sales found in the research. Add more with evidence. Asking prices don't count. The average updates as you type.", S.note)], [],
    ["Item sold", "Date", "Price", "Against our price", "Evidence (link or reference)"].map((x) => t(x, S.head)),
    ...Array.from({ length: 10 }, (_, i): Cell[] => { const q = sold[i]; return [t(q?.item ?? ""), t(q?.date ?? ""), q ? { v: q.price, s: S.inMoney } : { s: S.inMoney }, { f: `IF(AND(C${i + 5}>0,'Costs and return'!$B$5>0),C${i + 5}/'Costs and return'!$B$5-1,"")`, v: q && P ? q.price / P - 1 : "", s: S.pct }, t(q?.from ?? "")]; }),
    [t("Average of sales entered", S.strong), t("", S.strong), { f: 'IF(COUNT(C5:C14)>0,AVERAGE(C5:C14),"")', v: avg || "", s: S.strongMoney }, { f: `IF(AND(COUNT(C5:C14)>0,'Costs and return'!$B$5>0),C15/'Costs and return'!$B$5-1,"")`, v: avg && P ? avg / P - 1 : "", s: S.strongPct }, t("", S.strong)],
  ] };
  const facts: Sheet = { name: "Deal facts", cols: [34, 70], rows: [[t(deal.title.slice(0, 200), S.title)], [], [t("Fact", S.head), t("Recorded value", S.head)], ...factsOf(deal).map(([a, b]): Cell[] => [t(a, S.label), t(b)]),
    [], [t("Research only. Not financial advice.", S.note)]] };
  const sheets = [costs, scen, ...(quick ? [quick] : []), ...(pred ? [pred] : []), comp, facts], files: Record<string, Uint8Array> = {}, put = (n: string, x: string) => { files[n] = strToU8(x); };
  put("[Content_Types].xml", `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  put("_rels/.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  put("docProps/core.xml", `${X}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(deal.title)}</dc:title><dc:creator>${esc(BRAND)}</dc:creator></cp:coreProperties>`);
  put("xl/workbook.xml", `${X}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
  put("xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId9" Type="${REL}/styles" Target="styles.xml"/></Relationships>`);
  put("xl/styles.xml", styles(p.currency));
  sheets.forEach((s, i) => put(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)));
  return zipSync(files, { level: 6 });
}

/** Every document in one zip, inside a folder named after the deal. */
export function toZip(folder: string, files: { name: string; bytes: Uint8Array }[]): Uint8Array {
  return zipSync({ [folder]: Object.fromEntries(files.map((f) => [f.name, f.bytes])) }, { level: 0 });
}
