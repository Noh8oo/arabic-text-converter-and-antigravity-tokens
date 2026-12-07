const http = require('http');
const fs = require('fs');
const path = require('path');

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function resolveRequest(urlPath) {
  const rawUrl = urlPath || '/';
  const queryIdx = rawUrl.indexOf('?');
  const rawPath = queryIdx === -1 ? rawUrl : rawUrl.slice(0, queryIdx);
  const querySuffix = queryIdx === -1 ? '' : rawUrl.slice(queryIdx);

  let cleanUrl;
  try {
    cleanUrl = decodeURIComponent(rawPath);
  } catch (_err) {
    return { status: 400 };
  }

  if (cleanUrl.includes('\0')) {
    return { status: 400 };
  }

  const relative = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
  let target = path.resolve(ROOT_DIR, relative);

  if (target !== ROOT_DIR && !target.startsWith(ROOT_DIR + path.sep)) {
    return { status: 404 };
  }

  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    if (!cleanUrl.endsWith('/')) {
      const safeRedirectPath = '/' + cleanUrl.replace(/^\/+/, '') + '/' + querySuffix;
      return { status: 302, location: safeRedirectPath };
    }
    target = path.join(target, 'index.html');
  }

  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    return { status: 404 };
  }

  return { status: 200, filePath: target };
}

const server = http.createServer((req, res) => {
  const resolved = resolveRequest(req.url);

  if (resolved.status === 400) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 - رابط غير صالح');
    return;
  }

  if (resolved.status === 302) {
    res.writeHead(302, { Location: resolved.location });
    res.end();
    return;
  }

  if (resolved.status !== 200 || !resolved.filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 - الملف غير موجود');
    return;
  }

  const filePath = resolved.filePath;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('500 - خطأ في قراءة الملف');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Arabic Text Tool & Antigravity Token Estimator running at http://${HOST}:${PORT}/`);
  console.log(`Antigravity Token Calculator: http://${HOST}:${PORT}/antigravity-tokens/`);
});
