// Keep scene inspection separate from orbit/pan/pinch gestures.
export function initTopicPicker({ THREE, canvas, scene, camera, enabled, onSelect }) {
  const raycaster = new THREE.Raycaster();
  const point = new THREE.Vector2();
  const contacts = new Map();
  let gesture = null;

  function topicAt(event) {
    if (!enabled()) return null;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    point.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      (-(event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    raycaster.setFromCamera(point, camera);
    raycaster.far = Infinity;
    function visible(object) {
      for (let node = object; node; node = node.parent) if (!node.visible) return false;
      return true;
    }
    // Most hover rays miss the wall displays. Avoid testing thousands of garden
    // leaves unless there is actually a nearby topic whose occlusion matters.
    const topics = [];
    scene.traverse((object) => {
      if (object.isMesh && object.userData.dojoTopic && visible(object)) topics.push(object);
    });
    const candidate = raycaster.intersectObjects(topics, false)[0];
    if (!candidate) return null;
    raycaster.far = candidate.distance + 0.0001;
    const hit = raycaster.intersectObjects(scene.children, true).find(({ object }) => {
      return visible(object);
    });
    return hit?.object.userData.dojoTopic || null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    contacts.set(event.pointerId, true);
    if (
      contacts.size === 1 &&
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    } else gesture = null;
    canvas.style.cursor = '';
  });
  canvas.addEventListener('pointermove', (event) => {
    if (contacts.size) {
      if (gesture && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 7)
        gesture = null;
    } else canvas.style.cursor = topicAt(event) ? 'pointer' : '';
  });
  canvas.addEventListener('pointerup', (event) => {
    const tap =
      gesture &&
      gesture.id === event.pointerId &&
      Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) <= 7;
    contacts.delete(event.pointerId);
    gesture = null;
    if (tap) {
      const topic = topicAt(event);
      if (topic) onSelect(topic);
    }
  });
  function cancel(event) {
    contacts.delete(event.pointerId);
    gesture = null;
    canvas.style.cursor = '';
  }
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
  canvas.addEventListener('pointerleave', () => {
    canvas.style.cursor = '';
  });
}
