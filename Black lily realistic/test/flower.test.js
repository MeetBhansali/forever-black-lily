import assert from 'node:assert/strict';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { petalFold, bloomEnd } from '../src/reveal.js';
import { createParticles } from '../src/particles.js';
import { createFlower, tepals, tepalPoint } from '../src/flower.js';

test('each tepal widens from the throat and tapers to a recurved tip', () => {
  assert.equal(tepals.length, 6);
  for (let i = 0; i < tepals.length; i++) {
    const span = t => tepalPoint(i,t,-1).distanceTo(tepalPoint(i,t,1));
    assert.ok(span(.55) > 10 * span(0));
    assert.ok(span(1) < .01);
    assert.ok(tepalPoint(i,.77,0).z > tepalPoint(i,1,0).z);
  }
});

test('surface grains stay on every tepal in the mobile draw range', () => {
  const flower = createFlower();
  const petals = flower.children.filter(mesh => mesh.name === 'tepal');
  assert.equal(petals.length, 6);
  const { position, normal } = createParticles(flower).geometry.attributes;
  const ray = new Raycaster();
  ray.far = .003;
  for (let i = 0; i < petals.length; i++) {
    for (const offset of [0, 1200, 12000]) {
      ray.set(new Vector3().fromBufferAttribute(position,offset+i),
        new Vector3().fromBufferAttribute(normal,offset+i).negate());
      const [hit] = ray.intersectObject(petals[i], false);
      assert.ok(hit && Math.abs(hit.distance-.0014) < .0001);
    }
  }
});

test('petals unfold in staggered order and settle on the sculpted mesh by the end of the bloom', () => {
  assert.ok(tepals.every((_,i) => petalFold(0,i) === 1));
  assert.ok(petalFold(2,0) < petalFold(2,3));
  assert.ok(tepals.every((_,i) => petalFold(bloomEnd,i) === 0));
});
