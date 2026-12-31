import * as T from 'three';

export const cyan='#72E6FF', gold='#FFAA42', red='#FF3752', white='#F4F4EC', ink='#0A1420', steel='#90A4AF';
export const mix=(a,b,k)=>a+(b-a)*k;
export function ease(a,b,f){
  const u=Math.min(1,Math.max(0,(f-a)/(b-a)));
  return u*u*(3-2*u);
}
export function randomStream(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function group(parent,x=0,y=0,z=0){
  const o=new T.Group();
  parent.add(o);o.position.set(x,y,z);return o;
}
export const matte=(color,roughness=.73,metalness=.06)=>new T.MeshStandardMaterial({color,roughness,metalness});
export const bright=color=>new T.MeshBasicMaterial({color,toneMapped:false});
export function mesh(parent,geo,m,x=0,y=0,z=0){
  const o=new T.Mesh(geo,m);
  o.castShadow=o.receiveShadow=!!m.isMeshStandardMaterial && !m.transparent;
  o.position.set(x,y,z);parent.add(o);return o;
}
const slab=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,32,20), plane=new T.PlaneGeometry();
export function ball(p,m,x,y,z,w,h,d){
  const o=mesh(p,sphere,m,x,y,z);o.scale.set(w,h,d);return o;
}
export function box(p,m,x,y,z,w,h,d){
  const o=mesh(p,slab,m,x,y,z);o.scale.set(w,h,d);return o;
}
export function texture(w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
export function flat(p,map,x,y,z,w,d,color=white,opacity=1,order=1,add=false){
  const m=new T.MeshBasicMaterial({map,color,transparent:true,opacity,depthWrite:false,
    blending:add?T.AdditiveBlending:T.NormalBlending});
  const o=mesh(p,plane,m,x,y,z);
  o.rotation.x=-Math.PI/2;o.scale.set(w,d,1);o.renderOrder=order;return o;
}
let soft;
export function pool(p,x,z,w,d,color='#020812',opacity=.95,add=false,order=1){
  if(!soft)soft=texture(128,128,g=>{
    const r=g.createRadialGradient(64,64,0,64,64,64);
    [1,.81,.39,.128,.023,0].forEach((a,i)=>r.addColorStop(i/5,'rgba(255,255,255,'+a+')'));
    g.fillStyle=r;g.fillRect(0,0,128,128);
  });
  return flat(p,soft,x,.001,z,w,d,color,opacity,order,add);
}

export function hall(scene){
  const rng=randomStream(452), room=group(scene), ceiling=group(room);
  scene.background=new T.Color(ink);
  scene.fog=new T.FogExp2(ink,.129);
  const coal=matte('#101b26'), iron=matte('#304552',.47,.38), alloy=matte(steel,.4,.42);
  const tile=matte('#475d6a'), pale=matte('#a6b5bc'), black=matte('#060f17');
  const ice=bright('#c2f6ff'), ruby=bright(red);
  const batches=new Map(), jig=new T.Object3D();
  const cylinder=new T.CylinderGeometry(1,1,1,20);
  function part(m,x,y,z,w,h,d,geo=slab,rx=0,rz=0,p=room){
    const k=[m.id,geo.id,p.id].join('/');
    if(!batches.has(k))batches.set(k,{m,geo,p,transforms:[]});
    jig.position.set(x,y,z);jig.scale.set(w,h,d);jig.rotation.set(rx,0,rz);jig.updateMatrix();
    batches.get(k).transforms.push(jig.matrix.clone());
  }
  const rivet=(x,y,z,r=.009,m=alloy)=>part(m,x,y,z,r,.012,r,cylinder,Math.PI/2);
  const tube=(x,y,z,r,l,m=alloy)=>part(m,x,y,z,r,l,r,cylinder,0,Math.PI/2);
  // Matte ceramic with aggregate, expansion joints, edge wear and recessed drains.
  const map=texture(1024,1024,(g,w,h)=>{
    g.fillStyle='#3f5360';g.fillRect(0,0,w,h);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=i*256,y=j*256;
      g.fillStyle='rgba(160,192,204,'+rng()*.105+')';g.fillRect(x,y,256,256);
      g.strokeStyle='#233542';g.lineWidth=2;g.strokeRect(x,y,256,256);
      g.strokeStyle='#69808b';g.lineWidth=1;g.strokeRect(x+2,y+2,252,252);
    }
    for(let i=0;i<130000;i++){
      g.fillStyle=rng()>.52?'#c1d3d924':'#0a142035';
      g.fillRect(w*rng(),h*rng(),rng()*2.6,1.6*rng());
    }
    for(let i=0;i<800;i++){
      const x=rng()*w,y=rng()*h;
      g.strokeStyle='#ddefff15';g.beginPath();g.moveTo(x,y);g.lineTo(x+rng()*50,y-rng()*9);g.stroke();
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(10,3);map.offset.set(.17,.12);
  const floorMat=matte('#b6c2ca',.76,.13);
  floorMat.map=map;floorMat.bumpMap=map;floorMat.bumpScale=.003;
  const floor=mesh(room,new T.PlaneGeometry(20.8,6.24),floorMat,1,0,0);
  floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  for(const s of [-1,1]){
    part(black,1,.0004,s*1.08,20,.001,.087);
    part(alloy,1,.0007,s*1.01,20,.001,.009);
    part(iron,1,.0007,s*.96,20,.001,.023);
    for(let i=-210;i<260;i++)part(iron,i*.04,.001,s*1.08,.023,.002,.082);
    for(let i=-66;i<75;i++)part(i%5?tile:pale,i*.128,.0008,s*.9,.005,.001,i%5?.021:.055);
  }
  part(coal,1,1.59,-1.68,20.8,3.18,.15);
  part(coal,10,1.59,0,.18,3.18,6);
  // Close the camera side of the set for the low view down the hall.
  const returnWall=group(room);
  part(coal,4.5,1.59,1.68,11.2,3.18,.15,slab,0,0,returnWall);
  part(iron,4.5,.11,1.54,11.2,.22,.12,slab,0,0,returnWall);
  part(alloy,4.5,.204,1.465,11.2,.012,.021,slab,0,0,returnWall);
  for(let i=0;i<=10;i++){
    part(tile,i,1.62,1.584,.993,2.77,.036,slab,0,0,returnWall);
    if(i%3===0)part(iron,i,1.55,1.49,.14,3.1,.2,slab,0,0,returnWall);
  }
  part(coal,1,3.19,0,20.8,.16,5,slab,0,0,ceiling);
  part(iron,1,.11,-1.54,20,.22,.12);
  part(alloy,1,.204,-1.465,20,.012,.021);
  for(let i=-8;i<=9;i++){
    part(tile,i,1.62,-1.584,.993,2.77,.036);
    for(const x of [i-.456,i+.456])for(const y of [.29,2.83])rivet(x,y,-1.56);
  }
  for(const y of [2.62,2.73,2.87])tube(.5,y,-1.42,.032,19,iron);
  for(let i=-3;i<=3;i++){
    const x=i*3+.19;
    part(coal,x,1.55,-1.45,.147,3.1,.2);part(iron,x,1.52,-1.34,.11,3,.04);
    part(alloy,x+.054,1.6,-1.316,.009,2.85,.012);
    for(const y of [.16,.6,2.4,2.9])rivet(x,y,-1.315,.016);
    part(black,x,3,0,.25,.18,4,slab,0,0,ceiling);
    part(iron,x,2.915,0,.24,.03,1.78,slab,0,0,ceiling);
    part(ice,x,2.894,0,.163,.013,1.61,slab,0,0,ceiling);
    part(ice,x,1.74,-1.304,.019,1.1,.01);
    pool(room,x,0,3.75,3.4,'#8adfff',.105,true,0);
  }
  // Repeating steel locker banks. The little escutcheons sit proud of the doors.
  const panels=['#435968','#364b59','#506775'].map(c=>matte(c,.57,.28));
  for(const start of [-5.56,-2.57,3.5,6.51]){
    part(black,start+1.19,1.29,-1.45,2.48,2.15,.2);
    for(let i=0;i<6;i++)for(let j=0;j<2;j++){
      const x=start+.196+i*.398,y=.763+j*1.05;
      part(panels[Math.floor(rng()*3)],x,y,-1.345,.391,1.037,.042);
      part(iron,x,y+.377,-1.316,.124,.05,.02);
      part(pale,x,y+.377,-1.305,.1,.03,.005);
      for(let k=0;k<4;k++)part(coal,x,y+.22+.028*k,-1.322,.198,.009,.012);
      part(iron,x-.112,y-.049,-1.32,.065,.18,.02);
      rivet(x-.112,y-.083,-1.298,.024,black);rivet(x-.112,y-.083,-1.29,.015,alloy);
      part(alloy,x-.112,y,-1.294,.04,.018,.035);
      for(const h of [-.39,.39])part(alloy,x+.187,y+h,-1.315,.02,.094,.02);
    }
    pool(room,start+1.19,-1.29,3.9,1.06,'#01060b',.86);
  }
  // Glazed side exit and the light spilling over the sill.
  const door=2.36;
  part(black,door,1.23,-1.473,1.44,2.46,.155);
  part(iron,door,1.164,-1.377,1.235,2.32,.057);
  for(const s of [-1,1]){
    part(alloy,door+s*.643,1.2,-1.36,.06,2.4,.137);
    part(ice,door+s*.604,1.147,-1.34,.012,2.293,.01);
    for(let i=0;i<6;i++)rivet(door+s*.64,.14+.408*i,-1.283,.012);
  }
  part(black,door,1.525,-1.34,.62,.81,.041);
  part(alloy,door,1.525,-1.31,.573,.767,.024);
  part(bright('#81bbd1'),door,1.526,-1.29,.536,.731,.019);
  for(let i=-3;i<=3;i++)part(iron,door,1.526+i*.092,-1.27,.55,.014,.022);
  part(alloy,door,.916,-1.265,.95,.062,.058);
  part(ice,door,.033,-1.291,1.2,.034,.03);
  part(ruby,door,2.401,-1.34,.194,.029,.02);
  pool(room,door,-1.238,2,1.46,cyan,.27,true);
  const spill=texture(512,384,g=>{
    const light=g.createLinearGradient(0,0,0,384);
    light.addColorStop(0,'#ffffffc0');light.addColorStop(.24,'#ffffff63');light.addColorStop(1,'#ffffff00');
    g.fillStyle=light;g.filter='blur(7px)';g.beginPath();
    g.moveTo(175,-12);g.lineTo(493,-12);g.lineTo(394,384);g.lineTo(0,384);g.fill();
  });
  flat(room,spill,door-.274,.003,-.746,1.91,1.18,cyan,.42,1,true);
  for(const sign of [-1,1]){
    part(alloy,door+sign*.59,.002,-1.187,.019,.004,.199);
    for(let j=0;j<3;j++)part(ice,door+sign*(.516-.054*j),.002,-1.162,.023,.004,.018);
  }
  // Slatted pool bench and far return.
  for(let i=0;i<5;i++)part(i%2?tile:alloy,5.17,.43,-.71-i*.088,1.74,.042,.078);
  for(const x of [4.55,5.79]){
    part(iron,x,.386,-.89,.063,.055,.46);
    for(const z of [-.708,-1.05])part(iron,x,.188,z,.057,.38,.057);
  }
  pool(room,5.17,-.88,2.64,.95);
  part(iron,6.47,1.55,-.94,.32,3.1,1.04);
  part(ice,6.292,1.51,-.458,.022,2.68,.019);
  for(let i=-3;i<=3;i++){
    part(tile,9.88,1.55,i*.57,.096,3,.56);
    part(ice,9.82,1.6,i*.57,.009,2.25,.024);
  }
  for(const {m,geo,p,transforms} of batches.values()){
    const obj=new T.InstancedMesh(geo,m,transforms.length);
    transforms.forEach((v,i)=>obj.setMatrixAt(i,v));
    obj.receiveShadow=obj.castShadow=!!m.isMeshStandardMaterial;p.add(obj);
  }
  const light=(color,n,x,y,z,d)=>{
    const l=new T.PointLight(color,n,d,2);room.add(l);l.position.set(x,y,z);return l;
  };
  light('#9bdcff',6,2.34,1.96,-.97,3.5);
  light('#abeaff',10,5.72,2.53,.23,4.4);
  light('#a5cbdd',8,-3,2.53,-.2,4.7);
  const spot=new T.SpotLight('#c4e9ff',19,5.1,.56,.8,2);
  room.add(spot,spot.target);spot.position.set(-.5,2.82,.74);
  const rim=light('#72dfff',3.4,-.74,1.92,-.98,3.5);
  const action=light(cyan,.018,0,.18,0,.54);
  return {ceiling,returnWall,spot,rim,action};
}
