import {test} from 'node:test';
import assert from 'node:assert/strict';
import { Walker, worlds, R, UP, transfer, spawnZ } from '../src/physics.js';
import {Vector3} from '../vendor/three.module.min.js';

test('gravity and local frames agree on every disk',()=>{
  const peaks=[];
  for(const w of worlds){
    assert.ok(w.normal.distanceTo(UP.clone().applyQuaternion(w.rotation))<1e-7);
    assert.ok(Math.abs(w.gravity.dot(w.normal)+w.g*9.81)<1e-6);
    assert.ok(w.gate.length()<R);
    const p=new Walker();
    assert.ok(p.jump());
    assert.equal(p.jump(),false);
    let peak=0;
    for(let i=0;i<1200;i++){
      p.step(1/240,w,new Vector3(),false);
      peak=Math.max(peak,p.pos.y);
    }
    assert.ok(p.grounded);
    assert.ok(Math.abs(peak-4.25**2/(2*w.g*9.81))<.012);
    peaks.push(peak);
  }
  assert.equal(new Set(peaks).size,worlds.length);
});

test('hops reach each next landing site, including the return',()=>{
  for(let i=0;i<worlds.length;i++){
    const w=worlds[i], to=worlds[(i+1)%worlds.length];
    const a=w.localToWorld(w.gate), b=to.localToWorld(new Vector3(0,0,spawnZ));
    assert.ok(transfer(w,to,w.gate,0).distanceTo(a)<1e-5);
    assert.ok(transfer(w,to,w.gate,1).distanceTo(b)<1e-5);
    for(let j=1;j<100;j++){
      const pos=transfer(w,to,w.gate,j/100);
      for(const planet of worlds){
        const d=pos.clone().sub(planet.origin);
        assert.ok(d.length()>R||d.dot(planet.normal)>0);
      }
    }
  }
});

test('massive rocks block walking and the rim permits falling',()=>{
  const p=new Walker(), w=worlds[0];
  p.pos.set(-5,0,10);
  for(let i=0;i<100;i++)p.step(.01,w,new Vector3(0,0,-1),true);
  assert.ok(p.pos.z>7.5);
  p.pos.set(0,0,R-.1);
  let alive=true;
  for(let i=0;i<200;i++)alive=p.step(.01,w,new Vector3(0,0,1),false);
  assert.equal(alive,false);
  p.reset();assert.equal(p.pos.z,spawnZ);
});
