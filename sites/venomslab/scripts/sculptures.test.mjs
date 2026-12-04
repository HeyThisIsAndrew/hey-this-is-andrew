import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import {
  createArtificialCell,
  createLiquidOrganism,
  createSingularity,
  createTrefoil,
} from '../src/scripts/world/sculptures.ts';
import { createBotanicalOceanicLayers } from '../src/scripts/world/botanical-oceanic.ts';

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

  test(`L-03 veins frame the knot without entering it on ${label}`, () => {
    const resources = [];
    const layers = createBotanicalOceanicLayers({ isMobile: mobile, disposables: resources });
    finiteGeometry(layers.botanicalGroup, resources);
    finiteGeometry(layers.oceanicGroup, resources);
    // Everything the trefoil owns (knot, Möbius band, gold orbit) fits in this sphere.
    const knot = createTrefoil(mobile, []);
    let knotRadius = 0;
    knot.root.traverse((o) => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position;
      const v = new Vector3();
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).multiply(o.scale);
        knotRadius = Math.max(knotRadius, v.length());
      }
    });
    let minR = Infinity;
    layers.botanicalGroup.traverse((o) => {
      if (!o.isMesh) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 1) {
        minR = Math.min(minR, Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i)));
      }
    });
    assert.ok(minR > knotRadius, `veins stay outside the knot (${minR.toFixed(2)} > ${knotRadius.toFixed(2)})`);
    layers.layout({ knotX: 0, organismX: 0, mobile: true });
    layers.update(1, -68, 0.5, 0.5);
    assert.equal(layers.botanicalGroup.visible, true);
    layers.update(1, -10, 0.5, 0.5);
    assert.equal(layers.botanicalGroup.visible, false);
    assert.equal(layers.oceanicGroup.visible, false);
  });
}
