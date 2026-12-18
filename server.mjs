import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';

const port = Number(process.env.PORT || 4173);
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', jpg: 'image/jpeg', woff2: 'font/woff2', svg:'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = path === '/' ? '/index.html' : path;
    if (!/^\/(?:index.html|style.css|icon.svg|(?:assets|src|vendor)\/[a-zA-Z0-9_./-]+)$/.test(file) || file.includes('..')) throw Error();
    const data = await readFile(new URL('.'+file, import.meta.url));
    res.writeHead(200, { 'Content-Type': types[file.split('.').at(-1)] || 'text/plain', 'Cache-Control':'no-cache' });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE' && process.argv.includes('--open')) server.listen(0, '127.0.0.1');
  else throw e;
});
server.on('listening', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('REFLECTOR   ' + url + '    Ctrl+C stops this server.');
  if (process.argv.includes('--open')) {
    const [program, ...args] = process.platform === 'win32' ? ['rundll32.exe', 'url.dll,FileProtocolHandler'] :
      [process.platform === 'darwin' ? 'open' : 'xdg-open'];
    spawn(program, [...args, url], { windowsHide:true, stdio:'ignore' }).on('error', () => console.warn('Open '+url));
  }
});
server.listen(port, '127.0.0.1');
