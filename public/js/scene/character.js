import { createCharacter as createLegacyCharacter } from './character-legacy.js';
import { createMpfbCharacter } from './character-mpfb.js';
import { constrainJoints } from '../core/joint-limits.js';

export function createCharacter(dependencies) {
  const { THREE, onStatus = () => {} } = dependencies;
  const legacy = createLegacyCharacter(dependencies);
  let mpfb,
    loading,
    desired = 'legacy';
  function sync() {
    legacy.group.visible = desired === 'legacy' || !mpfb;
    if (mpfb) mpfb.group.visible = desired === 'mpfb';
  }
  async function load() {
    if (mpfb) return mpfb;
    if (loading) return loading;
    onStatus('loading');
    const getAsset =
      dependencies.loadAsset ||
      (() =>
        Promise.all([
          new Promise((resolve, reject) =>
            new THREE.GLTFLoader().load('./models/mpfb-human.glb', resolve, undefined, reject),
          ),
          fetch('./models/mpfb-human.json').then((r) => {
            if (!r.ok) throw Error('Missing MPFB metadata');
            return r.json();
          }),
        ]));
    loading = Promise.resolve()
      .then(getAsset)
      .then(([gltf, metadata]) => {
        mpfb = createMpfbCharacter({ ...dependencies, root: gltf.scene, metadata });
        sync();
        onStatus(desired === 'mpfb' ? 'ready' : 'legacy');
        return mpfb;
      })
      .catch((error) => {
        if (dependencies.onError) dependencies.onError(error);
        else console.error('MPFB model loading failed', error);
        sync();
        onStatus(desired === 'mpfb' ? 'error' : 'legacy');
      })
      .finally(() => {
        loading = null;
      });
    return loading;
  }
  function setModel(value) {
    desired = value === 'legacy' ? 'legacy' : 'mpfb';
    sync();
    if (desired === 'mpfb') {
      if (mpfb) onStatus('ready');
      else void load();
    } else onStatus('legacy');
    return desired;
  }
  return {
    draw: (pose, dt) =>
      (desired === 'mpfb' && mpfb ? mpfb : legacy).draw(constrainJoints(pose), dt),
    setModel,
    // Exposed for deterministic asset checks, without changing the existing API.
    load,
    ball: legacy.ball,
    seg: legacy.seg,
    geometry: legacy.geometry,
  };
}
