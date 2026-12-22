// GitHub Pages と同じサブパスでリポジトリ直下を配信する。
// 使い方: node benchmark/verify/serve.mjs [ポート]（既定 8000、止めるときは Ctrl+C）
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SUB = '/web-design-benchmark-202612/';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.md': 'text/plain; charset=utf-8',
};

// サブパスの外や存在しないファイルへの要求は 404 になる
export async function serve(port = 0) {
  const server = http.createServer((req, res) => {
    const end = (code, headers = {}) => { res.writeHead(code, headers); res.end(); };
    let url;
    try { url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { return end(400); }
    if (!url.startsWith(SUB)) return end(404);
    let file = path.join(ROOT, url.slice(SUB.length));
    if ((file !== ROOT && !file.startsWith(ROOT + path.sep)) || path.relative(ROOT, file).startsWith('.git')) return end(404);
    if (fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()) {
      if (!url.endsWith('/')) return end(301, { location: encodeURI(url) + '/' });
      file = path.join(file, 'index.html');
    }
    if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return end(404);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}${SUB}` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const { url } = await serve(Number(process.argv[2] ?? 8000));
  console.log(url);
}
