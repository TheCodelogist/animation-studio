import * as T from 'three';
import { photoMaterial, roundBox } from 'kit/photo.js';

export const mat = (color, roughness=.42, metalness=0, extra={}) =>
  new T.MeshStandardMaterial({color, roughness, metalness, ...extra});
export function put(parent, obj, x=0,y=0,z=0,name='') {
  parent.add(obj); obj.position.set(x,y,z); obj.name=name; return obj;
}
export const group = (p,...args) => put(p,new T.Group(),...args);
export const box = (p,m,x,y,z,w,h,d,r=.008) => put(p,roundBox(w,h,d,m,r),x,y,z);
export function disc(p,m,x,y,z,r,d=.007) {
  const o=put(p,new T.Mesh(new T.CylinderGeometry(r,r,d,48).rotateX(Math.PI/2),m),x,y,z);
  o.castShadow=o.receiveShadow=true; return o;
}
export function rod(p,m,a,b,r) {
  const v=new T.Vector3(...a), w=new T.Vector3(...b).sub(v);
  const o=put(p,new T.Mesh(new T.CylinderGeometry(r,r,w.length(),16),m));
  o.position.copy(v).addScaledVector(w,.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),w.normalize());
  o.castShadow=o.receiveShadow=true; return o;
}
const ink=mat('#162831',.34,.36), gold=mat('#d99e56',.28,.66), chrome=mat('#e6edf1',.24,.8);
const lamp=mat('#fff1ce',.32,0,{emissive:'#ffcf8a',emissiveIntensity:3});
const coral=mat('#dd5943',.38,.16), cream=mat('#fff2d7'), ochre=mat('#edaa38');
function brushed() {
  const c=document.createElement('canvas'); c.width=512; c.height=1024;
  const g=c.getContext('2d'), grad=g.createLinearGradient(0,0,512,45);
  for(const [s,v] of [[0,159],[.14,210],[.35,234],[.74,156],[.95,192],[1,160]])
    grad.addColorStop(s,'rgb('+[v-10,v-3,v+2].join(',')+')');
  g.fillStyle=grad; g.fillRect(0,0,512,1024);
  let seed=43; const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<7400;i++){
    g.fillStyle=rand()>.47?'rgba(255,255,250,.066)':'rgba(45,54,62,.046)';
    g.fillRect(rand()*640-140,rand()*1024,rand()*156,.8);
  }
  const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=8;
  return mat('#ffffff',.39,.57,{map});
}

// Local +Z faces the passenger. The moving cap's origin is the fingertip contact.
function button(p,x,y,r,kind,name) {
  const socket=group(p,x,y,.014);
  disc(socket,chrome,0,0,.002,r*1.22,.011);
  disc(socket,ink,0,0,.008,r*1.12,.007);
  const glow=mat('#f5ebcc',.3,.14,{emissive:'#ffc046',emissiveIntensity:.12});
  const halo=put(socket,new T.Mesh(new T.TorusGeometry(r*1.01,r*.078,10,64),glow),0,0,.012);
  const cap=group(socket,0,0,.024,name);
  disc(cap,kind==='up'||kind==='open'?ink:chrome,0,0,-.007,r*.935,.013);
  function line(x1,y1,x2,y2,m=glow) {
    const bar=box(cap,m,(x1+x2)*r/2,(y1+y2)*r/2,0,Math.hypot(x2-x1,y2-y1)*r+.003,r*.115,.0018,.0008);
    bar.rotation.z=Math.atan2(y2-y1,x2-x1);
  }
  if(kind==='up') {
    line(-.5,-.04,0,.47); line(.5,-.04,0,.47); line(0,-.49,0,.45);
  } else if(kind==='open'||kind==='close') {
    const m=kind==='open'?glow:ink;
    line(0,-.48,0,.48,m);
    for(const s of [-1,1]) for(const v of [-1,1]) {
      const out=kind==='open';
      line(s*(out?.71:.16),0,s*(out?.26:.61),v*.39,m);
    }
  } else {
    for(let i=0;i<kind;i++) disc(cap,ink,(i%3-1)*r*.4,(.21-.42*Math.floor(i/3))*r,.002,r*.11,.002);
  }
  return {cap,press(amount,lit) {
    cap.position.z=.024-.007*amount;
    glow.emissiveIntensity=.14+lit*3.5;
    halo.scale.setScalar(1+.035*lit);
  }};
}

function plant(scene,x,z) {
  const p=group(scene,x,0,z);
  const pot=put(p,new T.Mesh(new T.CylinderGeometry(.246,.186,.46,48),cream),0,.23);
  pot.castShadow=true; pot.receiveShadow=true;
  rod(p,gold,[0,.025,0],[0,.072,0],.195);
  rod(p,ink,[0,.455,0],[0,.464,0],.228);
  const leaves=['#185c45','#449052','#277452','#679449'].map(c=>mat(c,.44,0,{side:T.DoubleSide}));
  for(let i=0;i<24;i++){
    const a=i*2.4, h=.48+(i%8)*.15, reach=.66-.25*h+.12*Math.sin(i*3);
    const dx=Math.cos(a)*reach,dz=Math.sin(a)*reach;
    const start=[dx*.29,.45+h*.52,dz*.29];
    rod(p,leaves[1],[dx*.12,.45,dz*.12],start,.005);
    const geo=new T.PlaneGeometry(1,1,4,14), v=geo.attributes.position;
    for(let j=0;j<v.count;j++){
      const u=v.getX(j)*2,t=.5+v.getY(j),w=Math.sin(Math.PI*t)**.75;
      v.setXYZ(j,dx*(.29+.95*t)-Math.sin(a)*u*w*.103,
        start[1]+h*(.42*t+.16*Math.sin(t*Math.PI))-.13*t*t+.032*w*Math.abs(u),
        dz*(.29+.95*t)+Math.cos(a)*u*w*.103);
    }
    geo.computeVertexNormals(); const l=put(p,new T.Mesh(geo,leaves[i%4])); l.castShadow=true;
  }
}

export async function elevator(scene) {
  const [plaster,tile,wood]=await Promise.all([
    photoMaterial('plaster',{color:'#47a9a2',repeat:[3,1.8]}),
    photoMaterial('tiles',{color:'#fff0d6',repeat:[8,6],roughness:.32}),
    photoMaterial('wood',{color:'#eeaf83',repeat:[.6,1.9]})
  ]);
  const steel=brushed(), walnut=mat('#522f25'), lining=mat('#2c4647');
  box(scene,tile,0,-.055,1,16,.11,13).castShadow=false;
  for(const s of [-1,1]) {
    box(scene,plaster,s*3.92,1.7,.092,6.08,3.4,.084);
    box(scene,walnut,s*3.92,.066,.146,6.08,.13,.034);
    box(scene,gold,s*3.92,.137,.149,6.08,.01,.031);
    box(scene,coral,s*.83,1.19,.07,.136,2.38,.224,.022);
    box(scene,gold,s*.896,1.18,.177,.012,2.36,.018);
    box(scene,chrome,s*.762,1.12,.089,.026,2.24,.125);
    // Car entrance returns and jambs
    box(scene,wood,s*1.17,1.39,-.11,.8,2.78,.074);
    box(scene,chrome,s*.774,1.12,-.105,.038,2.24,.099);
    box(scene,ink,s*1.58,1.39,-2, .07,2.78,4);
    for(let j=0;j<7;j++)box(scene,wood,s*1.54,1.36,-.41-.55*j,.042,2.72,.54);
    rod(scene,chrome,[s*1.429,.9,-.42],[s*1.429,.9,-3.69],.024);
    for(const z of [-.45,-1.9,-3.67])rod(scene,chrome,[s*1.43,.9,z],[s*1.53,.9,z],.013);
    box(scene,lamp,s*1.496,2.38,-1.99,.021,.048,3.7);
  }
  box(scene,plaster,0,2.89,.088,1.8,1.08,.085);
  box(scene,coral,0,2.319,.071,1.793,.156,.223,.022);
  box(scene,chrome,0,2.231,.089,1.54,.025,.13);
  const indicator=group(scene,0,2.316,.19);
  box(indicator,ink,0,0,0,.32,.104,.021,.01);
  const arrow=mat('#ffcb68',.25,0,{emissive:'#ffa126'});
  for(const s of [-1,1])box(indicator,arrow,s*.022,0,.013,.07,.013,.006).rotation.z=-s*.72;
  box(scene,steel,0,.004,0,1.58,.01,.25);
  for(let i=-2;i<=2;i++)box(scene,ink,0,.009,i*.043,1.56,.002,.01,.001);
  box(scene,lining,0,1.4,-3.956,3.2,2.8,.045);
  for(let i=-2;i<=2;i++)box(scene,wood,i*.61,1.35,-3.918,.599,2.7,.035);
  rod(scene,chrome,[-1.41,.9,-3.82],[1.41,.9,-3.82],.025);
  box(scene,lamp,0,2.38,-3.869,3,.055,.02);
  box(scene,cream,0,2.732,-2,3.16,.046,4).castShadow=false;
  box(scene,lamp,0,2.70,-2,2.55,.03,3.48).castShadow=false;
  // Opposite lobby wall, seen across the threshold. Geometric framed prints.
  box(scene,plaster,0,1.75,5.02,14,3.5,.12).rotation.y=Math.PI;
  box(scene,cream,0,.48,4.94,14,.96,.051);
  box(scene,gold,0,.96,4.9,14,.034,.054);
  for(const x of [-2.7,0,2.7]){
    const pic=group(scene,x,1.74,4.91); pic.rotation.y=Math.PI;
    box(pic,walnut,0,0,0,1.45,1.12,.054);
    box(pic,cream,0,0,.03,1.38,1.05,.02);
    disc(pic,ochre,-.25,.14,.045,.249);
    box(pic,coral,.163,-.18,.052,.823,.35,.01);
    box(pic,lining,-.23,-.31,.065,.73,.15,.012);
  }
  for(const x of [-6,6])box(scene,cream,x,1.7,2.5,.06,3.4,5.1).castShadow=false;
  box(scene,cream,0,3.21,2.5,13,.05,5.1).castShadow=false;
  for(const [x,z,s] of [[-2.12,.146,1],[2.12,.146,1],[-1.39,4.93,-1],[1.39,4.93,-1]]){
    const g=group(scene,x,1.8,z); if(s<0) g.rotation.y=Math.PI;
    box(g,gold,0,0,0,.124,.456,.052);
    rod(g,lamp,[0,-.181,.084],[0,.181,.084],.058);
    for(const y of [-.19,.19])rod(g,gold,[0,y-.015,.084],[0,y+.015,.084],.064);
    put(g,new T.PointLight('#ffbd6a',.46,1.48),0,0,.22);
  }
  for(const x of [1.86,3.05])box(scene,walnut,x,.21,.446,.081,.416,.434);
  box(scene,wood,2.45,.411,.44,1.78,.088,.51);
  box(scene,ochre,2.45,.504,.446,1.73,.128,.488,.054);
  box(scene,ochre,2.45,.754,.228,1.73,.411,.128,.054);
  plant(scene,3.98,.67); plant(scene,-2.78,.61); plant(scene,1.94,4.36);
  const hall=group(scene,-1.12,1.24,.163);
  box(hall,steel,0,0,0,.196,.35,.038,.018);
  const call=button(hall,0,0,.056,'up','callButton');
  const panel=group(scene,-1.044,1.32,-.167); panel.rotation.y=Math.PI;
  box(panel,steel,0,0,0,.352,.944,.043,.02);
  box(panel,ink,0,.352,.021,.239,.113,.015);
  for(const s of [-1,1])box(panel,arrow,s*.022,.352,.031,.069,.013,.006).rotation.z=-s*.72;
  for(let i=0;i<6;i++)button(panel,(i%2?1:-1)*.075,.052+Math.floor(i/2)*.098,.034,i+1);
  const open=button(panel,-.074,-.106,.052,'open','openButton');
  button(panel,.074,-.106,.052,'close');
  box(panel,ink,0,-.219,.024,.262,.003,.003);
  for(let j=-3;j<=3;j++)box(panel,ink,0,-.33+j*.017,.023,.146,.006,.004);
  const doors=[1,-1].map(s=>{
    const g=group(scene,0,0,0,s>0?'senderDoor':'receiverDoor');
    box(g,steel,s*.432,1.117,0,.788,2.206,.081,.006);
    box(g,chrome,s*.045,1.117,0,.014,2.205,.092,.004);
    box(g,ink,s*.019,1.117,0,.038,2.206,.108,.005);
    box(g,lining,s*.005,1.117,-.055,.009,2.2,.007,.002);
    return g;
  });
  const head=group(scene);
  box(head,steel,0,2.461,-.104,1.55,.474,.096);
  box(head,ink,0,2.243,-.123,1.53,.028,.069);
  return {doors,call,open,arrow,head,steel};
}
