import * as T from 'three';

export const ink = '#312016', gold = '#F5C765', ivory = '#FFF4D7';
export const red = '#9F192C', blue = '#184C98', teal = '#488F91';
export const mix = (a,b,k) => a+(b-a)*k;
export function ease(a,b,t) {
  const u = Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
export function seed(n) {
  return () => ((n = Math.imul(1664525,n)+1013904223 >>> 0)/4294967296);
}
export function canvas(w,h=w) {
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  return c.getContext('2d');
}
export function texture(g) {
  const map = new T.CanvasTexture(g.canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
const {sin,cos,PI,abs,exp} = Math;
const river = z => 8.65+.38*cos(z*1.15)+.42*sin(z*.71)+.16*z
  -.40*Math.min(0,z+1)-4.6*ease(4.15,7.85,-z);
const breadth = z => .39+.064*sin(2.4*z)+.027*sin(7*z);
const ridges = [
  [-11,-4,2.3,4,.91],[-7,-7,3,1.7,.51],[1,-9,6,2.6,.64],
  [11,-5,1.74,4,1.08],[-12,6,3,3,1.2],[6,9,4,1.8,.62]
];
function height(x,z) {
  let y=0;
  for(const [cx,cz,w,h,v] of ridges) {
    const dx=(x-cx+.19*sin(2*z)+.11*sin(3*x-z))/w;
    const dz=(z-cz+.18*sin(1.6*x)+.1*cos(3*z))/h;
    y+=v*exp(-dx*dx-dz*dz);
  }
  const bank=abs(x-river(z));
  return y*ease(0,1,bank)*ease(0,1.55,Math.max(abs(x)-7.84,abs(z)-4.65))
    -.085*(1-ease(.26,.54,bank));
}
function landMap(geo) {
  const g=canvas(4096,3328), rng=seed(216);
  g.fillStyle='#E5CB99'; g.fillRect(0,0,4096,3328);
  // Several scales of translucent pigment under the pen work.
  for(const n of [21,48,134,490,1500]) {
    const wash=canvas(n), data=wash.createImageData(n,n);
    for(let k=0;k<data.data.length;k+=4) {
      const c = rng();
      data.data.set(c<.3?[110,84,43,68*rng()]:c<.45?[120,134,67,59*rng()]:[255,239,186,115*rng()],k);
    }
    wash.putImageData(data,0,0);
    g.globalAlpha=n<60?.86:.35;
    g.drawImage(wash.canvas,0,0,4096,3328);
  }
  g.globalAlpha=1;
  g.translate(2048,1664); g.scale(128,128);
  function stroke(path,color,width) {
    g.strokeStyle=color; g.lineWidth=width; g.stroke(path);
  }
  // Old fields, mule tracks and stippled tufts.
  g.save(); g.rotate(-.32);
  for(let j=-15;j<16;j++) {
    for(let x=-18;x<18;) {
      const w=.6+rng()*1.75, z=j*.95;
      g.fillStyle=rng()<.45?'#9665360b':'#fff1b715';
      g.fillRect(x,z,w,.95);
      g.strokeStyle='#8b622731'; g.lineWidth=.006;
      g.strokeRect(x,z,w,.95);
      if(rng()<.21) {
        for(let p=x+.06;p<x+w;p+=.052) g.fillRect(p,z,.015,.93);
      }
      x+=w;
    }
  }
  g.restore();
  for(const path of ['M-15 4 Q-9 1 -5 2 T2 4 Q6 5 8 8','M-13 -6 Q-9 -2 -3 -4 T5 -5 Q8 -5 9 -10']) {
    const road=new Path2D(path);
    stroke(road,'#77461458',.055); stroke(road,'#fce2a9',.041);
    g.setLineDash([.05,.05]); stroke(road,'#784b2866',.009); g.setLineDash([]);
  }
  for(let i=0;i<4100;i++) {
    const x=rng()*26-13,z=rng()*18-9;
    const path=new Path2D();
    for(let n=0;n<3;n++) {
      path.moveTo(x+.018*n,z);
      path.lineTo(x+.04*n-.02,z-rng()*.07);
    }
    stroke(path,'#74512442',.007);
  }
  // Trace elevation curves directly through the triangulated relief.
  const pos=geo.attributes.position, ix=geo.index.array;
  const curves=[new Path2D(),new Path2D()];
  for(let i=0;i<ix.length;i+=3) {
    const tri=[ix[i],ix[i+1],ix[i+2]], y=tri.map(k=>pos.getY(k));
    for(let n=Math.max(1,Math.ceil(Math.min(...y)/.073));n<=Math.max(...y)/.073;n++) {
      const level=n*.073, p=curves[+(n%4===0)];
      let first=true;
      for(let j=0;j<3;j++) {
        const k=(j+1)%3;
        if((y[j]<level)===(y[k]<level)) continue;
        const u=(level-y[j])/(y[k]-y[j]),a=tri[j],b=tri[k];
        const x=mix(pos.getX(a),pos.getX(b),u), z=mix(pos.getZ(a),pos.getZ(b),u);
        if(first) p.moveTo(x,z); else p.lineTo(x,z);
        first=false;
      }
    }
  }
  stroke(curves[0],'#62401f94',.009); stroke(curves[1],'#5a3619ae',.018);
  const line=new Path2D();
  for(let j=0;j<=1300;j++) {
    const z=j/50-13;
    line.lineTo(river(z),z);
  }
  stroke(line,'#70834c35',1.72); stroke(line,'#8084494f',1.38);
  const water=new Path2D();
  for(const s of [-1,1]) {
    for(let j=-650;j<=650;j++) {
      const z=j*s/50;
      water.lineTo(river(z)+s*(breadth(z)+.04*rng()),z);
    }
  }
  water.closePath();
  stroke(water,'#4b381f95',.2); stroke(water,'#f3d197',.17);
  stroke(water,ink,.062);
  g.fillStyle=teal; g.fill(water);
  g.save(); g.clip(water);
  stroke(water,'#1e525c',.126); stroke(water,'#ffe7ae',.036);
  for(let j=0;j<3300;j++) {
    const z=26*rng()-13, dx=rng()-.5, len=.04+.36*rng();
    const p=new Path2D();
    for(let k=0;k<=8;k++) {
      const t=z+len*k/8;
      p.lineTo(river(t)+dx+.009*sin(k),t);
    }
    stroke(p,j%3?'#c1f4d952':'#143c4e70',.005+.014*rng());
  }
  g.restore();
  // The fibre texture is in map space so it stays put through camera moves.
  const grain=canvas(512), pixels=grain.createImageData(512,512);
  for(let i=0;i<pixels.data.length;i+=4) {
    const c=rng()*255;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=c; pixels.data[i+3]=37;
  }
  grain.putImageData(pixels,0,0);
  g.resetTransform(); g.globalCompositeOperation='overlay';
  g.fillStyle=g.createPattern(grain.canvas,'repeat'); g.fillRect(0,0,4096,3328);
  return texture(g);
}

export function battlefield(scene) {
  const ground=new T.PlaneGeometry(32,26,320,260).rotateX(-PI/2);
  const p=ground.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,height(p.getX(i),p.getZ(i)));
  ground.computeVertexNormals();
  const land=new T.Mesh(ground,new T.MeshLambertMaterial({map:landMap(ground)}));
  land.receiveShadow=true; land.name='Aufidus'; scene.add(land);

  const rng=seed(861), trees=[];
  for(const [cx,cz,count] of [[-8.9,-3,16],[-6.2,-4.85,13],[-3.5,-5.9,10],
    [4.7,-5.45,14],[7.67,-4.6,6],[-9,3.6,9],[10,1,17],[9.64,4,7],
    [-5.8,6.6,9],[3.7,6.7,10],[11,7,15]]) {
    for(let i=0;i<count;i++) {
      const x=cx+(rng()-.5)*2.5, z=cz+(rng()-.5)*1.24;
      if(abs(x-river(z))<.62 || (abs(x)<8.05 && abs(z)<4.25)) continue;
      trees.push({x,z,h:height(x,z),r:.085+rng()*.118,slim:rng()<.26});
    }
  }
  const wood=new T.InstancedMesh(new T.CylinderGeometry(.018,.037,1,6),new T.MeshLambertMaterial({color:'#604629'}),trees.length);
  const leaf=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({flatShading:true}),trees.length*4);
  const ob=new T.Object3D();
  trees.forEach(({x,z,h,r,slim},i)=>{
    ob.position.set(x,h+.103,z); ob.scale.set(1,.27,1); ob.updateMatrix();
    wood.setMatrixAt(i,ob.matrix);
    for(let j=0;j<4;j++) {
      const radius=r*(slim?.69-.097*j:j?.66:.93);
      const dx=slim||!j?0:r*.49;
      ob.position.set(x+dx*cos(2.1*j),h+.185+r*(slim?1+j*.72:j?.42:1.08),z+dx*sin(2.1*j));
      ob.rotation.y=rng()*6; ob.scale.set(radius,slim?1.4*r:radius*1.16,radius);
      ob.updateMatrix(); leaf.setMatrixAt(4*i+j,ob.matrix);
      leaf.setColorAt(4*i+j,new T.Color(['#747236','#45572c','#888142','#69703a'][i%4]).multiplyScalar(.78+.4*rng()));
    }
  });
  wood.castShadow=leaf.castShadow=leaf.receiveShadow=true; scene.add(wood,leaf);
}
