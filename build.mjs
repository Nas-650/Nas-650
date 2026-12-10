#!/usr/bin/env node
/**
 * Profile README compiler — zero dependencies, Node 18+.
 *
 *   node build.mjs           README.md, assets/*.svg and preview.html
 *   node build.mjs --icons   also download logos for tools that have none yet (simple-icons, CC0)
 *
 * Words live in profile.config.json and README.template.md; the drawing code lives in scripts/.
 * In GitHub Actions the workflow passes GITHUB_TOKEN, so stats and activity are always live.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as draw from './scripts/draw.mjs';
import { loadGitHub } from './scripts/github.mjs';
import { fetchIcons, loadIcons } from './scripts/icons.mjs';
import { esc, THEMES } from './scripts/kit.mjs';
import { previewPage } from './scripts/preview.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(ROOT, 'assets');
const ICONS = join(ROOT, 'icons', 'simple-icons.json');
// strip a byte-order mark: Windows editors (Notepad, PowerShell) like to add one
const cfg = JSON.parse(readFileSync(join(ROOT, 'profile.config.json'), 'utf8').replace(/^﻿/, ''));
// the template's leading help comment mentions every token, so it is dropped before tokens are read
const template = readFileSync(join(ROOT, 'README.template.md'), 'utf8').replace(/^﻿/, '').replace(/^<!--\s*TEMPLATE[\s\S]*?-->\s*/, '');
const warnings = new Set(); // graphics are drawn once per theme, so dedupe
const warn = (msg) => warnings.add(msg);

const u = cfg.username;
const placeholder = !u || /your-github-username/i.test(u);
const profile = `https://github.com/${u}`;

/* ── inputs: logos and GitHub data ─────────────────────────────────────── */

const toolNames = [
  ...Object.values(cfg.toolbox).flat().map((n) => n.replace(/\*$/, '')),
  ...cfg.stages.flatMap((s) => s.nodes.flatMap((n) => n.tools ?? [])),
  ...cfg.links.map((l) => l.icon).filter((i) => i && !/globe|mail|linkedin/i.test(i)),
  ...(cfg.projects ?? []).flatMap((p) => p.stack ?? []),
];
mkdirSync(dirname(ICONS), { recursive: true });
const store = process.argv.includes('--icons') ? await fetchIcons(toolNames, ICONS) : loadIcons(ICONS);

const gh = await loadGitHub({ username: u, placeholder, token: process.env.GITHUB_TOKEN, cachePath: join(ROOT, 'data', 'github.json'), warn });
const flagSample = gh.sample && !placeholder;
const ctx = { cfg, gh, store, warn, flagSample };

// "projects" in the config wins (all of them, two per row); otherwise pinned repos; otherwise the most-starred ones.
const projects = cfg.projects?.length
  ? cfg.projects.map((p) => ({ ...p, title: p.name, homepage: p.demo ?? p.homepage ?? '' }))
  : (gh.pinned.length ? gh.pinned : gh.top).slice(0, 4);
if (projects.length % 2) warn(`${projects.length} projects: the cards sit two per row, so an even number lines up best`);
if (cfg.projects?.length) {
  const shown = new Set(cfg.projects.flatMap((p) => p.stacks ?? []));
  const missing = cfg.stages.flatMap((s) => s.nodes).map((n) => n.code).filter((c) => !shown.has(c));
  if (missing.length) warn(`no project shows these stacks yet: ${missing.join(', ')}`);
}
const projectTitle = (p) => p.title ?? draw.prettyName(p.name);

/* ── draw every graphic, dark and light ────────────────────────────────── */

const SECTION = /\{\{\s*section\s+(\d+)\s+([^|}]+?)\s*\|\s*([^}]+?)\s*\}\}/g;
const graphics = new Map();
const add = (name, w, fn) => graphics.set(name, { w, fn });

const links = cfg.links.filter((l) => l.url);
const domains = draw.domainsInOrder(cfg).map((d) => ({ ...d, file: `domain-${d.idx.replace('.', '-')}` }));

add('hero-identity', 520, (t) => draw.heroIdentity(t, ctx));
add('hero-radar', 296, (t) => draw.heroRadar(t, ctx));
links.forEach((l, i) => add(`link-${i + 1}`, draw.buttonWidth(l), (t) => draw.linkButton(t, l, store)));
add('pipeline', 824, (t) => draw.pipeline(t, ctx));
domains.forEach((d) => add(d.file, draw.CARD_W, (t) => draw.domainCard(t, d, store, warn)));
projects.forEach((p, i) => add(`project-${i + 1}`, 410, (t) => draw.projectCard(t, p, ctx)));
add('toolbox', 824, (t) => draw.toolbox(t, ctx));
add('lately-contributions', 410, (t) => draw.contributions(t, ctx));
add('lately-languages', 410, (t) => draw.languages(t, ctx));
for (const [, num, title, note] of template.matchAll(SECTION)) add(`section-${num}`, 824, (t) => draw.sectionHeader(t, num, title, note));
// optional pieces are only drawn when the template asks for them
if (/\{\{\s*footer\s*\}\}/.test(template)) add('footer', 824, (t) => draw.footer(t, ctx));

mkdirSync(ASSETS, { recursive: true });
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const alts = {}, written = new Set();
for (const [name, { fn }] of graphics) {
  for (const mode of ['dark', 'light']) {
    const content = fn(THEMES[mode]);
    writeFileSync(join(ASSETS, `${name}-${mode}.svg`), content);
    written.add(`${name}-${mode}.svg`);
    if (mode === 'light') alts[name] = unesc(/<title>([^<]*)<\/title>/.exec(content)[1]);
  }
}
// remove graphics this script drew on an earlier run but no longer needs (only its own naming pattern)
for (const file of readdirSync(ASSETS)) {
  if (/-(dark|light)\.svg$/.test(file) && !written.has(file)) rmSync(join(ASSETS, file));
}

/* ── assemble the README ───────────────────────────────────────────────── */

const pic = (name, href) => {
  const p = `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="assets/${name}-light.svg"><img src="assets/${name}-light.svg" alt="${esc(alts[name])}" width="${graphics.get(name).w}"></picture>`;
  return href && href !== '#' ? `<a href="${esc(href)}">${p}</a>` : p;
};
const row = (...items) => `<p align="center">\n${items.join('\n')}\n</p>`;
const demos = projects.filter((p) => p.homepage);

// each token is built only if the template uses it
const tokens = {
  hero: () => row(pic('hero-identity', `${profile}?tab=repositories`), pic('hero-radar')),
  links: () => row(...links.map((l, i) => pic(`link-${i + 1}`, l.url))),
  'what-i-build': () => row(pic('pipeline'), ...domains.map((d) => pic(d.file, d.node.link))),
  projects: () => row(...projects.map((p, i) => pic(`project-${i + 1}`, p.url)))
    + (demos.length ? `\n\n<p align="center">Live demos: ${demos.map((p) => `<a href="${esc(p.homepage)}">${esc(projectTitle(p))}</a>`).join(' · ')}</p>` : ''),
  toolbox: () => row(pic('toolbox')),
  lately: () => row(pic('lately-contributions', profile), pic('lately-languages', `${profile}?tab=repositories`)),
  footer: () => row(pic('footer', `${profile}/${u}/tree/${cfg.branch}/scripts`)),
};
const vars = { name: cfg.name, username: u, branch: cfg.branch };

const body = template
  .replace(SECTION, (_, num) => row(pic(`section-${num}`)))
  .replace(/\{\{\s*([\w-]+)\s*\}\}/g, (m, key) => {
    if (key in tokens) return tokens[key]();
    if (key in vars) return esc(vars[key]);
    warn(`unknown token ${m}`);
    return m;
  });

const banner = `<!--
  GENERATED FILE — do not edit by hand.
  Words: profile.config.json and README.template.md. Drawing code: scripts/. Rebuild with: node build.mjs
-->

`;
writeFileSync(join(ROOT, 'README.md'), banner + body);
writeFileSync(join(ROOT, 'preview.html'), previewPage(body));

/* ── report ────────────────────────────────────────────────────────────── */

if (placeholder) warn('set "username" in profile.config.json — until then the GitHub numbers and projects are sample data');
if (cfg.name === 'Your Name') warn('set "name" in profile.config.json');
for (const l of cfg.links) if (/example\.com|your-handle/.test(l.url)) warn(`link "${l.label}" still has a placeholder URL`);
const missingLogos = [...new Set(toolNames)].filter((n) => !store[draw.slug(n)]);
if (missingLogos.length) warn(`no logo for: ${missingLogos.join(', ')} — drawn as a monogram (after adding new tools, "node build.mjs --icons" fetches any that exist)`);

const when = gh.fetchedAt.slice(0, 16).replace('T', ' ');
const source = placeholder ? 'sample (no username yet)' : gh.sample ? 'SAMPLE (GitHub unreachable)'
  : gh.fromCache ? `cached @${gh.login} from ${when} UTC (GitHub unreachable right now)` : `live @${gh.login}, fetched ${when} UTC`;
console.log(`✓ README.md\n✓ assets/ (${written.size} SVGs)\n✓ preview.html  ← open in a browser to check before pushing\n  GitHub data: ${source}`);
if (warnings.size) console.log(`\n${warnings.size} note(s):\n${[...warnings].map((w) => `  • ${w}`).join('\n')}`);
