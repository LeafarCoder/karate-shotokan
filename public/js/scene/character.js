import { createCharacter as createLegacyCharacter } from './character-legacy.js';
import { createMpfbCharacter } from './character-mpfb.js';
import { constrainJoints } from '../core/joint-limits.js';

const assets = { sensei: 'sensei', mpfb: 'mpfb-human', kento: 'kento', karate: 'karate-prototype' };
export function createCharacter(dependencies) {
  const { THREE, onStatus = () => {} } = dependencies;
  const legacy = createLegacyCharacter(dependencies);
  const models = new Map(),
    pending = new Map();
  let desired = 'legacy';
  function sync() {
    legacy.group.visible = desired === 'legacy' || !models.has(desired);
    for (const [id, model] of models) model.group.visible = desired === id;
  }
  function load(id = 'mpfb') {
    if (!assets[id]) return Promise.reject(new Error('Unknown character: ' + id));
    if (models.has(id)) return Promise.resolve(models.get(id));
    if (pending.has(id)) return pending.get(id);
    if (desired === id) onStatus('loading', id);
    const getAsset =
      dependencies.loadAsset ||
      (() =>
        Promise.all([
          new Promise((resolve, reject) =>
            new THREE.GLTFLoader().load(`./models/${assets[id]}.glb`, resolve, undefined, reject),
          ),
          fetch(`./models/${assets[id]}.json`).then((response) => {
            if (!response.ok) throw new Error('Missing character metadata: ' + id);
            return response.json();
          }),
        ]));
    const request = Promise.resolve()
      .then(() => getAsset(id))
      .then(([gltf, metadata]) => {
        const model = createMpfbCharacter({ ...dependencies, root: gltf.scene, metadata });
        models.set(id, model);
        sync();
        if (desired === id) onStatus('ready', id);
        return model;
      })
      .catch((error) => {
        if (dependencies.onError) dependencies.onError(error);
        else console.error('Character model loading failed', id, error);
        sync();
        if (desired === id) onStatus('error', id);
      })
      .finally(() => pending.delete(id));
    pending.set(id, request);
    return request;
  }
  function setModel(value) {
    desired = value === 'legacy' ? 'legacy' : Object.hasOwn(assets, value) ? value : 'mpfb';
    sync();
    if (desired === 'legacy') onStatus('legacy', desired);
    else if (models.has(desired)) onStatus('ready', desired);
    else void load(desired);
    return desired;
  }
  return {
    draw: (pose, dt) => (models.get(desired) || legacy).draw(constrainJoints(pose), dt),
    setModel,
    load,
    ball: legacy.ball,
    seg: legacy.seg,
    geometry: legacy.geometry,
  };
}
