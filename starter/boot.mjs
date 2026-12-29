// 把 brief、assets 和 starter 放在同一目录，在该目录下执行 node starter/boot.mjs。
// 仅补齐缺少的工程文件，不下载依赖，不执行安装脚本。
import { writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const name = 'kiln-starter';
const version = '1.0.0';
const engines = { node: '>=24.0.0 <25.0.0' };
const dependencies = { three: '0.180.0' };
const manifest = {
  name, version, private: true, type: 'module', engines,
  scripts: { start: 'node serve.mjs' },
  dependencies
};
const lockfile = {
  name, version, lockfileVersion: 3, requires: true,
  packages: {
    '': { name, version, dependencies, engines },
    'node_modules/three': {
      version: dependencies.three,
      resolved: 'https://registry.npmjs.org/three/-/three-0.180.0.tgz',
      integrity: 'sha512-o+qycAMZrh+TsE01GqWUxUIKR1AL0S8pq7zDkYOQw8GqfX8b8VoCKYUoHbhiX5j+7hr8XsuHDVU6+gkQJQKg9w==',
      license: 'MIT'
    }
  }
};

const serverSource = String.raw`import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = await realpath(new URL('.', import.meta.url));
const types = new Map(Object.entries({
  '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript',
  '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2'
}));
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw Error();
    let path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (path === '/' || path === '/starter') {
      res.writeHead(302, { Location: '/starter/' });
      return res.end();
    }
    if (path.endsWith('/')) path += 'index.html';
    if (path.includes('..') || /[\\:\0]/.test(path)) throw Error();
    const prefix = ['/starter/', '/assets/', '/node_modules/three/build/'].find(p => path.startsWith(p));
    if (!prefix) throw Error();
    const target = await realpath(resolve(root, '.' + path));
    const type = types.get(extname(target));
    if (!type || !target.startsWith(resolve(root, '.' + prefix) + sep)) throw Error();
    const body = await readFile(target);
    res.writeHead(200, {
      'Content-Type': type + (/^(text\/|application\/json|image\/svg)/.test(type) ? '; charset=utf-8' : ''),
      'Content-Length': body.length, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store'
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});
server.listen(Number(process.env.PORT || 8077), '127.0.0.1', () => {
  console.log('窑变手记 · 起始工程  http://127.0.0.1:' + server.address().port + '/starter/');
});
`;

for (const [file, data] of Object.entries({
  'package.json': manifest,
  'package-lock.json': lockfile,
  'serve.mjs': serverSource
})) {
  const body = typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n';
  try {
    await writeFile(new URL(file, root), body, { flag: 'wx' });
    console.log('已创建', file);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log('保留已有文件', file);
  }
}
console.log('在同一目录依次执行 npm ci --ignore-scripts 和 npm start，再打开终端显示的网址。');
