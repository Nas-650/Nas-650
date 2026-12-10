// Brand logos come from simple-icons (CC0), vendored into icons/simple-icons.json so the
// build never needs the network. `node build.mjs --icons` adds any that are missing.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { contrast, esc, r2 } from './kit.mjs';

const CDN = 'https://cdn.jsdelivr.net/npm/simple-icons@13';
const ALIASES = { 'react native': 'react', vue: 'vuedotjs', aws: 'amazonwebservices', 'c#': 'csharp', 'c++': 'cplusplus', apollo: 'apollographql', bash: 'gnubash' };

/** simple-icons' own title → slug rule. */
const titleToSlug = (title) => title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\+/g, 'plus').replace(/\./g, 'dot').replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
export const slugFor = (name) => ALIASES[name.toLowerCase()] ?? titleToSlug(name);

export const loadIcons = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});

export async function fetchIcons(names, file, log = console.log) {
  const store = loadIcons(file);
  const missing = [...new Set(names.map(slugFor))].filter((slug) => slug && !store[slug]);
  if (!missing.length) { log('icons: nothing to fetch'); return store; }

  let meta = [];
  for (const path of ['/_data/simple-icons.json', '/data/simple-icons.json']) {
    try {
      const res = await fetch(CDN + path);
      if (res.ok) { const json = await res.json(); meta = Array.isArray(json) ? json : json.icons; break; }
    } catch { /* try the next location */ }
  }
  const hexFor = Object.fromEntries(meta.map((m) => [m.slug ?? titleToSlug(m.title), m.hex]));

  for (const slug of missing) {
    const res = await fetch(`${CDN}/icons/${slug}.svg`);
    if (!res.ok) { log(`icons: no logo for "${slug}" — a monogram will be drawn instead`); continue; }
    const text = await res.text();
    const path = /<path d="([^"]+)"/.exec(text)?.[1];
    if (!path) continue;
    store[slug] = { title: /<title>([^<]*)<\/title>/.exec(text)?.[1] ?? slug, hex: hexFor[slug] ?? '8B949E', path };
    log(`icons: + ${slug}`);
  }
  const sorted = Object.fromEntries(Object.entries(store).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(file, `${JSON.stringify(sorted, null, 1)}\n`);
  return sorted;
}

/** A logo in its brand colour (or the text colour when the brand colour would vanish), else a monogram. */
export function icon(store, name, { x, y, size, t }) {
  const logo = store[slugFor(name)];
  if (logo) {
    const brand = `#${logo.hex}`;
    const fill = contrast(brand, t.panel) < 2 ? t.text : brand;
    return `<svg x="${r2(x)}" y="${r2(y)}" width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${logo.path}" fill="${fill}"/></svg>`;
  }
  const ch = (name.match(/[A-Za-z0-9]/)?.[0] ?? '?').toUpperCase();
  return `<rect x="${r2(x + 0.5)}" y="${r2(y + 0.5)}" width="${size - 1}" height="${size - 1}" rx="${r2(size * 0.28)}" fill="none" stroke="${t.muted}"/>`
    + `<text x="${r2(x + size / 2)}" y="${r2(y + size * 0.72)}" class="mono muted" font-size="${r2(size * 0.6)}" font-weight="700" text-anchor="middle">${esc(ch)}</text>`;
}
