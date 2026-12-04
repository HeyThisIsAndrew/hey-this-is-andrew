import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createArtificialCell,
  createLiquidOrganism,
  createMobius,
  createSingularity,
  createTrefoil,
} from '../src/scripts/world/sculptures.ts';
import { createBotanicalOceanicLayers, WATER_Y } from '../src/scripts/world/botanical-oceanic.ts';

const finiteGeometry = (root, resources) => {
  root.traverse((obj) => {
    if (!obj.geometry) return;
    assert.ok(resources.includes(obj.geometry), `${obj.type} geometry is disposable`);
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) assert.ok(resources.includes(m), `${obj.type} material is disposable`);
    for (const attr of Object.values(obj.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
  });
};

for (const mobile of [false, true]) {
  const label = mobile ? 'mobile' : 'desktop';

  test(`L-02..L-05 sculptures register every resource and animate on ${label}`, () => {
    const resources = [];
    const sculptures = [
      createArtificialCell(mobile, resources),
      createTrefoil(mobile, resources),
      createMobius(mobile, resources),
      createLiquidOrganism(mobile, resources),
      createSingularity(mobile, resources),
    ];
    for (const s of sculptures) {
      finiteGeometry(s.root, resources);
      s.update(1.5, 0.3, 0.7);
      s.update(2.5, 0.5, 0.5);
    }
    // Only custom shaders: the sculptures never add scene lights.
    for (const s of sculptures) s.root.traverse((o) => assert.ok(!o.isLight, 'no lights in sculptures'));
  });

  test(`State 05–06 spine and tree register every resource and cull by depth on ${label}`, async () => {
    const { createSpineTree } = await import('../src/scripts/world/spine-tree.ts');
    const resources = [];
    const st = createSpineTree(mobile, resources);
    finiteGeometry(st.root, resources);
    st.layout({ mobile });
    st.update(1, -49, 900, 0.4);
    assert.equal(st.spine.visible, true);
    const shell = st.spine.getObjectByName('glass-vertebrae');
    const marrow = st.spine.getObjectByName('spinal-marrow');
    for (const mesh of [shell, marrow, st.spine.getObjectByName('glass-discs')]) {
      assert.ok(mesh.material.transparent && !mesh.material.depthWrite);
      assert.equal(mesh.material.uniforms.uTime.value, 1);
    }
    assert.equal(marrow.geometry, shell.geometry);
    assert.equal(marrow.count, shell.count);
    for (let i = 0; i < shell.count; i++) {
      const offset = i * 16;
      const outer = shell.instanceMatrix.array.slice(offset, offset + 16);
      const inner = marrow.instanceMatrix.array.slice(offset, offset + 16);
      assert.deepEqual(inner.slice(12), outer.slice(12));
      assert.ok(inner.slice(0, 12).every((v, j) => Math.abs(v - outer[j] * 0.82) < 1e-6));
    }
    st.update(1, -68, 900, 0.4);
    assert.equal(st.tree.visible, true);
    const bark = st.tree.getObjectByName('tree-and-anemones');
    const { aLevel, position } = bark.geometry.attributes;
    const bulbs = Array.from(aLevel.array.keys()).filter(i => aLevel.getX(i) === 4);
    assert.ok(bulbs.length > 0 && bulbs.every(i => position.getY(i) < WATER_Y));
    assert.equal(st.spine.visible, false);
    st.update(1, -10, 900, 0);
    assert.equal(st.spine.visible || st.tree.visible, false);
    st.root.traverse((o) => assert.ok(!o.isLight, 'no lights'));
  });

  test(`State 07 ocean stays culled above the water on ${label}`, () => {
    const resources = [];
    const layers = createBotanicalOceanicLayers({ isMobile: mobile, disposables: resources });
    finiteGeometry(layers.oceanicGroup, resources);
    layers.layout({ knotX: 0, organismX: 0, mobile: true });
    layers.update(1, -10, 0.5, 0.5);
    assert.equal(layers.oceanicGroup.visible, false);
    layers.update(1, -85, 0.5, 0.5);
    assert.equal(layers.oceanicGroup.visible, true);
    const particles = layers.oceanicGroup.getObjectByName('marine-particles');
    assert.equal(new Set(particles.geometry.attributes.aKind.array).size, 4);
    const u = particles.material.uniforms;
    layers.update(3, WATER_Y + 1, 0.5, 0.5);
    assert.equal(u.uDirection.value, -1);
    layers.update(4, WATER_Y - 0.1, 0.5, 0.5);
    layers.update(4.5, WATER_Y + 0.01, 0.5, 0.5, 844);
    assert.equal(u.uDirection.value, 1);
    assert.equal(u.uAge.value, 0.5);
    assert.equal(u.uPixels.value, 844);
    assert.ok(u.uNear.value > 0.99);
    layers.update(8, WATER_Y - 5, 0.5, 0.5);
    assert.equal(u.uNear.value, 0);
    assert.equal(u.uAge.value, 0);
  });
}
