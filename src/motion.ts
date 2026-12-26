import { Euler, Quaternion, Vector3, MathUtils } from 'three';
import { CENTER, clamp, type Point } from './shared';
export type Orientation = {alpha:number; beta:number; gamma:number};
const forward = new Vector3(0,0,-1);
const zAxis = new Vector3(0,0,1);
const radians = MathUtils.degToRad;
export function deviceQuaternion(o:Orientation, screenAngle=0) {
  // W3C intrinsic Z-X'-Y'' rotations. Adjust device axes to screen axes.
  return new Quaternion().setFromEuler(new Euler(radians(o.beta),radians(o.gamma),radians(o.alpha),'ZXY'))
    .multiply(new Quaternion().setFromAxisAngle(zAxis,-radians(screenAngle)));
}
export function mapAim(reference:Quaternion, current:Quaternion, sensitivity=1): Point {
  const d=forward.clone().applyQuaternion(reference.clone().invert().multiply(current));
  const yaw=Math.atan2(d.x,-d.z);
  const pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));
  // ±30° horizontally and ±18° vertically reach the display edge at 1x.
  return {x:clamp(.5+yaw/radians(60)*sensitivity),y:clamp(.5-pitch/radians(36)*sensitivity)};
}
export function smooth(previous:Point,next:Point,dt:number,tau=0.045):Point {
  const a=1-Math.exp(-Math.max(0,dt)/tau);
  return {x:previous.x+(next.x-previous.x)*a,y:previous.y+(next.y-previous.y)*a};
}
export class MotionAim {
  reference?:Quaternion;
  current?:Quaternion;
  point:Point={...CENTER};
  sensitivity=1;
  lastTime=0;
  update(o:Orientation,angle:number,now:number) {
    this.current=deviceQuaternion(o,angle);
    if(!this.reference)return this.point;
    const dt=this.lastTime?Math.min(.15,(now-this.lastTime)/1000):1/60;
    this.lastTime=now;
    this.point=smooth(this.point,mapAim(this.reference,this.current,this.sensitivity),dt);
    return this.point;
  }
  recenter(){if(!this.current)return false;this.reference=this.current.clone();this.point={...CENTER};this.lastTime=0;return true;}
  invalidate(){this.reference=undefined;this.current=undefined;this.point={...CENTER};this.lastTime=0;}
}
export function shakeMagnitude(a: {x:number|null;y:number|null;z:number|null}|null):number {
  return a && a.x!==null && a.y!==null && a.z!==null && [a.x,a.y,a.z].every(Number.isFinite) ? Math.hypot(a.x,a.y,a.z) : 0;
}
