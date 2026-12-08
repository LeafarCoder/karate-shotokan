import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const roots = ['public/js', 'tools'];
for (const root of roots) {
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/\.(m?js)$/.test(file)) continue;
    const path = `${root}/${file}`;
    const result = spawnSync(process.execPath, ['--check', path], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}
console.log('JavaScript syntax checks passed');
