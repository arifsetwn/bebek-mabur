import * as T from 'three';
import { type Point } from './shared';
const mat=(color:number)=>new T.MeshStandardMaterial({color,roughness:1,flatShading:true});
const geo={sphere:new T.SphereGeometry(1,12,8),cone:new T.ConeGeometry(1,1,7),cylinder:new T.CylinderGeometry(1,1,1,7),box:new T.BoxGeometry(1,1,1)};
function mesh(g:T.BufferGeometry,m:T.Material,s:T.Vector3,p:T.Vector3){const o=new T.Mesh(g,m);o.scale.copy(s);o.position.copy(p);return o;}
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const palette={green:mat(0x216752), brown:mat(0x8d6247), cream:mat(0xeadcc2), wing:mat(0x65503e), white:mat(0xf0f4e7), beak:mat(0xf2b34a), eye:mat(0x161a19), black:mat(0x35373d), gold:mat(0xf6bc45), blue:mat(0x415fa7)};
const terrain=mat(0x79985a), pine=mat(0x456b4d), pine2=mat(0x335c48), bark=mat(0x806345), rock=mat(0x91a09a), reed=mat(0x889b4e);
function addShape(parent:T.Group|T.Scene,g:T.BufferGeometry,m:T.Material,s:T.Vector3,p:T.Vector3){const o=mesh(g,m,s,p);parent.add(o);return o;}
function rng(seed:number) {return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
export type DuckKind='common'|'fast'|'wild'|'gold';
const configs={common:{points:100,speed:3.1,body:palette.brown,head:palette.green},fast:{points:250,speed:4.6,body:palette.white,head:palette.white},wild:{points:500,speed:4.1,body:palette.black,head:palette.black},gold:{points:1000,speed:5.2,body:palette.gold,head:palette.gold}};
type Duck={root:T.Group;left:T.Group;right:T.Group;hit:T.Mesh; age:number;direction:number;startX:number;endX:number;alt:number;depth:number;kind:DuckKind;pattern:number;seed:number;falling:boolean;fallAge:number;span:number};
export class LakeScene {
  scene=new T.Scene(); camera=new T.PerspectiveCamera(48,1,.1,150); renderer:T.WebGLRenderer;
  ducks:Duck[]=[];raycaster=new T.Raycaster(); time=0;spawnClock=0; private water:T.Mesh;private ripples:T.Group;private random=rng(71);
  constructor(private container:HTMLElement){
    this.scene.background=new T.Color(0xa6d7e3);this.scene.fog=new T.Fog(0xc0dbe0,37,94);
    this.camera.position.set(0,4.0,13.8);this.camera.lookAt(0,5,-17);
    this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.22;
    container.appendChild(this.renderer.domElement);
    this.scene.add(new T.HemisphereLight(0xe6f5ff,0x747751,2.2));
    const sun=new T.DirectionalLight(0xffe3ac,2.4);sun.position.set(-15,25,7);this.scene.add(sun);
    const ground=addShape(this.scene,geo.box,terrain,V(110,.35,85),V(0,-.42,-25));
    ground.rotation.y=.02;
    this.water=addShape(this.scene,geo.cylinder,new T.MeshStandardMaterial({color:0x4a9ca9,roughness:.5,metalness:.12,flatShading:true}),V(23,.13,17),V(0,-.12,-16));
    // Water is a polygonal ellipse of higher resolution, distinct from the shore.
    this.water.geometry=new T.CylinderGeometry(1,1,1,64);
    this.ripples=new T.Group();this.scene.add(this.ripples);
    const rippleMat=new T.MeshBasicMaterial({color:0xa0d4d1,transparent:true,opacity:.37});
    for(let i=0;i<36;i++){const x=(this.random()-.5)*33,z=-5-this.random()*25;if((x/23)**2+((z+16)/17)**2> .85)continue;addShape(this.ripples,geo.box,rippleMat,V(.7+this.random()*1.8,.01,.045),V(x,.02,z));}
    for(let i=0;i<11;i++){const mountain=addShape(this.scene,geo.cone,mat(i%2?0x8fae9d:0x769a91),V(12+this.random()*15,13+this.random()*13,12),V(-55+i*11,3,-57-this.random()*11));mountain.rotation.y=this.random()*6;}
    const makeTree=(x:number,z:number,h:number)=>{
      addShape(this.scene,geo.cylinder,bark,V(.18,h*.56,.18),V(x,h*.25,z));
      for(let k=0;k<3;k++)addShape(this.scene,geo.cone,k%2?pine:pine2,V(h*(.34-k*.064),h*.57,h*(.34-k*.064)),V(x,h*(.47+k*.19),z));
    };
    for(let i=0;i<70;i++){const x=(this.random()-.5)*95,z=-32-this.random()*17;makeTree(x,z,3+this.random()*6);}
    for(let side of [-1,1])for(let i=0;i<15;i++){const x=side*(15+this.random()*17),z=8-this.random()*34;makeTree(x,z,2.5+this.random()*4.5);}
    for(let i=0;i<38;i++){const x=(this.random()-.5)*47,z=6+this.random()*5;const h=.45+this.random()*.95;const g=new T.Group();g.position.set(x,0,z);for(let k=0;k<4;k++){const blade=addShape(g,geo.cone,reed,V(.07,h,.07),V((k-1.5)*.13,h*.38,0));blade.rotation.z=(k-1.5)*.15;}this.scene.add(g);}
    for(let i=0;i<19;i++){const x=(this.random()-.5)*35,z=5+this.random()*4;const r=addShape(this.scene,geo.sphere,rock,V(.5+this.random()*.8,.2+this.random()*.4,.4),V(x,0,z));r.rotation.y=this.random()*4;}
    const cloudMat=new T.MeshBasicMaterial({color:0xfffaf0});
    for(let i=0;i<9;i++){const cloud=new T.Group();cloud.position.set(-48+i*12,17+this.random()*6,-50);for(let j=0;j<4;j++)addShape(cloud,geo.sphere,cloudMat,V(2.8+j*.35,1.1+this.random()*.6,1.4),V(j*2.4,Math.sin(j)*.65,0));this.scene.add(cloud);}
    this.resize();new ResizeObserver(()=>this.resize()).observe(container);
  }
  resize(){const w=this.container.clientWidth,h=this.container.clientHeight;if(!w||!h)return;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);}
  clear(){for(const d of this.ducks){this.scene.remove(d.root);d.hit.material instanceof T.Material && d.hit.material.dispose();}this.ducks=[];this.spawnClock=0;}
  spawn(wave:number){
    const rand=Math.random();const kind:DuckKind=rand<.06?'gold':wave>=3&&rand<.25?'wild':wave>=2&&rand<.50?'fast':'common';
    const cfg=configs[kind];const direction=Math.random()>.5?1:-1;
    const depth=-7-Math.random()*11;const distance=this.camera.position.z-depth;
    const halfWidth=Math.tan(T.MathUtils.degToRad(this.camera.fov/2))*distance*this.camera.aspect;
    const halfHeight=Math.tan(T.MathUtils.degToRad(this.camera.fov/2))*distance;
    const startX=-direction*(halfWidth+2),endX=-startX; const span=Math.abs(endX-startX);
    const alt=5+(Math.random()-.25)*Math.min(7,halfHeight*.8);
    const root=new T.Group();root.position.set(startX,alt,depth);root.scale.setScalar(1.05+Math.random()*.2);root.rotation.y=direction>0?0:Math.PI;
    addShape(root,geo.sphere,cfg.body,V(.72,.34,.34),V(0,0,0));addShape(root,geo.sphere,kind==='common'?palette.cream:cfg.body,V(.42,.27,.32),V(.44,.07,0));
    addShape(root,geo.sphere,cfg.head,V(.31,.30,.29),V(.68,.34,0));addShape(root,geo.sphere,palette.white,V(.18,.10,.29),V(.53,.18,0));
    addShape(root,geo.box,palette.beak,V(.36,.11,.20),V(.99,.30,0));
    for(const side of [-1,1])addShape(root,geo.sphere,palette.eye,V(.045,.045,.045),V(.78,.4,side*.253));
    const tail=addShape(root,geo.cone,cfg.body,V(.25,.58,.24),V(-.77,.12,0));tail.rotation.z=Math.PI/2;
    const wing=(side:number)=>{const g=new T.Group();g.position.set(-.08,.09,side*.12);const w=addShape(g,geo.sphere,kind==='common'?palette.wing:cfg.body,V(.55,.115,.64),V(-.13,.0,side*.48));w.rotation.y=side*.24;addShape(g,geo.sphere,palette.blue,V(.35,.12,.13),V(-.11,.0,side*.62));addShape(g,geo.sphere,cfg.body,V(.40,.09,.38),V(-.23,.0,side*.89));root.add(g);return g;};
    const left=wing(1),right=wing(-1);
    const hit=new T.Mesh(geo.sphere,new T.MeshBasicMaterial({visible:false}));hit.scale.set(1.05,.60,.71);hit.position.x=.17;root.add(hit);
    this.scene.add(root);this.ducks.push({root,left,right,hit,age:0,direction,startX,endX,alt,depth,kind,pattern: Math.floor(Math.random()*Math.min(3,wave)),seed:Math.random()*6,falling:false,fallAge:0,span});
  }
  update(dt:number,playing:boolean,wave:number){
    this.time+=dt;
    if(playing){this.spawnClock-=dt;if(this.spawnClock<=0){this.spawn(wave);this.spawnClock=Math.max(.48,1.8-wave*.22);}}
    this.ripples.position.x=Math.sin(this.time*.65)*.25;
    for(let i=this.ducks.length-1;i>=0;i--){
      const d=this.ducks[i];d.age+=dt;
      if(d.falling){d.fallAge+=dt;d.root.position.y-=dt*(2+d.fallAge*12);d.root.rotation.z+=dt*3*d.direction;d.root.scale.multiplyScalar(Math.exp(-dt*.65));}
      else {const speed=configs[d.kind].speed*(1+(wave-1)*.09);d.root.position.x+=d.direction*speed*dt;const wobble=d.pattern===0?.18*Math.sin(d.age*1.2+d.seed):d.pattern===1?1.05*Math.sin(d.age*2+d.seed):.85*Math.sin(d.age*4+d.seed)+.55*Math.sin(d.age*1.5);d.root.position.y=d.alt+wobble;d.root.rotation.z=(d.direction>0?1:-1)*Math.sin(d.age*2+d.seed)*.09;const flap=Math.sin(d.age*12+d.seed)*.95;d.left.rotation.x=flap;d.right.rotation.x=-flap;}
      if((d.falling&&(d.fallAge>1.1||d.root.position.y<.05))||(!d.falling&&d.direction*(d.root.position.x-d.endX)>1)){this.scene.remove(d.root);(d.hit.material as T.Material).dispose();this.ducks.splice(i,1);}
    }
    this.renderer.render(this.scene,this.camera);
  }
  shoot(p:Point):number {
    this.scene.updateMatrixWorld(true);this.camera.updateMatrixWorld(true);
    this.raycaster.setFromCamera(new T.Vector2(p.x*2-1,1-p.y*2),this.camera);
    const active=this.ducks.filter(d=>!d.falling);
    const hits=this.raycaster.intersectObjects(active.map(d=>d.hit),false);
    if(!hits.length)return 0;
    const Duck=active.find(d=>d.hit===hits[0].object)!;Duck.falling=true;return configs[Duck.kind].points;
  }
}
