import { writeFile } from 'node:fs/promises';
import { format } from 'prettier';
import { buildManifest } from './precache.mjs';

const root = new URL('../public/', import.meta.url);
const data = await buildManifest();
await writeFile(
  new URL('precache-manifest.js', root),
  await format(`self.__PRECACHE = ${JSON.stringify(data)};`, {
    parser: 'babel',
    singleQuote: true,
  }),
);
console.log(`Prepared ${data.files.length} offline shell files (${data.revision})`);
