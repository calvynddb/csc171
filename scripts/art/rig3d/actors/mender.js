// Sump medic: squared rain hat, asymmetric pump drum, and a carried glass dosing pole.
import { THREE, TAU, ball, box, glow, group, mesh, ring, span, tube } from '../core.js';

const WAX=['#252925','#494936','#746b44','#9c8b56'];
const LINEN=['#5b5649','#8b836b','#c1b492','#e1d5b1'];
const BOOT=['#121a20','#253139','#435253','#718081'];
const COPPER=['#352722','#634230','#99603c','#ce9256'];
const GLASS=['#114d47','#158579','#43c9a9','#a4f9d8'];

function build() {
  const root=new THREE.Group();
  const hip=group(root,0,17,0), coat=group(hip), chest=group(hip,0,0,0);
  mesh(coat,tube(9,13,13,8),WAX,0,-3,-1).scale.z=.82;
  mesh(coat,tube(12,13.4,2.5,8),LINEN,0,-9.5,-1).scale.z=.83;
  const apron=mesh(coat,box(9,12,2),LINEN,0,-2.5,7.7);
  apron.rotation.x=-.18;
  mesh(coat,box(3.4,4,1.4),COPPER,2,-4,9.1);
  mesh(chest,tube(11.5,8.7,12,8),WAX,0,7,0).scale.z=.78;
  mesh(chest,tube(10.3,10.3,3.7,8),BOOT,0,1,0).scale.z=.8;
  mesh(chest,box(4.2,4,2),COPPER,-1,1,8.2);
  for(const side of [-1,1]) mesh(chest,box(2.7,12,1.4),COPPER,side*5,7,7.7).rotation.z=side*.18;
  const drum=group(chest,-5,8,-8);
  mesh(drum,tube(6.9,6.9,17,10),COPPER,0,0,-2);
  for(const y of [-6.8,6.8]) mesh(drum,tube(7.5,7.5,2.3,10),BOOT,0,y,-2);
  mesh(drum,tube(2.5,2.5,3.7),COPPER,0,10,-2);
  const gauge=group(drum,-2,3,-7.8);
  mesh(gauge,tube(3,3,2,8),BOOT).rotation.x=Math.PI/2;
  mesh(gauge,box(2.5,3,1.25),glow('#6fdeb8'),0,0,-1.1);
  mesh(drum,box(3,7,3),BOOT,5,5,-7).rotation.z=-.34;
  const head=group(chest,0,16,2.3);
  mesh(head,ball(6.7),BOOT,0,2,0);
  mesh(head,box(9,5.7,4),LINEN,0,-.5,4.5);
  mesh(head,tube(3.7,3.7,2.8,8),COPPER,0,-.5,7.3).rotation.x=Math.PI/2;
  mesh(head,box(3.7,1.6,1.4),BOOT,0,-.5,8.9);
  for(const x of [-3.3,3.3]) {
    mesh(head,box(3.5,3.5,2),COPPER,x,3,5.6);
    mesh(head,box(2.3,2,1),glow('#d6e4c7'),x,3,6.7);
  }
  const hat=group(head,0,6,0);
  mesh(hat,tube(13.8,14.4,2.6,8),WAX).scale.z=.76;
  mesh(hat,tube(7.3,8.4,5.3,8),WAX,0,3.4,0).scale.z=.83;
  mesh(hat,tube(8,8.5,1.7,8),LINEN,0,1.7,0).scale.z=.82;
  mesh(hat,box(3.3,1.4,2),COPPER,7.3,2,1);
  const makeArm=s=>{
    const shoulder=group(chest,s*9.5,10.2,1), elbow=group(shoulder,0,-7.5,0);
    mesh(shoulder,tube(4.3,3.2,8,8),WAX,0,-3.5,0);
    mesh(elbow,tube(3.1,3.3,7,8),WAX,0,-2.8,0);
    mesh(elbow,tube(3.5,3.45,2,8),LINEN,0,-5.5,0);
    mesh(elbow,ball(2.9),BOOT,0,-7.6,0);
    return {shoulder,elbow};
  };
  const arm=makeArm(-1), pump=makeArm(1);
  const makeFoot=s=>{
    const f=group(root,s*6,0,1);
    mesh(f,tube(3.25,3.7,11.5,8),BOOT,0,7.2,-1.1);
    mesh(f,box(6.5,3.5,9),BOOT,0,2.2,1);
    mesh(f,box(6.7,1.3,9.8),COPPER,0,1.1,1);
    return f;
  };
  const feet=[makeFoot(-1),makeFoot(1)];
  const pole=group(root);
  mesh(pole,tube(1.25,1.6,32,8),BOOT,0,1,0);
  for(const y of [-10,-4,8,14]) mesh(pole,tube(1.9,1.9,2.5,8),COPPER,0,y,0);
  mesh(pole,ring(3,1.2),COPPER,0,-16,0);
  mesh(pole,box(5,1.4,1.5),BOOT,0,-16,0);
  mesh(pole,box(5.4,1.8,5.4),COPPER,0,15.5,0);
  mesh(pole,box(5.4,1.8,5.4),COPPER,0,24.2,0);
  mesh(pole,box(4.5,7,4.5),GLASS,0,20,0);
  const reagent=mesh(pole,box(3.8,4.8,4.9),glow('#54debd'),0,18.9,0);
  for(const x of [-2.6,2.6]) for(const z of [-2.6,2.6])
    mesh(pole,box(1.2,8,1.2),BOOT,x,20,z);
  mesh(pole,box(2,2.5,4.4),COPPER,0,25,2.5);
  const plunger=group(pole,0,-4,-2);
  mesh(plunger,box(6.5,2.3,3),COPPER);
  mesh(plunger,box(2,4,2),BOOT,0,-1.6,0);
  return {root,hip,coat,chest,drum,head,hat,arm,pump,feet,pole,reagent,plunger,grounded:feet};
}

// Load low with the free glove on the plunger, rise tall, then lean into the dose.
const rest=[17,.14,-.07,-.55,-.63,-.43,-.27,-.75,.12,-.14,0,1,0,0];
const brace=[13,.47,.21,-.7,-.64,-.57,-1.2,-1.1,.58,.02,-1.5,.9,2,-.2];
const raise=[21,-.19,-.13,-2.16,-.48,-.58,-1.67,-.79,.38,.08,-2,1.27,4,.19];
const pump=[19,.30,.2,-1.63,-.46,-.66,-1.48,-.59,.43,-.68,3,.55,5,-.1];
const recoil=[17,-.15,-.10,-1.1,-.56,-.64,-.77,-.64,.52,.37,1,.49,2,.10];
const aim=[16,.42,.25,-1.3,-.32,-.12,-.25,-.6,.73,-1.22,0,1.04,2,-.15];
const jab=[17,.63,-.19,-1.62,-.50,-.04,.22,-.24,.83,-1.46,2,.75,5,.04];
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
function apply(m,p,gait=0) {
  const [h, lean, twist, arm, flare, elbow, helper, bend, open, pitch, piston, fill, stance, nod]=p;
  m.root.rotation.set(0,0,0); m.root.scale.setScalar(1); m.lift=0; m.grounded=m.feet;
  m.hip.position.set(0,h,0); m.hip.rotation.z=gait*.09;
  m.coat.scale.y=h/17; m.coat.rotation.set(-lean*.31,twist*.2,0);
  m.chest.rotation.set(lean,twist,-gait*.1);
  m.drum.rotation.z=-twist*.40;
  m.head.rotation.set(nod,twist*-.25,-gait*.04);
  m.hat.rotation.z=-twist*.36;
  m.arm.shoulder.rotation.set(arm,0,flare);
  m.arm.elbow.rotation.set(elbow,0,0);
  m.pump.shoulder.rotation.set(helper,0,open);
  m.pump.elbow.rotation.set(bend,0,0);
  for(const [i,f] of m.feet.entries()) {
    const s=i?1:-1, w=s*gait;
    f.position.set(s*(6+stance*.4),Math.max(0,w)*3,1+w*5+s*stance);
    f.rotation.set(w*.22,s*.17,0);
  }
  m.root.updateMatrixWorld(true);
  m.pole.position.copy(m.root.worldToLocal(m.arm.elbow.localToWorld(new THREE.Vector3(0,-7.6,1.1))));
  m.pole.rotation.set(pitch,twist*.8,flare*-.28-.11-gait*.09);
  m.reagent.scale.y=fill*.75;
  m.reagent.position.y=17+fill*1.1;
  m.plunger.position.y=-4+piston;
}
const rows={};
rows.idle=(m,t)=>{const p=rest.slice(),w=Math.sin(t*TAU); p[0]+=.44*w; p[9]+=.1*w; apply(m,p);};
rows.walk=(m,t)=>{const w=Math.sin(t*TAU),p=rest.slice(); p[0]-=1.5*Math.abs(w); p[1]+=.1; p[2]+=.18*w; p[3]+=.19*w; p[6]-=.47*w; apply(m,p,w);};
rows.telegraph=(m,t)=>apply(m,mix(mix(rest,brace,span(t,0,.33)),raise,span(t,.30,.77)));
rows.active=(m,t)=>apply(m,mix(mix(raise,pump,span(t,0,.23)),recoil,span(t,.39,1)));
rows.recover=(m,t)=>apply(m,mix(recoil,rest,span(t,.05,.70)));
rows.telegraphAlt=(m,t)=>apply(m,mix(rest,aim,span(t,.08,.78)));
rows.activeAlt=(m,t)=>apply(m,mix(mix(aim,jab,span(t,0,.22)),aim,span(t,.38,1)));
rows.recoverAlt=(m,t)=>apply(m,mix(aim,rest,span(t,.02,.80)));
rows.death=(m,t)=>{
  const fall=span(t,.22,.85), p=mix(rest,brace,span(t,0,.48));
  p[0]-=fall*6; p[1]+=fall*.82; p[6]-=fall*.8; p[11]*=1-fall;
  apply(m,p); m.chest.rotation.z=-fall*.98; m.coat.rotation.z=-fall*.76;
  m.pole.rotation.set(-1.25*fall,0,-1.07*fall); m.pole.position.lerp(new THREE.Vector3(-22,3,8),fall);
  m.grounded=[...m.feet,m.chest,m.head,m.pole];
};
rows.hop=(m,t)=>{
  const k=span(t,.20,.55), p=mix(mix(rest,brace,span(t,0,.20)),raise,k);
  p[0]-=span(t,.58,1)*4; p[3]+=.2+span(t,.58,1)*1.32; apply(m,p);
  m.lift=Math.sin(k*Math.PI*.55)*14; m.feet[1].position.z+=6*k; m.feet[0].position.z-=4*k;
};
rows.land=(m,t)=>apply(m,mix(mix(rest,brace,span(t,0,.21)),rest,span(t,.31,.94)));

export default {id:'mender',cell:[80,80],foot:[40,62],crease:10,rows:Object.keys(rows),build,pose:(m,row,t)=>rows[row](m,t)};

