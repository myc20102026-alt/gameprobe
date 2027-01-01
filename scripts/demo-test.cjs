const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..', 'examples', 'sample-game');
const port = Number(process.env.GAMEPROBE_DEMO_PORT || 4173);

const server = http.createServer((req, res) => {
  const requested = decodeURIComponent((req.url || '/').split('?')[0]);
  const filePath = path.resolve(root, `.${requested === '/' ? '/index.html' : requested}`);
  if (!filePath.startsWith(root + path.sep) && filePath !== path.join(root, 'index.html')) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  fs.readFile(filePath, (error, contents) => {
    if (error) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': filePath.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
    res.end(contents);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Demo game running at http://127.0.0.1:${port}`);
  const cli = spawn(process.execPath, [path.resolve(__dirname, '..', 'dist', 'cli.js'), 'test', '--config', 'examples/gameprobe.config.json', '--out', 'reports'], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit'
  });
  cli.on('exit', (code) => {
    server.close();
    process.exitCode = code ?? 1;
  });
});

server.on('error', (error) => {
  console.error(`Demo server error: ${error.message}`);
  process.exitCode = 1;
});
