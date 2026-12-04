import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { createEntrance } from '../src/scripts/world/entrance.ts';

for (const mobile of [false, true]) {
  test('continuous folded strip, particle budget and rotating seal on ' + (mobile ? 'mobile' : 'desktop'), () => {
    const resources = [];
    const scene = createEntrance(mobile, resources);
    const [ribbon, seal, dust] = scene.root.children;
    assert.equal(dust.geometry.attributes.position.count, mobile ? 480 : 1200);
    for (const mesh of [ribbon, ...seal.children, dust]) {
      assert.ok(resources.includes(mesh.geometry) && resources.includes(mesh.material));
      for (const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
    }
    const edges = new Map();
    const indices = ribbon.geometry.index.array;
    for (let i=0; i<indices.length; i+=3) {
      for (let j=0; j<3; j++) {
        const a=indices[i+j], b=indices[i+(j+1)%3];
        const edge=Math.min(a,b)+':'+Math.max(a,b);
        edges.set(edge,(edges.get(edge) ?? 0)+1);
      }
    }
    assert.ok([...edges.values()].every(count=>count===2), 'no open ribbon seams');
    scene.update(.01,0,0,0,0,900);
    assert.ok(seal.rotation.y > 1.4);
    for (let i=0;i<120;i++) scene.update(1/60,i/60,0,0,0,900);
    const camera = new PerspectiveCamera(44, mobile ? 390/844 : 1440/900,.1,65);
    camera.position.set(0,mobile ? -.78 : 0,6.2+Math.max(0,.85-camera.aspect)*3.8);
    camera.updateMatrixWorld();
    const bounds = new Box3().setFromObject(seal,true);
    const fraction = bounds.max.clone().project(camera).sub(bounds.min.clone().project(camera)).y/2;
    assert.ok(fraction > .17 && fraction < .25, 'settled height fraction '+fraction);
    const center = new Vector3().project(camera);
    assert.ok(Math.abs(center.x)<.001 && Math.abs(center.y)<.3);
    scene.update(.01,3,.55,0,0,900);
    assert.equal(seal.visible,false);
    scene.update(.01,4,0,0,0,900);
    assert.equal(seal.visible,true);
    resources.forEach(resource=>resource.dispose());
  });
}
