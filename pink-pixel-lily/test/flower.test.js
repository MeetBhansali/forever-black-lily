import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { createFlower, tepals, tepalPoint } from '../src/flower.js';
import { finish, poseFlower } from '../src/reveal.js';

test('six cupped blades widen, taper and recurve at their tips', () => {
  assert.equal(tepals.length, 6);
  for (let i = 0; i < tepals.length; i++) {
    const span = t => tepalPoint(i,t,-1).distanceTo(tepalPoint(i,t,1));
    assert.ok(span(.55) > 10 * span(0));
    assert.ok(span(1) < .011);
    assert.ok(tepalPoint(i,.77,0).z > tepalPoint(i,1,0).z);
  }
});

test('sections peel away on staggered paths and rejoin the complete lit surface', () => {
  const flower = createFlower();
  const petals = flower.children.filter(mesh => mesh.name === 'tepal');
  const origin = new Vector3();
  assert.equal(petals.length, 6);
  poseFlower(flower, petals, 5.0, 0, 0);
  assert.equal(petals[0].position.length(), 0);
  assert.ok(petals[2].position.length() > 0);
  poseFlower(flower, petals, 8.5, 0, 0);
  for (const petal of petals) {
    const tip = petal.children[0];
    assert.ok(tip.position.length() > 0 && petal.material.uniforms.erosion.value > 0);
    assert.equal(tip.geometry.attributes.normal, petal.geometry.attributes.normal);
    assert.equal(tip.morphTargetInfluences[0], petal.morphTargetInfluences[0]);
  }
  poseFlower(flower, petals, finish, 0, 0);
  for (const petal of petals) {
    assert.equal(petal.material.uniforms.erosion.value, 0);
    for (const mesh of [petal, petal.children[0]]) {
      assert.equal(mesh.position.distanceTo(origin), 0);
      assert.equal(mesh.rotation.x + mesh.rotation.y + mesh.rotation.z, 0);
      assert.equal(mesh.morphTargetInfluences[0], 0);
    }
  }
});
