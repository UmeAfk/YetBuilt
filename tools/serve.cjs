'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const publicRoot = path.join(root, 'dist');
for (const filename of ['.env.local', '.env']) {
  if (fs.existsSync(path.join(root, filename))) process.loadEnvFile(path.join(root, filename));
}
process.env.MAYFAIR_LOCAL_DB ||= path.join(root, '.local-data', 'mayfair.sqlite');
const api = require('../api/curation.js');
const admin = require('../api/admin.js');
const headers = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).headers[0].headers;
const types = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml',
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp4':'video/mp4','.woff2':'font/woff2','.txt':'text/plain' };
const server = http.createServer(async (req, res) => {
  for (const {key,value} of headers) if (key !== 'Strict-Transport-Security') res.setHeader(key,value);
  res.setHeader('Cache-Control', 'no-store');
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/api/curation') return await api(req,res);
    if (pathname === '/api/admin') return await admin(req,res);
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405,{Allow:'GET, HEAD'}); return res.end(); }
    let relative = pathname.slice(1) || 'index.html';
    if (relative === 'floor-plan' || relative === 'gallery' || relative === 'admin' || relative === 'privacy') relative += '.html';
    if (relative.split('/').some(part=>part.startsWith('.') || part==='') || relative.includes('\\') || relative.includes('\0')
      || (!['index.html','floor-plan.html','gallery.html','admin.html','privacy.html'].includes(relative) && !/^(assets|src)\//.test(relative))) {
      res.writeHead(404); return res.end('Not found');
    }
    // Read editable pages/scripts/styles directly so refresh sees local edits.
    // Media still comes from the allowlisted public build, never private files.
    const servingRoot = relative.startsWith('assets/') ? publicRoot : root;
    if (!types[path.extname(relative)]) { res.writeHead(404); return res.end(); }
    const target = path.resolve(servingRoot,relative);
    if (!target.startsWith(servingRoot+path.sep)) { res.writeHead(404); return res.end(); }
    const canonical = await fs.promises.realpath(target);
    const stat = await fs.promises.stat(canonical);
    if (!canonical.startsWith(servingRoot+path.sep) || !stat.isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Content-Length':stat.size});
    if (req.method==='HEAD') return res.end();
    fs.createReadStream(canonical).on('error',()=>res.destroy()).pipe(res);
  } catch { if (!res.headersSent) res.writeHead(404); res.end('Not found'); }
});
server.listen(Number(process.env.PORT)||4173,'127.0.0.1',()=>console.log(`Mayfair: http://127.0.0.1:${server.address().port}`));
