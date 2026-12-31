import * as T from 'three';
import {group,oval,put,glow,texture,letters,ink,line,ease,random} from './detail.js';
import {materials,astronomer} from './astronomer.js';
import {sketch} from './sketch.js';
import {halo} from './halo.js';

const PI=Math.PI;
function panorama(c,w,h){
  const rand=random(807);
  c.fillStyle='#090519';c.fillRect(0,0,w,h);
  for(let i=0;i<163;i++){
    let x=rand()*w,y=h*.68-x*.147+(rand()-.5)*h*.47,r=rand()*510+41;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,i%2?'#56245e28':'#3865fc17');g.addColorStop(1,'#09051900');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  for(let i=0;i<5500;i++){
    const x=w*rand(),y=h*rand(),r=.33+rand()**7*2.48;
    c.fillStyle=i%9?'#8eebff':'#fffdeb';c.globalAlpha=.22+.78*rand();
    if(r>2.32){
      c.shadowBlur=14;c.shadowColor='#3865fc';
      c.fillRect(x-.66,y-4*r,1.3,8*r);c.fillRect(x-3*r,y-.66,6*r,1.3);
    }
    c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();c.shadowBlur=0;
  }
  c.globalAlpha=1;
}

function dome(parent,m){
  const g=group(parent,'observatory');
  const iron=m.surface(0x24213f,.25),steel=m.surface(0x474766,.4);
  const box=(p,s,z=iron)=>put(g,new T.BoxGeometry(...s),z,p);
  put(g,new T.PlaneGeometry(34,19),
    new T.MeshBasicMaterial({map:texture(3840,2160,panorama)}),[0,0,-12]);
  for(const [r,thickness,mat] of [[11,.42,iron],[10.55,.045,steel],[10.46,.017,ink(0x3865fc)],[9.93,.048,iron]]){
    put(g,new T.TorusGeometry(r,thickness,18,124,PI),mat,[0,-4.14,-6]);
  }
  for(let i=0;i<=92;i++){
    const a=PI*i/92,r=10.12;
    const tick=box([r*Math.cos(a),r*Math.sin(a)-4.14,-5.96],[i%5?.026:.042,i%5?.12:.24,.02],i%5?steel:m.seam);
    tick.rotation.z=a-PI/2;
  }
  for(const s of [-1,1]){
    line(g,iron,[[s*8.5,-2,-5.74],[s*7.67,1.4,-5.68],[s*5.34,5.036,-5.67],[s*1.6,7.01,-5.7]],.153);
    line(g,steel,[[s*8.3,-2,-5.74],[s*7.47,1.4,-5.68],[s*5.14,5.036,-5.67]],.025);
  }
  for(let j=0;j<3;j++)box([0,-1.84-j*.31,-5.45],[28,.166,1.79],j===1?steel:iron);
  box([0,-3.17,.6],[26,.48,9]);
  box([0,-2.92,.6],[26,.024,9],m.surface(0x39234e,.18));
  for(let j=0;j<46;j++){
    const x=.345*j-7.91;
    box([x,-1.543,-4.57],[.16,.092,.077],j%7?steel:j%2?m.ice:ink(0xff1015));
  }
  const scope=group(g,'telescope',5.83,-.64,-1.68);
  for(const angle of [-.38,0,.38]){
    line(scope,iron,[[0,0,0],[angle*1.22,-1,.1],[angle*3,-2.46,.24]],.066);
    line(scope,steel,[[0,.071,.02],[angle*1.22,-1,.12]],.079);
  }
  const barrel=group(scope,'tube');
  barrel.rotation.set(.08,-.34,-1.049);
  for(const [y,r,l,mat] of [[.48,.32,1.89,iron],[1.43,.395,.544,steel],[1.71,.42,.062,m.gold],
    [1.18,.352,.076,m.gold],[.01,.351,.36,steel],[-.47,.319,.1,m.gold],[-.63,.192,.272,iron],
    [-.912,.103,.39,steel],[-1.13,.146,.07,m.night]]){
    put(barrel,new T.CylinderGeometry(r,r,l,44),mat,[0,y,0]);
  }
  oval(scope,iron,[0,0,.195],[.316,.316,.166]);
  oval(scope,m.gold,[0,0,.314],[.153,.153,.073]);
  const console=group(g,'console',4.954,-2.798,1.47);
  console.rotation.x=.28;
  put(console,new T.BoxGeometry(2.78,.201,1.4),iron);
  for(let j=0;j<4;j++){
    for(let k=0;k<6;k++){
      const color=[0x3865fc,0x8eebff,0xff1015,0xffbf52][(j+k)%4];
      put(console,new T.BoxGeometry(.156,.04,.106),j===0||j+k===4?ink(color):steel,[.258*k-1.098,.113,j*.254-.392]);
    }
  }
  for(let j=0;j<2;j++){
    const x=.601+.451*j;
    put(console,new T.CylinderGeometry(.174,.205,.161,32),steel,[x,.18,0]);
    put(console,new T.TorusGeometry(.164,.012,6,44),m.ice,[x,.265,0]).rotation.x=PI/2;
  }
}

export function buildDesk(parent){
  const m=materials();
  dome(parent,m);
  const projection=halo(parent,true);
  projection.mesh.position.set(2.34,1.417,-1.46);
  projection.mesh.scale.set(10.89,6.21,1);
  const girl=astronomer(parent,m);
  const draw=sketch(parent,m);
  const label=letters(parent,'nameplate','GRAVITATIONAL LENSING',.044);
  const glint=glow(parent,0x8eebff,1.74,[3.477,2.13,-1.3]);
  return (t,cam)=>{
    const look=ease(1.73,2.54,t)-ease(2.78,3.46,t);
    const appear=ease(20.49,21.39,t);
    girl(t,draw(t));
    const drift=.034*Math.sin(1.34*t);
    projection.mesh.position.y=1.417+drift;
    projection.mesh.quaternion.copy(cam.quaternion);
    projection.update(t,17,.136+drift*.29,.155*t,1,.21+.54*look+.53*appear,15.04,10.89/6.21);
    label(cam,.267,.396-.009*(1-appear),appear);
    glint.material.opacity=.25*look+.37*appear;
  };
}
