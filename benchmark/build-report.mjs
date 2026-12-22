// REPORT.md から、スマホのブラウザで読める report.html を作る（GitHub Pages では .md が整形されないため）。
// 使い方: node benchmark/build-report.mjs [--check]（--check は、作り直しが必要なら終了コード 1）
// REPORT.md で使う書き方（見出し、表、箇条書き、引用、画像、リンク、強調、コード）だけに対応する。
import fs from 'node:fs';

const dir = new URL('.', import.meta.url), out = new URL('report.html', dir);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// GitHub では読めても Pages では整形されない .md は、そのまま生のテキストで開く。結果の一覧（ディレクトリ）は Pages で開けないためリンクにしない
const inline = (s) => esc(s)
  .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<a href="$2"><img src="$2" alt="$1" loading="lazy"></a>')
  .replace(/\[([^\]]+)\]\(([^)]+\/)\)/g, '<code>benchmark/$2</code>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
  .replace(/&lt;(https:[^&]+)&gt;/g, '<a href="$1">$1</a>')
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const cells = (l) => l.trim().slice(1, -1).split('|').map((c) => inline(c.trim()));

const lines = fs.readFileSync(new URL('REPORT.md', dir), 'utf8').split('\n'), html = [];
for (let i = 0; i < lines.length; i++) {
  const l = lines[i], h = l.match(/^(#+) (.*)/);
  if (!l.trim()) continue;
  if (h) html.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
  else if (l.startsWith('|')) {
    const head = cells(l), rows = [];
    for (i += 2; lines[i]?.startsWith('|'); i++) rows.push(cells(lines[i]));
    i--;
    const shots = rows.some((r) => r.some((c) => c.includes('<img')));
    html.push(`<div class="table"><table${shots ? ' class="shots"' : ''}><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, k) => (k ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('\n')}</tbody></table></div>`);
  } else if (l.startsWith('> ')) {
    const q = [];
    for (; lines[i]?.startsWith('> '); i++) q.push(`<p>${inline(lines[i].slice(2))}</p>`);
    i--; html.push(`<blockquote>${q.join('')}</blockquote>`);
  } else if (/^ *- /.test(l)) {
    let depth = -1, s = '';
    for (; /^ *- /.test(lines[i] ?? ''); i++) {
      const d = lines[i].search(/-/) / 2;
      if (d > depth) s += '<ul>'; else s += '</li>' + '</ul></li>'.repeat(depth - d);
      depth = d; s += `<li>${inline(lines[i].trim().slice(2))}`;
    }
    i--; html.push(s + '</li></ul>' + '</li></ul>'.repeat(depth));
  } else html.push(`<p>${inline(l)}</p>`);
}

const page = `<!DOCTYPE html>
<html lang="ja">
<!-- REPORT.md から build-report.mjs で生成。直接編集しない -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>検証レポート | Web デザイン 5モデル比較</title>
<link rel="icon" href="data:,">
<style>
  * { box-sizing: border-box; }
  body { max-width: 960px; margin: 0 auto; padding: 24px 16px; font-family: sans-serif; line-height: 1.8; color: #222; background: #fff; overflow-wrap: anywhere; }
  h1 { font-size: 1.5rem; } h2 { margin-top: 48px; font-size: 1.3rem; border-bottom: 1px solid #ccc; } h3 { margin-top: 32px; font-size: 1.1rem; }
  ul { padding-left: 1.4em; }
  blockquote { margin: 16px 0; padding: 4px 16px; border-left: 4px solid #999; background: #f5f5f5; }
  .table { overflow-x: auto; }
  table { border-collapse: collapse; min-width: 760px; font-size: .9rem; line-height: 1.6; }
  .shots { min-width: 640px; }
  .shots td, .shots thead th { min-width: 6.5em; }
  th, td { padding: 8px; border: 1px solid #ccc; text-align: left; vertical-align: top; }
  tbody th { min-width: 7em; }
  img { display: block; width: 100%; min-width: 150px; height: auto; }
  a { color: #0645ad; }
  code { font-size: .9em; }
</style>
</head>
<body>
<p><a href="../index.html">比較トップへ戻る</a></p>
${html.join('\n')}
</body>
</html>
`;
if (process.argv.includes('--check')) {
  const same = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === page;
  console.log(same ? 'report.html は最新' : 'report.html が古い。node benchmark/build-report.mjs で作り直す');
  process.exitCode = same ? 0 : 1;
} else fs.writeFileSync(out, page);
