import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const filesDir = path.join(root, 'files');
const port = Number(process.env.PORT) || 4173;
// La simulación de la página tarda más de 30s. API Gateway responde 503 al llegar a ese tope,
// así que el motor usable es el local: python -m src.local_server (POST /moto_harry en el puerto 8080).
const motoUrl = process.env.HARRY_MOTO_URL || 'http://127.0.0.1:8080/moto_harry';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function resolve(urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '/index.html') rel = 'index.html';
  else rel = rel.replace(/^[/\\]+/, '');
  if (!rel || rel.includes('\0')) return null;
  const abs = path.resolve(filesDir, rel);
  if (abs !== filesDir && !abs.startsWith(filesDir + path.sep)) return null;
  return abs;
}

function sinMotor(res, message) {
  res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({
    status: 'error',
    message: message || 'No se pudo contactar el motor de optimización.',
  }));
}

function proxyMotor(req, res) {
  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    let target;
    try { target = new URL(motoUrl); }
    catch { sinMotor(res, 'HARRY_MOTO_URL no es una URL válida.'); return; }
    const targetPort = String(target.port || (target.protocol === 'https:' ? 443 : 80));
    if ((target.hostname === '127.0.0.1' || target.hostname === 'localhost') && targetPort === String(port)) {
      sinMotor(res, 'HARRY_MOTO_URL apunta a este mismo servidor.');
      return;
    }
    const lib = target.protocol === 'https:' ? https : http;
    const upstream = lib.request({
      hostname: target.hostname,
      port: targetPort,
      path: target.pathname + target.search,
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': body.length },
    }, (up) => {
      const parts = [];
      up.on('data', (chunk) => parts.push(chunk));
      up.on('end', () => {
        res.writeHead(up.statusCode || 502, { 'content-type': up.headers['content-type'] || 'application/json; charset=utf-8' });
        res.end(Buffer.concat(parts));
      });
    });
    upstream.on('error', () => sinMotor(res));
    upstream.end(body);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (req.method === 'POST' && url.pathname === '/moto_harry') {
    proxyMotor(req, res);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  const file = resolve(url.pathname);
  if (!file) {
    res.writeHead(403).end();
    return;
  }
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404).end('No encontrado');
      return;
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  });
});

server.listen(port, () => {
  console.log(`Harry as a Service en http://localhost:${port}`);
});
