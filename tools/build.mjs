import { mkdir, readdir, copyFile, lstat, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.resolve(root, 'dist');
if (path.dirname(output) !== path.resolve(root)) throw new Error('Invalid output directory');
try {
  if ((await lstat(output)).isSymbolicLink()) throw new Error('Output must not be a symlink');
  await rm(output, { recursive: true });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
await mkdir(output);

async function copyPublic(source, destination, extensions) {
  for (const entry of await readdir(source, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    if (entry.isSymbolicLink()) throw new Error('Public files must not be symlinks');
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      await mkdir(to, { recursive: true });
      await copyPublic(from, to, extensions);
    } else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
      if (path.resolve(source) === path.join(root, 'assets', 'top') && path.extname(entry.name).toLowerCase() === '.png') continue;
      await copyFile(from, to);
    }
  }
}

for (const filename of ['index.html', 'floor-plan.html', 'gallery.html', 'admin.html', 'privacy.html']) {
  if ((await lstat(path.join(root, filename))).isSymbolicLink()) throw new Error('Entry points must not be symlinks');
  await copyFile(path.join(root, filename), path.join(output, filename));
}
for (const [folder, extensions] of [
  ['src', new Set(['.js', '.css'])],
  ['assets', new Set(['.svg', '.png', '.jpg', '.jpeg', '.webp', '.mp4', '.woff2', '.txt'])]
]) {
  const source = path.join(root, folder);
  if ((await lstat(source)).isSymbolicLink()) throw new Error('Public directories must not be symlinks');
  await mkdir(path.join(output, folder));
  await copyPublic(source, path.join(output, folder), extensions);
}
console.log('Built public site in dist/');
