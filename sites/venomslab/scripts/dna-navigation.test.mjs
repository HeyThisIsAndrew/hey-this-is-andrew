import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import { createDnaNavigationRig, frameDnaAxis } from '../src/scripts/world/dna-navigation.ts';

function makeRig(isMobile = false) {
  const modules = Array.from({ length: 6 }, (_, i) => ({ label: String(i), href: '/section-' + i }));
  return createDnaNavigationRig(modules, { isMobile, disposables: [] });
}

function settle(rig, camera) {
  for (let i = 0; i < 180; i++) rig.update(1 / 60, i / 60, 1, camera.position);
  rig.rootGroup.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
}

test('six evenly spaced modules, immediate selection, arrow wrap and drag detents', () => {
  const rig = makeRig();
  const camera = new PerspectiveCamera();
  assert.equal(rig.getModuleCount(), 6);
  for (let i = 0; i < 6; i++) {
    const point = new Vector3();
    rig.getWorldTargetForModule(i, point);
    point.sub(rig.rootGroup.position);
    assert.ok(Math.abs(point.y - (2.6 - i * 1.04)) < 1e-6);
    assert.ok(Math.abs(point.x - 2.65 * Math.sin(i * Math.PI / 3)) < 1e-6);
    assert.ok(Math.abs(point.z - 2.65 * Math.cos(i * Math.PI / 3)) < 1e-6);
  }
  rig.focusModule(5);
  rig.triggerModuleHover(5);
  rig.spinBySteps(1);
  assert.equal(rig.getTelemetry().activeIndex, 0);
  rig.spinBySteps(-1);
  assert.equal(rig.getTelemetry().activeIndex, 5);
  rig.onDragDelta(-120);
  rig.onDragEnd();
  settle(rig, camera);
  assert.equal(rig.getTelemetry().activeIndex, 0);
  assert.equal(rig.getTelemetry().status, 'IDLE');
});

for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768], [390, 844]]) {
  test('L-01 projection and picking at ' + width, () => {
    const rig = makeRig(width < 768);
    const camera = new PerspectiveCamera(44, width / height, 0.1, 65);
    const portrait = Math.max(0, 0.85 - camera.aspect) * 3.8;
    camera.position.set(0, -29, 6.4 + portrait + frameDnaAxis(camera, width, 1));
    camera.lookAt(rig.rootGroup.position);
    for (let i = 0; i < 6; i++) {
      rig.focusModule(i);
      settle(rig, camera);
      const point = new Vector3();
      rig.getWorldTargetForModule(i, point);
      point.project(camera);
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1);
      assert.equal(rig.raycastPointer(new Raycaster(), new Vector2(point.x, point.y), camera), i);
      if (width < 1024) continue;
      // Inspect every curved panel vertex at each detent, including the back row.
      const contentWidth = Math.min(width - Math.max(264, width * 0.18), 1120);
      const headingRight = width / 2 - contentWidth * 0.04;
      for (const mesh of rig.interactiveMeshes) {
        const positions = mesh.geometry.attributes.position;
        for (let v = 0; v < positions.count; v++) {
          point.fromBufferAttribute(positions, v).applyMatrix4(mesh.matrixWorld).project(camera);
          const x = (point.x + 1) * width / 2;
          const y = (1 - point.y) * height / 2;
          assert.ok(x > headingRight && x < width - 136, 'panel outside horizontal clearance at ' + x);
          assert.ok(y > 56 && y < height - 48, 'panel outside vertical clearance at ' + y);
        }
      }
    }
    assert.equal(frameDnaAxis(camera, width, 2), 0);
    assert.ok(!camera.view?.enabled);
  });
}
