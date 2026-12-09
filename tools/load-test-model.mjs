// Use the actual exported mesh, bind matrices, and weights for CPU checks.
// Images are omitted only in Node; browser verification loads original textures.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export async function loadTestModel(name = 'mpfb-human') {
  const original = readFileSync(new URL(`../public/models/${name}.glb`, import.meta.url));
  const length = original.readUInt32LE(12);
  const json = JSON.parse(original.subarray(20, 20 + length).toString());
  for (const material of json.materials) {
    if (/\.(body|male_casualsuit06)$/.test(material.name)) {
      assert.equal(material.alphaMode, 'OPAQUE', 'skin and clothing must write depth');
    }
  }
  json.materials = json.materials.map((material) => ({
    name: material.name,
    pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] },
  }));
  delete json.textures;
  delete json.images;
  const data = Buffer.from(JSON.stringify(json));
  const padding = (4 - (data.length % 4)) % 4;
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + data.length + padding + original.length - (20 + length), 8);
  header.writeUInt32LE(data.length + padding, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  const binary = Buffer.concat([
    header,
    data,
    Buffer.alloc(padding, 32),
    original.subarray(20 + length),
  ]);
  const gltf = await new Promise((resolve, reject) =>
    new GLTFLoader().parse(
      binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength),
      '',
      resolve,
      reject,
    ),
  );
  const metadata = JSON.parse(
    readFileSync(new URL(`../public/models/${name}.json`, import.meta.url)),
  );
  return [gltf, metadata];
}
