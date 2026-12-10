// preview.html: the README rendered with GitHub's own markdown styles, at GitHub's column width.
const css = (theme) => `https://cdn.jsdelivr.net/npm/github-markdown-css@5.5.1/github-markdown-${theme}.css`;

export function previewPage(md) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile README preview</title>
<link id="md-css" rel="stylesheet" href="${css('dark')}">
<style>
  :root { color-scheme: dark; --page: #0d1117; --border: #3d444d; --chrome: #151b23; --fg: #e6edf3; }
  :root[data-theme="light"] { color-scheme: light; --page: #ffffff; --border: #d1d9e0; --chrome: #f6f8fa; --fg: #1f2328; }
  body { margin: 0; background: var(--page); color: var(--fg); font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; }
  .bar { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: center; padding: 10px 16px; background: var(--chrome); border-bottom: 1px solid var(--border); }
  .bar button { font: inherit; color: inherit; background: transparent; border: 1px solid var(--border); border-radius: 6px; padding: 4px 14px; cursor: pointer; }
  .bar button[aria-pressed="true"] { background: var(--border); }
  /* GitHub's profile README column: ~846px of content inside a bordered box */
  .wrap { max-width: 928px; margin: 24px auto; padding: 0 16px; }
  .markdown-body { box-sizing: border-box; padding: 24px; border: 1px solid var(--border); border-radius: 6px; }
</style>
</head>
<body>
<div class="bar"><span>Local preview — styled like GitHub</span><button data-theme="dark">Dark</button><button data-theme="light">Light</button></div>
<div class="wrap"><article id="readme" class="markdown-body"></article></div>
<script src="https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js"></script>
<script>
  const MD = ${JSON.stringify(md).replace(/</g, '\\u003c')};
  const root = document.getElementById('readme');
  root.innerHTML = marked.parse(MD);
  root.querySelectorAll('picture').forEach((p) => {
    const img = p.querySelector('img');
    p.querySelectorAll('source').forEach((s) => { img.dataset[s.media.includes('dark') ? 'dark' : 'light'] = s.srcset; s.remove(); });
  });
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.getElementById('md-css').href = '${css('THEME')}'.replace('THEME', theme);
    root.querySelectorAll('img[data-dark]').forEach((img) => { img.src = img.dataset[theme]; });
    document.querySelectorAll('.bar button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === theme)));
  }
  document.querySelectorAll('.bar button').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.theme)));
  const asked = new URLSearchParams(location.search).get('theme');
  setTheme(asked || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
</script>
</body>
</html>
`;
}
