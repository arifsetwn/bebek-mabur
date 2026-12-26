import test from 'node:test';
import assert from 'node:assert/strict';
import { Euler, Quaternion, Vector3, Scene, PerspectiveCamera, Mesh, SphereGeometry, MeshBasicMaterial, Raycaster, Group } from 'three';
import { deviceQuaternion, mapAim, MotionAim, smooth, shakeMagnitude } from '../src/motion';
import { accuracy, isPoint, formatTime, CENTER } from '../src/shared';
import { LakeScene } from '../src/scene';
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.00001,`${a} != ${b}`);
test('orientation calibration and alpha wrapping',()=>{
  const ref=deviceQuaternion({alpha:359,beta:90,gamma:0},0);
  const current=deviceQuaternion({alpha:1,beta:90,gamma:0},0);
  const p=mapAim(ref,current);assert.ok(Math.abs(p.x-.5)<.05);assert.ok(Math.abs(p.y-.5)<.05);
  assert.deepEqual(mapAim(ref,ref),CENTER);
});
test('yaw/pitch mapping uses calibrated local axes',()=>{
  const q=new Quaternion();const right=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-Math.PI/6);
  const up=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI/10);
  near(mapAim(q,right).x,1);near(mapAim(q,up).y,0);near(mapAim(q,right,.5).x,.75);
});
test('screen rotation corrected via quaternion',()=>{
  const q=deviceQuaternion({alpha:10,beta:90,gamma:0},90);
  const right=q.clone().multiply(new Quaternion().setFromEuler(new Euler(0,-Math.PI/12,0)));
  near(mapAim(q,right).x,.75);near(mapAim(q,right).y,.5);
});
test('recenter resets aim; invalidation requires new sample',()=>{
  const m=new MotionAim();assert.equal(m.recenter(),false);m.update({alpha:12,beta:90,gamma:5},0,100);assert.equal(m.recenter(),true);assert.deepEqual(m.point,CENTER);m.invalidate();assert.equal(m.recenter(),false);
});
test('smoothing monotonic and validation',()=>{
  const p=smooth(CENTER,{x:1,y:0},.045);assert.ok(p.x>.5&&p.x<1&&p.y>0&&p.y<.5);
  assert.equal(isPoint({x:NaN,y:0}),false);assert.equal(isPoint({x:1.1,y:0}),false);assert.equal(isPoint({x:.4,y:.5}),true);assert.equal(accuracy(5,3),60);assert.equal(formatTime(120),'02:00');assert.equal(shakeMagnitude({x:3,y:4,z:12}),13);assert.equal(shakeMagnitude(null),0);
});
test('raycast returns points, avoids double hit and misses outside target',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera(48,1,.1,100);
  const root=new Group();root.position.set(0,0,-10);scene.add(root);
  const hit=new Mesh(new SphereGeometry(.8),new MeshBasicMaterial({visible:false}));root.add(hit);
  const duck={root,hit,kind:'common',falling:false};
  const lake={scene,camera,ducks:[duck],raycaster:new Raycaster()} as unknown as LakeScene;
  assert.equal(LakeScene.prototype.shoot.call(lake,{x:.1,y:.1}),0);
  assert.equal(LakeScene.prototype.shoot.call(lake,CENTER),100);
  assert.equal(duck.falling,true);assert.equal(LakeScene.prototype.shoot.call(lake,CENTER),0);
});
