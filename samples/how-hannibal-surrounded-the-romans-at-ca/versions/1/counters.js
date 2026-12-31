import * as T from 'three';
import {canvas,texture,gold,ivory,red,blue,teal,ink} from './env.js';

const {PI,cos,sin}=Math;
export function emblem(g,roman,x,y,r) {
  g.save(); g.translate(x,y); g.scale(r,r);
  g.fillStyle=roman?gold:ivory;
  if(roman) {
    g.fill(new Path2D('M0 -1 L.16 -.16 .96 -.71 .81 -.14 .34 .05 .79 .04 .53 .35 .15 .23 0 1 -.15 .23 -.53 .35 -.79 .04 -.34 .05 -.81 -.14 -.96 -.71 -.16 -.16Z'));
    g.fillStyle=ivory;
    g.beginPath(); g.arc(0,0,.21,0,2*PI); g.fill();
  } else {
    g.beginPath(); g.arc(0,0,.93,-.84,.84,true); g.arc(.39,0,.73,1.27,-1.27); g.fill();
    g.fill(new Path2D('M.48 -.53 L.62 -.14 1 0 .62 .14 .48 .53 .34 .14 -.04 0 .34 -.14Z'));
  }
  g.restore();
}
function horse(g) {
  // Profile cut like the knight on an enamel gaming piece.
  g.save(); g.translate(0,3);
  const silhouette=new Path2D('M-77 67 Q-55 52 -49 24 L-82 37 Q-73 18 -53 0 L-78 4 Q-59 -25 -32 -40 L-58 -39 Q-38 -66 1 -65 L2 -90 23 -70 43 -83 43 -51 Q51 -43 53 -21 L85 16 Q84 36 63 40 L33 26 Q17 33 4 25 Q-1 45 44 66 L47 74 -77 74Z');
  g.lineJoin='round'; g.strokeStyle=ink; g.lineWidth=9; g.stroke(silhouette);
  g.fillStyle=ivory; g.fill(silhouette);
  g.fillStyle=ink;
  g.fill(new Path2D('M24 -32 L41 -30 Q38 -15 24 -32 M-45 50 Q-37 8 -4 -21 Q-22 12 -22 29Z M66 17 L74 16 74 23 Z'));
  g.lineWidth=5; g.stroke(new Path2D('M49 32 L70 2 M43 -50 Q21 -38 4 -8 L52 27'));
  g.restore();
}
function enamel(color,roman,rider=false) {
  const g=canvas(256);
  g.translate(128,128);
  const shade=g.createLinearGradient(-86,-116,75,126);
  shade.addColorStop(0,new T.Color(color).multiplyScalar(1.65).getStyle());
  shade.addColorStop(.44,color);
  shade.addColorStop(1,new T.Color(color).multiplyScalar(.42).getStyle());
  g.fillStyle=shade; g.fillRect(-128,-128,256,256);
  for(const [r,c,l] of [[122,ink,12],[115,roman||rider?gold:ivory,10],[99,roman?gold:ivory,3]]) {
    g.strokeStyle=c; g.lineWidth=l;
    g.beginPath();
    if(roman&&!rider) g.roundRect(-r,-r,2*r,2*r,42);
    else g.arc(0,0,r,0,2*PI);
    g.stroke();
  }
  if(rider) horse(g); else emblem(g,roman,0,0,85);
  return new T.MeshPhongMaterial({map:texture(g),specular:0x252019,shininess:20});
}
function curvedShield(square) {
  const xyz=[0,0,.11],uv=[.5,.5],index=[];
  for(let l=0;l<3;l++) {
    const radius=[.79,.94,1][l],z=[.074,.05,0][l];
    for(let j=0;j<24;j++) {
      const a=j*PI/12, shape=t=>square?Math.sign(t)*Math.pow(Math.abs(t),.48):t;
      const x=shape(cos(a))*radius,y=shape(sin(a))*radius;
      xyz.push(x*.5,y*.5,z); uv.push(.5+x/2,.5+y/2);
      const i=1+l*24+j,k=1+l*24+(j+1)%24;
      if(l) index.push(i-24,i,k,k,k-24,i-24); else index.push(0,i,k);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index); geo.computeVertexNormals(); return geo;
}
function plinth() {
  const shape=new T.Shape();
  shape.moveTo(-.422,-.48);
  for(const v of [[.422,-.48],[.49,-.387],[.49,.387],[.422,.48],[-.422,.48],[-.49,.387],[-.49,-.387]]) shape.lineTo(...v);
  shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth:.024,bevelSize:.011,bevelThickness:.009,bevelSegments:2})
    .translate(0,0,-.012).rotateX(-PI/2);
}
export function makeArmy(scene) {
  const units=[], batches=[];
  const tray=plinth(), round=curvedShield(false), scutum=curvedShield(true);
  const sphere=new T.SphereGeometry(.5,12,8), brim=new T.CylinderGeometry(.45,.5,1,12);
  const brass=new T.MeshPhongMaterial({color:gold,specular:0xffe9a1,shininess:27});
  const pewter=new T.MeshPhongMaterial({color:'#d8d7c3',specular:0xfff6da,shininess:32});
  const wood=new T.MeshLambertMaterial({color:ink});
  const hide=new T.MeshLambertMaterial({color:'#80411e'});
  const trim=new T.MeshPhongMaterial({color:'#ffdb71',emissive:'#91510d',shininess:25});
  const kit=[red,blue,teal].map((color,i)=>({
    paint:new T.MeshLambertMaterial({color}),
    face:enamel(color,!i),medal:enamel(color,!i,true),
    edge:i?pewter:brass
  }));
  const stamp=new T.Object3D();
  function part(u,geo,mat,x,y,z,w,h,d,rx=0,ry=0) {
    let batch=batches.find(b=>b.geo===geo && b.mat===mat);
    if(!batch) { batch={geo,mat,list:[]}; batches.push(batch); }
    stamp.position.set(x,y,z); stamp.scale.set(w,h,d);
    stamp.rotation.set(rx,ry,0,'YXZ'); stamp.updateMatrix();
    batch.list.push({u,local:stamp.matrix.clone()});
  }
  function add(kind,i,row=0) {
    const roman=kind==='legion'||kind==='flee', rider=kind==='ride'||kind==='flee';
    const hero=kind==='legion'&&!i&&row===1;
    const {paint,face,medal,edge}=kit[roman?0:kind==='wing'?2:1];
    const body=new T.Group();
    body.name=hero?'standard':kind+(i<0?'L':'R')+Math.abs(i)+'r'+row;
    const u={body,i,row,kind,roman,rider,hero};
    scene.add(body); units.push(u);
    const base=new T.Mesh(tray,wood);
    base.position.y=.028; base.scale.set(.96,1.3,.692);
    base.castShadow=true; base.receiveShadow=true; body.add(base);
    part(u,tray,hero?trim:edge,0,.064,0,.966,1,.70);
    part(u,tray,paint,0,.093,0,hero?.855:.925,1.02,hero?.59:.66);
    if(rider) {
      part(u,brim,wood,0,.15,0,.629,.09,.629);
      part(u,round,medal,0,.195,0,.65,.65,.51,-PI/2);
      for(const s of [-1,1]) {
        const x=.36*s;
        part(u,sphere,hide,x,.201,-.021,.165,.18,.38);
        part(u,sphere,hide,x,.298,.101,.114,.26,.13,.51);
        part(u,sphere,hide,x,.373,.181,.109,.12,.18,.38);
        part(u,brim,brass,x,.354,.153,.125,.023,.137,.49);
        part(u,sphere,paint,x,.314,-.064,.163,.2,.16);
        part(u,sphere,edge,x,.432,-.051,.113,.123,.113);
        part(u,brim,edge,x,.422,-.051,.135,.022,.135);
      }
    } else {
      for(let j=0;j<2;j++) for(let k=0;k<4;k++) {
        const x=(k-1.5)*(hero?.204:.22), z=(j-.5)*(hero?.274:.309);
        part(u,sphere,paint,x,.19,z-.03,.214,.205,.192);
        part(u,sphere,wood,x,.248,z-.05,.12,.131,.122);
        part(u,sphere,edge,x,.299,z-.081,.121,.132,.12);
        part(u,brim,edge,x,.298,z-.081,.145,.018,.144);
        part(u,roman?scutum:round,face,x,.273,z+.064,.192,.205,.207,roman?-1.49:-1.08);
        if(!roman) part(u,brim,wood,x-.093,.254,z+.023,.014,.325,.014,.64);
      }
    }
    return u;
  }
  for(let i=-4;i<=4;i++) {
    add('center',i);
    for(let j=0;j<5;j++) add('legion',i,j);
  }
  for(const s of [-1,1]) {
    for(let i=5;i<=8;i++) add('wing',i*s);
    for(let i=9;i<=12;i++) add('ride',i*s);
    for(let i=1;i<=2;i++) add('flee',i*s);
  }
  for(const b of batches) {
    const mesh=b.mesh=new T.InstancedMesh(b.geo,b.mat,b.list.length);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled=false;
    mesh.castShadow=true; mesh.receiveShadow=b.geo===tray;
    scene.add(mesh);
  }
  const m=new T.Matrix4(), orient=new T.Matrix4();
  function draw() {
    for(const u of units) {
      u.body.position.set(u.x,u.lift||0,u.z);
      u.body.rotation.y=u.yaw;
      u.body.scale.set(u.w,Math.min(1,u.w*1.32),u.d);
      u.body.updateMatrix();
    }
    for(const b of batches) {
      for(let i=0;i<b.list.length;i++) {
        const {u,local}=b.list[i];
        m.multiplyMatrices(u.body.matrix,local);
        // The horse badge stays upright as the two mounted files wheel.
        if(u.rider && b.geo===round) m.multiply(orient.makeRotationZ(-u.yaw));
        b.mesh.setMatrixAt(i,m);
      }
      b.mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {units,draw};
}
