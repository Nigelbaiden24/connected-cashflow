// Lays out a stored report for reading. Reports are kept as plain pages of HTML, so everything here works on old and new ones:
// tables that can't fit a phone get a label for each cell, charts are redrawn with text large enough to read, cases, risks and
// closing notes get their own look, and sources fold away. No word or figure is changed. The result is cleaned by the reader.
export interface Figure { label: string; value: string }
export interface Part { title: string; html: string }
export interface Laid { figures: Figure[]; parts: Part[]; sources: number }
interface Page { title?: string | null; html?: string | null }

const said = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
const NUMBER = /^[\s£$€+\-−–~<>]*\d[\d,.]*\s*(%|x|bn|m|k|tn|billion|million|trillion)?\s*(\[\d+\])*$/i;
const CASES: [RegExp, string][] = [[/^(if conditions improve|bull case)/i, "up"], [/^(if little changes|base case)/i, "flat"], [/^(if conditions worsen|bear case)/i, "down"]];

/** Turns a drawn chart back into its points, or null if it isn't one of ours. */
export function chartOf(svg: Element) {
  const n = (e: Element, a: string) => Number(e.getAttribute(a)), texts = [...svg.querySelectorAll("text")], line = !!svg.querySelector("polyline");
  const marks = [...svg.querySelectorAll(line ? "circle" : "rect")], title = texts[0], unit = texts[1], count = marks.length; if (count < 2 || !title || texts.length !== 5 + count * 2) return null;
  // The order is fixed by the server: title, unit, three grid labels, a value for each point, then a name for each point.
  const zero = Number(svg.querySelectorAll("line")[0]?.getAttribute("y1")), shown = texts.slice(5, 5 + count), names = texts.slice(5 + count);
  const points = marks.map((m, i) => { const down = m.getAttribute("fill") === "#dc2626"; return { name: said(names[i]), value: said(shown[i]), size: line ? zero - n(m, "cy") : n(m, "height"), down }; });
  return points.every((p) => p.name && p.value && Number.isFinite(p.size)) ? { title: said(title), unit: said(unit), line, points } : null;
}

export function layOut(pages: Page[]): Laid {
  const doc = new DOMParser().parseFromString("<body></body>", "text/html"), figures: Figure[] = []; let sources = 0;
  const make = (tag: string, cls = "", text = "") => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const until = (from: Element, stop: (e: Element) => boolean) => { const out: Element[] = []; for (let e = from.nextElementSibling; e && !stop(e); e = e.nextElementSibling) out.push(e); return out; };
  const heading = (e: Element) => /^H[1-6]$/.test(e.tagName);

  const table = (t: Element) => {
    const heads = [...t.querySelectorAll("thead th")].map(said), rows = [...t.querySelectorAll("tbody tr")]; if (!heads.length) { const first = t.querySelector("tr"); if (first?.querySelector("th") && !first.querySelector("td")) { heads.push(...[...first.children].map(said)); rows.push(...[...t.querySelectorAll("tr")].filter((x) => x !== first && !rows.includes(x))); first.classList.add("head"); } }
    const cells = rows.map((r) => [...r.children]), wide = Math.max(heads.length, ...cells.map((r) => r.length)), longest = Math.max(0, ...cells.flat().map((c) => said(c).length));
    if (/^key (metrics|figures)$/i.test(said(t.previousElementSibling)) && /value/i.test(heads[1] ?? "") && cells.every((r) => r.length >= 2)) {
      const grid = make("div", "metrics"); for (const r of cells) { const box = make("div", "metric"), v = make("strong", "value"); v.innerHTML = r[1]!.innerHTML; box.append(make("span", "label", said(r[0])), v); if (said(r[2])) box.append(make("small", "", said(r[2]))); grid.append(box); } t.replaceWith(grid); return;
    }
    for (let i = 1; i < wide; i++) { const col = cells.map((r) => r[i]).filter(Boolean); if (col.length && col.filter((c) => NUMBER.test(said(c)) || said(c) === "—").length === col.length) { col.forEach((c) => c!.classList.add("num")); t.querySelector("tr")?.children[i]?.classList.add("num"); } }
    for (const r of cells) r.forEach((c, i) => { if (heads[i]) c.setAttribute("data-label", heads[i]!); if (said(c) === "—") c.classList.add("none"); if (/^(likelihood|impact)$/i.test(heads[i] ?? "") && /^(low|medium|high)$/i.test(said(c))) { const s = make("span", `level level-${said(c).toLowerCase()}`, said(c)); c.replaceChildren(s); } });
    t.classList.add("data-table"); if (heads.length > 2 && (longest > 26 || wide > 4)) t.classList.add("as-cards"); const box = make("div", "table-box"); t.replaceWith(box); box.append(t);
  };
  const chart = (svg: Element) => {
    const c = chartOf(svg), figure = svg.closest("figure"); if (!c || !figure) return; const top = Math.max(...c.points.map((p) => Math.abs(p.size))) || 1;
    const head = make("div", "chart-head"); head.append(make("strong", "", c.title), make("span", "", c.unit));
    if (!c.line) {
      const list = make("ul", "bars"); for (const p of c.points) { const li = make("li", p.down ? "down" : ""), bar = make("i"); bar.setAttribute("style", `width:${Math.max(1.5, (Math.abs(p.size) / top) * 100).toFixed(1)}%`); const track = make("span", "track"); track.append(bar); li.append(make("span", "name", p.name), track, make("b", "", p.value)); list.append(li); }
      svg.replaceWith(head, list);
    } else {
      const W = 340, H = 190, ns = "http://www.w3.org/2000/svg", el = (tag: string, a: Record<string, string | number>, text = "") => { const e = doc.createElementNS(ns, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (text) e.textContent = text; return e; };
      const hi = Math.max(0, ...c.points.map((p) => p.size)), lo = Math.min(0, ...c.points.map((p) => p.size)), x = (i: number) => 26 + (i * (W - 52)) / (c.points.length - 1), y = (v: number) => 26 + (1 - (v - lo) / (hi - lo || 1)) * (H - 56), every = Math.ceil(c.points.length / 5), named = (i: number) => (c.points.length - 1 - i) % every === 0;
      const s = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${c.title}: ${c.points.map((p) => `${p.name} ${p.value}`).join(", ")}`, class: "line" }), path = c.points.map((p, i) => `${x(i).toFixed(1)},${y(p.size).toFixed(1)}`);
      s.append(el("line", { x1: 8, x2: W - 8, y1: y(0), y2: y(0), class: "base" }), el("polygon", { points: `${x(0)},${y(0)} ${path.join(" ")} ${x(c.points.length - 1)},${y(0)}`, class: "area" }), el("polyline", { points: path.join(" "), class: "stroke" }));
      c.points.forEach((p, i) => { if (!named(i)) return; s.append(el("circle", { cx: x(i), cy: y(p.size), r: 3.5, class: "dot" }), el("text", { x: x(i), y: y(p.size) - 9, "text-anchor": "middle", class: "shown" }, p.value), el("text", { x: x(i), y: H - 6, "text-anchor": "middle", class: "when" }, p.name)); });
      svg.replaceWith(head, s);
    }
    // The caption began with the same title and unit, which now stand above the chart.
    const cap = figure.querySelector("figcaption"), first = cap?.firstChild, lead = `${c.title}, ${c.unit}, `; if (first?.nodeType === 3 && first.nodeValue?.startsWith(lead)) first.nodeValue = first.nodeValue.slice(lead.length);
  };
  const dress = (body: Element, last: boolean) => {
    const grid = body.firstElementChild; if (!figures.length && grid?.classList.contains("stat-grid")) { for (const s of grid.querySelectorAll(".stat")) { const label = said(s.querySelector(".label")), value = said(s.querySelector(".value")); if (label && value) figures.push({ label, value }); } grid.remove(); }
    body.querySelectorAll("table").forEach(table); body.querySelectorAll("figure svg").forEach(chart);
    for (const h of [...body.querySelectorAll(":scope > h3")]) { const kind = CASES.find(([re]) => re.test(said(h)))?.[1]; if (!kind) continue; const box = make("section", `case case-${kind}`), rest = until(h, (e) => heading(e) || e.matches(".callout, .note")); h.replaceWith(box); box.append(h, ...rest); }
    for (const c of body.querySelectorAll(".callout")) { const t = said(c.querySelector("h3, h4, strong")).toLowerCase(); if (/executive summary|key (points|takeaways)/.test(t)) c.classList.add("points"); else if (/bottom line/.test(t)) c.classList.add("closing"); else if (/prove this wrong|thesis killers/.test(t)) c.classList.add("doubt"); }
    if (last) for (const h of [...body.querySelectorAll(":scope > h3")]) {
      const t = said(h), rest = until(h, heading), n = /^sources$/i.test(t) ? rest.reduce((k, e) => k + e.querySelectorAll(":scope > li").length, 0) : 0; if (!(n || /^methodology$/i.test(t))) continue; sources = n || sources;
      const box = make("details"), sum = make("summary", "", n ? `Sources (${n})` : "How this was researched"); h.replaceWith(box); box.append(sum, ...rest);
    }
  };

  const given = pages.map((p) => { const body = new DOMParser().parseFromString(p.html ?? "", "text/html").body; return { title: (p.title ?? "").trim(), body: body as Element }; });
  // An older report can be one long page. Its own headings become the sections.
  if (given.length === 1) {
    let b = given[0]!.body; while (b.children.length === 1 && /^(DIV|ARTICLE|SECTION|MAIN)$/.test(b.firstElementChild!.tagName) && !b.firstElementChild!.className) b = b.firstElementChild!;
    if (b.querySelectorAll(":scope > h2").length > 1) { const split: typeof given = [{ title: given[0]!.title, body: make("div") }]; for (const n of [...b.childNodes]) { if ((n as Element).tagName === "H2") split.push({ title: said(n as Element), body: make("div") }); else split[split.length - 1]!.body.append(n); } given.splice(0, 1, ...split.filter((s) => said(s.body) || s.body.querySelector("svg, img"))); }
  }
  given.forEach((g, i) => dress(g.body, i === given.length - 1));
  return { figures, parts: given.map((g) => ({ title: g.title, html: g.body.innerHTML })).filter((p) => p.html.trim()), sources };
}
