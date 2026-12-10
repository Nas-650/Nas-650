// Every graphic on the page. Each function takes a theme (THEMES.dark / THEMES.light)
// and returns a complete SVG document. Widths follow GitHub's README column:
// 824 = full row, 410 = half, 200 = quarter, 520 + 296 = the hero pair.
import { ago, clip, esc, fmt, initials, LANG_COLORS, len, monoW, pad2, polar, r2, sansW, statusDot, svg, wrap, wrapLines } from './kit.mjs';
import { icon, slugFor } from './icons.mjs';

export const slug = slugFor;
export const SPACE = 4.4; // the gap GitHub leaves between inline images (one space at 16px)
const FULL = 824;

const marks = (t, w, h, k = 12) =>
  [`M1 ${k}V1H${k}`, `M${w - k} 1H${w - 1}V${k}`, `M1 ${h - k}V${h - 1}H${k}`, `M${w - k} ${h - 1}H${w - 1}V${h - k}`]
    .map((d) => `<path d="${d}" stroke="${t.faint}" stroke-width="1.5" fill="none"/>`).join('');
const frame = (t, w, h) => `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="12" fill="${t.panel}" stroke="${t.line}"/>`;
const label = (x, y, text, cls = 'muted', anchor = 'start') =>
  `<text x="${r2(x)}" y="${r2(y)}" class="mono ${cls}" font-size="10.5" letter-spacing="1.5" text-anchor="${anchor}"${cls === 'accent' ? ' font-weight="600"' : ''}>${esc(text)}</text>`;
const sampleTag = (t, xRight, y) => {
  const w = 74;
  return `<rect x="${xRight - w}" y="${y - 12}" width="${w}" height="17" rx="4" fill="none" stroke="${t.faint}" stroke-dasharray="3 2"/>`
    + `<text x="${xRight - w / 2}" y="${y}" class="mono faint" font-size="9.5" letter-spacing="1" text-anchor="middle">SAMPLE DATA</text>`;
};

/* ── hero ──────────────────────────────────────────────────────────────── */

export const HERO_H = 296;

export function heroIdentity(t, { cfg, gh, flagSample, warn }) {
  const W = 520, H = HERO_H, L = 26;
  const role = cfg.role.toUpperCase();
  const roleW = len(role) * (12.5 * 0.6 + 3) - 3;
  const nameSize = Math.min(50, Math.floor((W - 2 * L) / (len(cfg.name) * 0.6)));
  const tag = wrap(cfg.tagline, 50);
  if (tag.length > 2) warn(`tagline wraps to ${tag.length} lines — about 95 characters (2 lines) looks best`);
  const year = new Date(gh.createdAt).getUTCFullYear();
  const stats = [[String(year), 'ON GITHUB SINCE'], [fmt(gh.publicRepos), 'PUBLIC REPOS'], [fmt(gh.calendar.total), 'CONTRIBUTIONS · 1Y']];
  const colW = (W - 2 * L) / stats.length;

  const body = [
    marks(t, W, H),
    statusDot(t, L + 4, 37),
    `<text x="${L + 16}" y="42" class="sans text" font-size="13">${esc(cfg.status)}<tspan class="muted"> · ${esc(cfg.location)}</tspan></text>`,
    flagSample ? sampleTag(t, W - L, 41) : '',
    `<text x="${L + 1}" y="86" class="mono accent" font-size="12.5" font-weight="600" textLength="${r2(roleW)}" lengthAdjust="spacing">${esc(role)}</text>`,
    `<rect class="caret" x="${r2(L + 1 + roleW + 7)}" y="75" width="8" height="14" fill="${t.accent}"/>`,
    `<text x="${L - 1}" y="${86 + 12 + nameSize * 0.78}" class="sans text" font-size="${nameSize}" font-weight="700" letter-spacing="-0.5">${esc(cfg.name)}</text>`,
    ...tag.map((line, i) => `<text x="${L}" y="${180 + i * 25}" class="sans muted" font-size="16.5">${esc(line)}</text>`),
    `<line x1="${L}" y1="228.5" x2="${W - L}" y2="228.5" stroke="${t.soft}"/>`,
    ...stats.map(([value, key], i) => {
      const x = L + i * colW + (i ? 18 : 0);
      const divider = i ? `<line x1="${r2(L + i * colW) + 0.5}" y1="242" x2="${r2(L + i * colW) + 0.5}" y2="282" stroke="${t.soft}"/>` : '';
      return `${divider}<text x="${r2(x)}" y="264" class="sans text" font-size="24" font-weight="700">${esc(value)}</text>`
        + `<text x="${r2(x)}" y="283" class="mono muted" font-size="10" letter-spacing="1.2">${key}</text>`;
    }),
  ];
  return svg({
    w: W, h: H, t,
    title: `${cfg.name} — ${cfg.role}. ${cfg.tagline} On GitHub since ${year}, ${gh.publicRepos} public repositories, ${fmt(gh.calendar.total)} contributions in the last year.`,
    css: `.caret{animation:blink 1.1s steps(1) infinite}@keyframes blink{50%{opacity:0}}`,
    body: body.join('\n'),
  });
}

export function heroRadar(t, { cfg }) {
  const W = 296, H = HERO_H, cx = W / 2, cy = H / 2, rN = 78, rDial = 92, rLab = 106, period = 8;
  const codes = domainsInOrder(cfg).map(({ node }) => node.code);
  const n = codes.length;
  const rings = [rN, 52, 26].map((r, i) => `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${i ? t.soft : t.line}" fill="none"/>`).join('');
  const cross = `<path d="M${cx - rDial} ${cy}H${cx + rDial}M${cx} ${cy - rDial}V${cy + rDial}" stroke="${t.soft}" stroke-dasharray="2 4"/>`;
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const [x1, y1] = polar(cx, cy, rDial - (i % 3 === 0 ? 4 : 2), i * 5);
    const [x2, y2] = polar(cx, cy, rDial, i * 5);
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${t.faint}" stroke-opacity=".7"/>`;
  }).join('');
  const slices = Array.from({ length: 12 }, (_, i) => {
    const a1 = -90 - i * 3, a0 = a1 - 3.4;
    const [x0, y0] = polar(cx, cy, rN, a0);
    const [x1, y1] = polar(cx, cy, rN, a1);
    return `<path d="M${cx} ${cy}L${x0} ${y0}A${rN} ${rN} 0 0 1 ${x1} ${y1}Z" fill="${t.accent}" fill-opacity="${r2(0.3 * (1 - i / 12) ** 1.6)}"/>`;
  }).join('');
  // nodes go clockwise in stage order, so the sweep reads Attract → Convert → Operate → Automate
  const order = cfg.stages.flatMap((s) => s.nodes.slice(0, 2).map((node) => node.code));
  const blips = order.map((code, i) => {
    const deg = -90 + (360 / n) * i, rad = (deg * Math.PI) / 180;
    const [x, y] = polar(cx, cy, rN, deg);
    const [lx, ly] = polar(cx, cy, rLab, deg);
    const [tx1, ty1] = polar(cx, cy, rDial - 7, deg);
    const [tx2, ty2] = polar(cx, cy, rDial + 3, deg);
    const anchor = Math.cos(rad) > 0.3 ? 'start' : Math.cos(rad) < -0.3 ? 'end' : 'middle';
    const dy = Math.sin(rad) > 0.3 ? 8 : Math.sin(rad) < -0.3 ? 0 : 4;
    const delay = r2((period / n) * i);
    return `<line x1="${tx1}" y1="${ty1}" x2="${tx2}" y2="${ty2}" stroke="${t.muted}" stroke-width="1.25"/>
<circle class="blip" style="animation-delay:${delay}s" cx="${x}" cy="${y}" r="4" stroke="${t.accent}" fill="none" vector-effect="non-scaling-stroke"/>
<circle class="node" style="animation-delay:${delay}s" cx="${x}" cy="${y}" r="3.5"/>
<text x="${lx}" y="${r2(ly + dy)}" class="mono muted" font-size="11" letter-spacing="1" text-anchor="${anchor}">${esc(code)}</text>`;
  }).join('\n');
  const hub = `<circle cx="${cx}" cy="${cy}" r="17" fill="${t.panel}" stroke="${t.line}"/>
<text x="${cx}" y="${cy + 4}" class="mono text" font-size="11" font-weight="700" text-anchor="middle" letter-spacing="0.5">${esc(initials(cfg.name))}</text>`;
  return svg({
    w: W, h: H, t,
    title: `Radar of what I build: ${codes.join(', ')}`,
    css: `.sweep{transform-origin:${cx}px ${cy}px;animation:spin ${period}s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.node{fill:${t.muted};animation:ping ${period}s linear infinite}
@keyframes ping{0%{fill:${t.accent}}18%,100%{fill:${t.muted}}}
.blip{opacity:0;transform-box:fill-box;transform-origin:center;animation:blip ${period}s ease-out infinite}
@keyframes blip{0%{opacity:.9;transform:scale(1)}25%,100%{opacity:0;transform:scale(3.5)}}`,
    body: [rings, cross, ticks, `<circle cx="${cx}" cy="${cy}" r="${rDial}" stroke="${t.soft}" fill="none"/>`,
      `<g class="sweep">${slices}<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - rN}" stroke="${t.accent}" stroke-width="1.5"/></g>`,
      blips, hub].join('\n'),
  });
}

/* ── link buttons ──────────────────────────────────────────────────────── */

export const buttonWidth = (link) => Math.ceil(14 + 16 + 9 + sansW(link.label, 13, true) + 10 + 10 + 14);

function linkGlyph(t, link, store, x, y) {
  const kind = (link.icon ?? link.label).toLowerCase();
  const s = `stroke="${t.text}" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  if (/globe|web|site|portfolio/.test(kind)) {
    return `<g ${s}><circle cx="${x + 8}" cy="${y + 8}" r="7"/><ellipse cx="${x + 8}" cy="${y + 8}" rx="3" ry="7"/><path d="M${x + 1} ${y + 8}H${x + 15}"/></g>`;
  }
  if (/mail/.test(kind)) {
    return `<g ${s}><rect x="${x + 1}" y="${y + 3}" width="14" height="10" rx="2"/><path d="M${x + 1.5} ${y + 4}L${x + 8} ${y + 9}L${x + 14.5} ${y + 4}"/></g>`;
  }
  if (/linkedin/.test(kind)) {
    return `<rect x="${x}" y="${y}" width="16" height="16" rx="3" fill="${t.text}"/><text x="${x + 8}" y="${y + 12.5}" class="sans" font-size="10.5" font-weight="700" text-anchor="middle" fill="${t.panel}">in</text>`;
  }
  return icon(store, link.icon ?? link.label, { x, y, size: 16, t });
}

export function linkButton(t, link, store) {
  const W = buttonWidth(link), H = 36;
  return svg({
    w: W, h: H, t, title: link.label,
    body: `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="8" fill="${t.panel}" stroke="${t.line}"/>
${linkGlyph(t, link, store, 14, 10)}
<text x="39" y="22.5" class="sans text" font-size="13" font-weight="600">${esc(link.label)}</text>
<text x="${W - 14}" y="22.5" class="sans muted" font-size="12" text-anchor="end">↗</text>`,
  });
}

/* ── what I build: a pipeline strip over a grid of domain cards ────────── */

export const CARD_W = 200;

/** Row 1 = the first node of every stage, row 2 = the second, so columns line up with stages. */
export function domainsInOrder(cfg) {
  const out = [];
  for (let row = 0; row < 2; row++) {
    cfg.stages.forEach((s, i) => { if (s.nodes[row]) out.push({ node: s.nodes[row], idx: `${pad2(i + 1)}.${row + 1}`, stage: s.stage }); });
  }
  return out;
}

export function pipeline(t, { cfg, warn }) {
  const W = FULL, H = 54, S = cfg.stages.length, y = 38;
  if (S !== 4) warn(`"stages" has ${S} entries; the card grid is designed for 4`);
  const rowW = S * CARD_W + (S - 1) * SPACE, off = (W - rowW) / 2;
  const centers = cfg.stages.map((_, i) => r2(off + i * (CARD_W + SPACE) + CARD_W / 2));
  const x0 = 14, x1 = W - 14, dots = 12, unit = 100;
  const duration = r2((x1 - x0) / dots / 40);
  const chev = centers.slice(0, -1).map((c, i) => {
    const gx = r2((c + centers[i + 1]) / 2);
    return `<path d="M${gx - 3} ${y - 4.5}L${gx + 1.5} ${y}L${gx - 3} ${y + 4.5}" stroke="${t.muted}" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  const nodes = cfg.stages.map((s, i) => `<text x="${centers[i]}" y="18" class="mono" font-size="11.5" font-weight="600" letter-spacing="2" text-anchor="middle"><tspan class="accent">${pad2(i + 1)}</tspan><tspan class="text" dx="7">${esc(s.stage.toUpperCase())}</tspan></text>
<circle cx="${centers[i]}" cy="${y}" r="4.5" fill="${t.panel}" stroke="${t.accent}" stroke-width="1.5"/>`);
  return svg({
    w: W, h: H, t,
    title: `Four stages: ${cfg.stages.map((s) => s.stage).join(' → ')}`,
    css: `.flow{animation:flow ${duration}s linear infinite}@keyframes flow{to{stroke-dashoffset:-${unit}}}`,
    body: [
      `<path d="M${x0} ${y}H${x1}" stroke="${t.line}" stroke-width="1.25"/>`,
      `<path class="flow" d="M${x0} ${y}H${x1}" pathLength="${dots * unit}" stroke="${t.accent}" stroke-width="4" stroke-linecap="round" stroke-dasharray="0.01 ${unit - 0.01}"/>`,
      ...chev, ...nodes,
    ].join('\n'),
  });
}

export function domainCard(t, { node, idx }, store, warn) {
  const W = CARD_W, H = 176, L = 16;
  const lines = wrap(node.desc, 26);
  if (lines.length > 3) warn(`"${node.title}" description needs ${lines.length} lines; 3 fit (≈ 75 characters)`);
  if (len(node.title) > 19) warn(`"${node.title}" title may overflow its card`);
  const tools = (node.tools ?? []).slice(0, 6);
  return svg({
    w: W, h: H, t,
    title: `${node.title}. ${node.desc}${tools.length ? ` Tools: ${tools.join(', ')}.` : ''}`,
    body: [
      frame(t, W, H),
      label(L, 28, node.code, 'accent'),
      label(W - L, 28, idx, 'faint', 'end'),
      `<text x="${L}" y="56" class="sans text" font-size="16" font-weight="600">${esc(node.title)}</text>`,
      ...lines.slice(0, 3).map((line, i) => `<text x="${L}" y="${78 + i * 18}" class="sans muted" font-size="12">${esc(line)}</text>`),
      `<line x1="${L}" y1="136.5" x2="${W - L}" y2="136.5" stroke="${t.soft}"/>`,
      ...tools.map((name, k) => icon(store, name, { x: L + k * 25, y: 148, size: 16, t })),
    ].join('\n'),
  });
}

/* ── selected work ─────────────────────────────────────────────────────── */

const ACRONYMS = new Set(['ai', 'api', 'cms', 'seo', 'pos', 'ui', 'ux', 'sdk', 'crm', 'erp', 'pwa', 'cli', 'llm', 'rag', 'ios', 'gpt', 'ocr', 'b2b', 'b2c', 'url', 'qr']);
const SPECIAL = { saas: 'SaaS', ios: 'iOS', nextjs: 'Next.js', nodejs: 'Node.js', github: 'GitHub', woocommerce: 'WooCommerce' };
/** "ai-support-agent" → "AI Support Agent"; names that already have capitals are left alone. */
export const prettyName = (name) => (/[-_]/.test(name) || name === name.toLowerCase()
  ? name.split(/[-_\s]+/).filter(Boolean).map((w) => {
    const lower = w.toLowerCase();
    return SPECIAL[lower] ?? (ACRONYMS.has(lower) ? lower.toUpperCase() : w[0].toUpperCase() + w.slice(1));
  }).join(' ')
  : name);

const star = (cx, cy, r, fill) => {
  const pts = Array.from({ length: 10 }, (_, i) => polar(cx, cy, i % 2 ? r * 0.45 : r, -90 + i * 36).join(','));
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
};

/** Stack-code chips ("ECOM", "SEO"): the first is the project's main stack and is filled. */
function stackChips(t, codes, x, y) {
  const out = [];
  codes.forEach((code, i) => {
    const w = r2(monoW(code, 10.5, 1.5) - 1.5 + 18);
    out.push(i === 0
      ? `<rect x="${r2(x + 0.5)}" y="${y + 0.5}" width="${w - 1}" height="21" rx="5" fill="${t.accent}" fill-opacity=".12" stroke="${t.accent}" stroke-opacity=".55"/>`
      : `<rect x="${r2(x + 0.5)}" y="${y + 0.5}" width="${w - 1}" height="21" rx="5" fill="none" stroke="${t.line}"/>`);
    out.push(`<text x="${r2(x + 9)}" y="${y + 15}" class="mono ${i ? 'muted' : 'accent'}" font-size="10.5" letter-spacing="1.5"${i ? '' : ' font-weight="600"'}>${esc(code)}</text>`);
    x += w + 6;
  });
  return out.join('');
}

/** Logo + name for each tool, left to right (mono, so widths are predictable); what does not fit becomes "+N". */
function stackRow(t, store, tools, x, y, maxX, onOverflow) {
  const out = [];
  for (let i = 0; i < tools.length; i++) {
    const w = 14 + 5 + monoW(tools[i], 11);
    const rest = tools.length - i - 1;
    if (x + w + (rest ? 10 + 24 : 0) > maxX) {
      out.push(`<text x="${r2(x)}" y="${y + 11}" class="mono faint" font-size="11">+${tools.length - i}</text>`);
      onOverflow(i);
      break;
    }
    out.push(icon(store, tools[i], { x, y, size: 14, t }));
    out.push(`<text x="${r2(x + 19)}" y="${y + 11}" class="mono muted" font-size="11">${esc(tools[i])}</text>`);
    x += w + 10;
  }
  return out.join('');
}

export function projectCard(t, p, { cfg, store, warn, flagSample }) {
  const W = 410, H = 192, L = 20;
  const title = clip(p.title ?? prettyName(p.name), 32);
  const nodes = new Map(cfg.stages.flatMap((s) => s.nodes).map((n) => [n.code, n]));
  const codes = (p.stacks ?? []).filter((c) => nodes.has(c) || void warn(`project "${title}": stack "${c}" is not a code in "stages"`));
  const tools = p.stack ?? [];
  const lines = wrap(p.description || 'No description yet.', 54);
  if (lines.length > 3) warn(`project "${title}": description needs ${lines.length} lines; 3 fit (≈ 150 characters)`);
  const langColor = p.languageColor || LANG_COLORS[p.language] || t.faint;
  const host = p.homepage ? p.homepage.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : '';
  const starW = p.stars ? monoW(fmt(p.stars), 12) : 0;
  const right = host
    ? `<text x="${W - L}" y="31" class="sans accent" font-size="12.5" font-weight="600" text-anchor="end">${esc(clip(host, 26))} ↗</text>`
    : p.stars ? `${star(W - L - starW - 9, 27, 6, t.muted)}<text x="${W - L}" y="31" class="mono muted" font-size="12" text-anchor="end">${fmt(p.stars)}</text>`
      : flagSample ? sampleTag(t, W - L, 31)
        : `<text x="${W - L}" y="31" class="sans faint" font-size="12.5" text-anchor="end">GitHub ↗</text>`;
  // pinned / most-starred repos (no "stack") fall back to their main language
  const bottom = tools.length
    ? stackRow(t, store, tools, L, 165, W - L, (n) => warn(`project "${title}": only ${n} of ${tools.length} stack items fit; the rest show as "+${tools.length - n}"`))
    : p.language ? `<circle cx="${L + 5}" cy="171.5" r="5" fill="${langColor}"/><text x="${L + 16}" y="176" class="sans muted" font-size="12.5">${esc(p.language)}</text>` : '';
  return svg({
    w: W, h: H, t,
    title: `${title}${codes.length ? ` — ${codes.map((c) => nodes.get(c).title).join(', ')}` : ''}. ${p.description || ''}`
      + `${tools.length ? ` Built with ${tools.join(', ')}.` : p.language ? ` ${p.language}.` : ''}${host ? ` Live at ${host}.` : ''}`,
    body: [
      frame(t, W, H),
      codes.length ? stackChips(t, codes, L, 15) : label(L, 31, (p.kind || p.language || 'Repository').toUpperCase(), 'accent'),
      right,
      `<text x="${L}" y="68" class="sans text" font-size="19" font-weight="600">${esc(title)}</text>`,
      ...wrapLines(p.description || 'No description yet.', 54, 3).map((line, i) => `<text x="${L}" y="${94 + i * 19}" class="sans muted" font-size="13">${esc(line)}</text>`),
      `<line x1="${L}" y1="151.5" x2="${W - L}" y2="151.5" stroke="${t.soft}"/>`,
      bottom,
    ].join('\n'),
  });
}

/* ── toolbox ───────────────────────────────────────────────────────────── */

export function toolbox(t, { cfg, store, warn }) {
  const W = FULL, labelW = 140, chipH = 32, lineGap = 10, size = 12.5, gap = 8, rowGap = 20, iconS = 15;
  const parts = [];
  let y = 1;
  Object.entries(cfg.toolbox).forEach(([group, items], ri) => {
    if (ri) parts.push(`<line x1="0" y1="${r2(y - rowGap / 2)}" x2="${W}" y2="${r2(y - rowGap / 2)}" stroke="${t.soft}" stroke-dasharray="2 4"/>`);
    if (monoW(group, 11.5, 1.5) + 12 > labelW) warn(`toolbox group name may collide with its chips: "${group}"`);
    parts.push(`<text x="0" y="${y + 20.5}" class="mono muted" font-size="11.5" letter-spacing="1.5">${esc(group.toUpperCase())}</text>`);
    let x = labelW, ly = y;
    for (const raw of items) {
      const core = raw.endsWith('*');
      const name = core ? raw.slice(0, -1) : raw;
      const w = Math.ceil(12 + iconS + 8 + monoW(name, size) + 12);
      if (x + w > W && x > labelW) { x = labelW; ly += chipH + lineGap; }
      parts.push(`<rect x="${x + 0.5}" y="${ly + 0.5}" width="${w - 1}" height="${chipH - 1}" rx="8" fill="${core ? t.accent : t.panel}" fill-opacity="${core ? 0.1 : 1}" stroke="${core ? t.accent : t.line}"/>`);
      parts.push(icon(store, name, { x: x + 12, y: ly + (chipH - iconS) / 2, size: iconS, t }));
      parts.push(`<text x="${x + 12 + iconS + 8}" y="${ly + 20.5}" class="mono" font-size="${size}" fill="${core ? t.accent : t.text}"${core ? ' font-weight="600"' : ''}>${esc(name)}</text>`);
      x += w + gap;
    }
    y = ly + chipH + rowGap;
  });
  const all = Object.entries(cfg.toolbox).map(([k, v]) => `${k}: ${v.map((s) => s.replace(/\*$/, '')).join(', ')}`).join('; ');
  return svg({ w: W, h: Math.ceil(y - rowGap + 2), t, title: `Toolbox — ${all}`, body: parts.join('\n') });
}

/* ── lately: live GitHub activity ──────────────────────────────────────── */

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function streaks(weeks) {
  const days = weeks.flat().filter((l) => l !== null);
  let longest = 0, run = 0;
  for (const l of days) { run = l > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
  let i = days.length - 1, current = 0;
  if (days[i] === 0) i--; // today may simply not have started yet
  for (; i >= 0 && days[i] > 0; i--) current++;
  const byDay = Array(7).fill(0);
  weeks.forEach((w) => w.forEach((l, d) => { byDay[d] += l ?? 0; }));
  return { longest, current, busiest: WEEKDAYS[byDay.indexOf(Math.max(...byDay))] };
}

export function contributions(t, { gh, flagSample }) {
  const W = 410, H = 200, L = 20;
  const weeks = gh.calendar.weeks.slice(-53);
  const pitch = (W - 2 * L) / weeks.length, cell = r2(pitch - 1.6), top = 98;
  const shades = [0, 0.3, 0.5, 0.75, 1];
  const cells = weeks.flatMap((week, w) => week.map((level, d) => (level === null ? '' : level
    ? `<rect x="${r2(L + w * pitch)}" y="${r2(top + d * pitch)}" width="${cell}" height="${cell}" rx="1.4" fill="${t.accent}" fill-opacity="${shades[level]}"/>`
    : `<rect x="${r2(L + w * pitch)}" y="${r2(top + d * pitch)}" width="${cell}" height="${cell}" rx="1.4" fill="${t.soft}"/>`)));
  const { longest, current, busiest } = streaks(weeks);
  const total = fmt(gh.calendar.total);
  const travel = r2((weeks.length - 1) * pitch);
  return svg({
    w: W, h: H, t,
    title: `${total} contributions in the last year. Longest streak ${longest} days, current streak ${current} days, busiest on ${busiest}s.`,
    css: `.scan{animation:scan 7s linear infinite}@keyframes scan{to{transform:translateX(${travel}px)}}`,
    body: [
      frame(t, W, H),
      label(L, 30, 'CONTRIBUTIONS'),
      flagSample ? sampleTag(t, W - L, 30) : label(W - L, 30, 'last 12 months', 'faint', 'end'),
      `<text x="${L}" y="74" class="sans text" font-size="30" font-weight="700">${total}</text>`,
      `<text x="${r2(L + len(total) * 30 * 0.6 + 10)}" y="74" class="sans muted" font-size="13">in the last year</text>`,
      ...cells,
      `<rect class="scan" x="${r2(L - 1)}" y="${top - 3}" width="${r2(pitch + 0.4)}" height="${r2(7 * pitch + 4)}" rx="2" fill="${t.accent}" fill-opacity=".22"/>`,
      `<text x="${L}" y="${H - 18}" class="mono muted" font-size="11">longest streak <tspan class="text">${longest}d</tspan>  ·  current <tspan class="text">${current}d</tspan>  ·  busiest <tspan class="text">${busiest.slice(0, 3)}</tspan></text>`,
    ].join('\n'),
  });
}

export function languages(t, { gh, flagSample }) {
  const W = 410, H = 200, L = 20, barW = W - 2 * L;
  const langs = gh.languages.length ? gh.languages : [{ name: 'Other', share: 1 }];
  let x = L;
  const segments = langs.map((lang, i) => {
    const w = lang.share * barW, last = i === langs.length - 1;
    const rect = `<rect x="${r2(x)}" y="44" width="${r2(Math.max(0, w - (last ? 0 : 2)))}" height="8" fill="${LANG_COLORS[lang.name] ?? t.faint}"/>`;
    x += w;
    return rect;
  });
  const legend = langs.map((lang, i) => {
    const lx = L + (i % 3) * 124, ly = 80 + Math.floor(i / 3) * 21;
    return `<circle cx="${lx + 4}" cy="${ly - 4}" r="4" fill="${LANG_COLORS[lang.name] ?? t.faint}"/>`
      + `<text x="${lx + 14}" y="${ly}" class="sans text" font-size="12.5">${esc(clip(lang.name, 12))}<tspan class="mono muted" font-size="11" dx="6">${Math.round(lang.share * 100)}%</tspan></text>`;
  });
  const colW = barW / 2;
  const pushes = gh.latest.slice(0, 4).map((repo, i) => {
    const cx = L + (i % 2) * colW, cy = 164 + Math.floor(i / 2) * 21;
    return `<text x="${r2(cx)}" y="${cy}" class="sans text" font-size="12.5">${esc(clip(repo.name, 20))}</text>`
      + `<text x="${r2(cx + colW - 14)}" y="${cy}" class="mono faint" font-size="11" text-anchor="end">${ago(repo.pushedAt)}</text>`;
  });
  return svg({
    w: W, h: H, t,
    title: `Most used languages: ${langs.map((l) => `${l.name} ${Math.round(l.share * 100)}%`).join(', ')}. Latest pushes: ${gh.latest.map((r) => r.name).join(', ')}.`,
    body: [
      frame(t, W, H),
      label(L, 30, 'LANGUAGES'),
      flagSample ? sampleTag(t, W - L, 30) : label(W - L, 30, 'by repository', 'faint', 'end'),
      `<clipPath id="bar"><rect x="${L}" y="44" width="${barW}" height="8" rx="4"/></clipPath>`,
      `<g clip-path="url(#bar)">${segments.join('')}</g>`,
      ...legend,
      `<line x1="${L}" y1="120.5" x2="${W - L}" y2="120.5" stroke="${t.soft}"/>`,
      label(L, 142, 'LATEST PUSHES'),
      ...pushes,
    ].join('\n'),
  });
}

/* ── section header ────────────────────────────────────────────────────── */

export function sectionHeader(t, num, title, note) {
  const W = FULL, H = 44, y = 27, text = title.toUpperCase(), noteText = `// ${note}`;
  const textEnd = monoW(num, 13) + 10 + monoW('/', 13) + 10 + monoW(text, 13, 2.5);
  return svg({
    w: W, h: H, t, title: `${num} — ${title}`,
    body: `<text x="0" y="${y}" class="mono" font-size="13" font-weight="600"><tspan class="accent">${esc(num)}</tspan><tspan class="faint" dx="10">/</tspan><tspan class="text" dx="10" letter-spacing="2.5">${esc(text)}</tspan></text>
<line x1="${r2(textEnd + 16)}" y1="${y - 4.5}" x2="${r2(W - monoW(noteText, 12) - 16)}" y2="${y - 4.5}" stroke="${t.line}"/>
<text x="${W}" y="${y}" class="mono faint" font-size="12" text-anchor="end">${esc(noteText)}</text>`,
  });
}

/* ── footer: an editor status bar ──────────────────────────────────────── */

export function footer(t, { cfg }) {
  const W = FULL, H = 34, top = 20, y = 21.5, fs = 12;
  const now = new Date();
  const built = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const parts = [
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="6" fill="${t.panel}" stroke="${t.line}"/>`,
    `<path d="M6.5 0.5H44V${H - 0.5}H6.5A6 6 0 0 1 0.5 ${H - 6.5}V6.5A6 6 0 0 1 6.5 0.5Z" fill="${t.accent}"/>`,
    `<text x="22.25" y="${y}" class="mono" font-size="12" font-weight="700" text-anchor="middle" fill="${t.ink}">&lt;/&gt;</text>`,
  ];
  let x = 58;
  parts.push(`<g stroke="${t.muted}" stroke-width="1.3" fill="none"><circle cx="${x + 3}" cy="10.5" r="2"/><circle cx="${x + 3}" cy="23.5" r="2"/><circle cx="${x + 11}" cy="12.5" r="2"/><path d="M${x + 3} 12.5V21.5M${x + 11} 14.5C${x + 11} 19 ${x + 3} 17 ${x + 3} 21.5"/></g>`);
  parts.push(`<text x="${x + 20}" y="${y}" class="mono text" font-size="${fs}">${esc(cfg.branch)}</text>`);
  x += 20 + monoW(cfg.branch, fs) + 24;
  parts.push(`<path d="M${x} 17.5l3 3 6-6.5" stroke="${t.ok}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  parts.push(`<text x="${x + 15}" y="${y}" class="mono muted" font-size="${fs}">0 problems</text>`);
  let rx = W - 16;
  parts.push(`<text x="${rx}" y="${y}" class="mono text" font-size="${fs}" text-anchor="end">${esc(cfg.status)}</text>`);
  rx -= monoW(cfg.status, fs) + 12;
  parts.push(statusDot(t, rx, 17));
  rx -= 28;
  for (const item of [`built ${built}`, '0 dependencies']) {
    parts.push(`<text x="${r2(rx)}" y="${y}" class="mono muted" font-size="${fs}" text-anchor="end">${item}</text>`);
    rx -= monoW(item, fs) + 26;
  }
  return svg({
    w: W, h: H + top, t,
    title: `Thanks for reading. This page is drawn by code with zero dependencies. Status: ${cfg.status}.`,
    body: `<g transform="translate(0 ${top})">\n${parts.join('\n')}\n</g>`,
  });
}
