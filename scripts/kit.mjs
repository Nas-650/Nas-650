// Shared design tokens and SVG helpers. Every graphic in assets/ is drawn with these.

export const THEMES = {
  dark: {
    text: '#E6EDF3', muted: '#9198A1', faint: '#6E7681', line: '#3D444D', soft: '#262C36',
    panel: '#151B23', accent: '#2DD4BF', ok: '#3FB950', ink: '#0D1117',
  },
  light: {
    text: '#1F2328', muted: '#59636E', faint: '#818B98', line: '#D1D9E0', soft: '#E6EAEF',
    panel: '#F6F8FA', accent: '#0F766E', ok: '#1A7F37', ink: '#FFFFFF',
  },
};
export const SANS = `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif`;
export const MONO = `'SF Mono', SFMono-Regular, ui-monospace, 'Cascadia Mono', Menlo, Consolas, 'Liberation Mono', monospace`;

// GitHub's linguist colours for the languages most likely to appear.
export const LANG_COLORS = {
  TypeScript: '#3178C6', JavaScript: '#F1E05A', Python: '#3572A5', PHP: '#4F5D95', Dart: '#00B4AB',
  Swift: '#F05138', Kotlin: '#A97BFF', Java: '#B07219', Go: '#00ADD8', Rust: '#DEA584', Ruby: '#701516',
  'C#': '#178600', 'C++': '#F34B7D', C: '#555555', HTML: '#E34C26', CSS: '#563D7C', SCSS: '#C6538C',
  Vue: '#41B883', Svelte: '#FF3E00', Shell: '#89E051', Liquid: '#67B8DE', Solidity: '#AA6746',
  'Jupyter Notebook': '#DA5B0B', Astro: '#FF5A03', Other: '#8B949E',
};

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const r2 = (n) => Math.round(n * 100) / 100;
export const len = (s) => [...String(s)].length;
export const pad2 = (n) => String(n).padStart(2, '0');
export const fmt = (n) => Number(n).toLocaleString('en-US');

// Width estimates: the viewer's system fonts render the text, so layouts keep slack.
export const monoW = (s, size, ls = 0) => len(s) * (size * 0.6 + ls);
export const sansW = (s, size, bold = false) => len(s) * size * (bold ? 0.58 : 0.52);

export const polar = (cx, cy, r, deg) => {
  const a = (deg * Math.PI) / 180;
  return [r2(cx + r * Math.cos(a)), r2(cy + r * Math.sin(a))];
};
/** "Jane Doe" → "JD"; a single handle like "Nas-650" → its leading letters, "NAS". */
export const initials = (name) => {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length > 1) return words.map((w) => [...w][0]).slice(0, 2).join('').toUpperCase();
  return (/^[A-Za-z]{1,3}/.exec(name)?.[0] ?? [...name][0] ?? '').toUpperCase();
};

export function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (line && len(`${line} ${word}`) > max) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}
export const clip = (text, max) => (len(text) > max ? `${[...text].slice(0, max - 1).join('').trimEnd()}…` : text);
/** Wrap to at most `maxLines`, ending with an ellipsis when the text does not fit. */
export function wrapLines(text, max, maxLines) {
  const lines = wrap(text, max);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = clip(`${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`, max);
  return kept;
}

export function ago(iso, now = Date.now()) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  for (const [unit, sec] of [['y', 31536000], ['mo', 2592000], ['w', 604800], ['d', 86400], ['h', 3600], ['m', 60]]) {
    if (s >= sec) return `${Math.floor(s / sec)}${unit} ago`;
  }
  return 'just now';
}

const luminance = (hex) => {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

export function svg({ w, h, t, title, css = '', body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>
.sans{font-family:${SANS}}.mono{font-family:${MONO}}
.text{fill:${t.text}}.muted{fill:${t.muted}}.faint{fill:${t.faint}}.accent{fill:${t.accent}}
.pulse{transform-box:fill-box;transform-origin:center;animation:pulse 2.4s ease-out infinite}
@keyframes pulse{0%{opacity:.6;transform:scale(1)}70%,100%{opacity:0;transform:scale(2.8)}}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
${body}
</svg>
`;
}

export const statusDot = (t, x, y) =>
  `<circle class="pulse" cx="${r2(x)}" cy="${r2(y)}" r="3.5" fill="${t.ok}"/><circle cx="${r2(x)}" cy="${r2(y)}" r="3.5" fill="${t.ok}"/>`;
