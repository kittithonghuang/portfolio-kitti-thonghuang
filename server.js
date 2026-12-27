const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3005);
const HOST = '127.0.0.1';
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const clients = new Set();
let reloadTimer = null;

function broadcastReload() {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    for (const res of clients) {
      try { res.write('data: reload\n\n'); } catch (_) {}
    }
  }, 120);
}

try {
  fs.watch(ROOT, { recursive: true }, (_event, filename) => {
    if (!filename || filename.startsWith('design-system')) return;
    broadcastReload();
  });
} catch (_) {
  // Fallback watcher on index.html if recursive watch is unavailable
  fs.watch(path.join(ROOT, 'index.html'), broadcastReload);
}

const LIVE_RELOAD_SNIPPET = `
<script>
(function(){
  if (location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') return;
  try {
    const es = new EventSource('/__livereload');
    es.onmessage = (e) => { if (e.data === 'reload') location.reload(); };
  } catch (e) {}
})();
</script>`;

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath === '/__livereload') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });
    res.write(': connected\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  let full = path.resolve(ROOT, rel);
  if (full.startsWith(path.resolve(ROOT)) && fs.existsSync(full) && fs.statSync(full).isDirectory()) {
    full = path.join(full, 'index.html');
  }
  if (!full.startsWith(path.resolve(ROOT)) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(full).toLowerCase();
  if (ext === '.html') {
    const html = fs.readFileSync(full, 'utf8').replace('</body>', `${LIVE_RELOAD_SNIPPET}\n</body>`);
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' });
    res.end(html);
    return;
  }

  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(full).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`KITTI_PORTFOLIO_LIVE_SERVER http://${HOST}:${PORT}/ (Live Reload ON)`);
});
