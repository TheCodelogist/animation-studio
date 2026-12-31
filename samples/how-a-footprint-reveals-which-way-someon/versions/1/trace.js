import * as T from 'three';
import {group,flat,texture,ease,pool,cyan,gold,white,red,randomStream} from './env.js';
import {digits} from './figures.js';
export const step=.415;
const turn=.465;
const full=Math.PI*2;
const wet=new Map();
function makePrint(channel,side){
  const key=channel+side;
  if(wet.has(key))return wet.get(key);
  const map=texture(1024,640,g=>{
    const rng=randomStream(713);
    g.translate(215,320);g.scale(3000,-side*3000);
    function contour(toe){
      g.beginPath();
      if(toe){
        const [x,y,w,d]=toe;
        g.ellipse(x,y,w*.83,d*.96,.15,0,full);
      }else{
        g.moveTo(-.038,-.001);
        g.bezierCurveTo(-.037,-.046,.018,-.035,.052,-.036);
        g.bezierCurveTo(.092,-.039,.12,-.064,.148,-.054);
        g.bezierCurveTo(.167,-.046,.186,.036,.16,.05);
        g.bezierCurveTo(.137,.065,.11,.042,.098,.022);
        g.bezierCurveTo(.079,-.009,.057,-.012,.034,.019);
        g.bezierCurveTo(.01,.052,-.039,.035,-.038,-.001);
        g.closePath();
      }
    }
    for(const toe of [null,...digits]){
      if(channel==='toes'&&!toe)continue;
      contour(toe);
      if(channel==='wet'){
        const r=g.createLinearGradient(0,-.052,0,.056);
        ['#6493a6','#19344a','#426b7e','#203b4e','#91c3d2'].forEach((c,i)=>r.addColorStop(i/4,c));
        g.fillStyle=r;g.fill();g.save();g.clip();
        for(let i=0;i<(toe?80:900);i++){
          g.fillStyle=rng()<.7?'#091a2955':'#acf3ff89';
          g.beginPath();g.ellipse((toe?toe[0]:.066)+(rng()-.5)*(toe?.048:.216),
            (toe?toe[1]:0)+(rng()-.5)*(toe?.031:.115),rng()*.002,.00032,0,0,full);g.fill();
        }
        g.restore();contour(toe);g.lineWidth=.00155;g.strokeStyle='#bff6ff';g.stroke();
        g.lineWidth=.00053;g.strokeStyle='#ffffff';g.stroke();
      }else{
        g.fillStyle=channel==='toes'?'#ffffff95':'#ffffff20';g.fill();
        g.lineWidth=channel==='toes'?.003:.0024;g.strokeStyle='white';g.shadowBlur=14;g.shadowColor='white';
        g.stroke();g.shadowBlur=0;
      }
    }
    if(channel==='wet')for(let i=0;i<135;i++){
      g.fillStyle=i%3?'#94def0ac':'#0d2033';
      g.beginPath();g.arc(rng()*.269-.041,(rng()-.5)*.143,.00021+.00113*rng()**3,0,full);g.fill();
    }
  });
  wet.set(key,map);return map;
}
function discMap(){
  return texture(192,192,g=>{
    g.strokeStyle=g.fillStyle='#fff';g.lineWidth=5;
    g.beginPath();g.arc(96,96,85,0,full);g.stroke();g.beginPath();g.arc(96,96,41,0,full);g.fill();
  });
}
const arrowMap=()=>texture(256,256,g=>{
  g.strokeStyle='white';g.lineWidth=25;g.lineJoin=g.lineCap='round';
  g.beginPath();g.moveTo(35,21);g.lineTo(212,128);g.lineTo(35,235);g.stroke();
});
function beam(parent,color,w,name,head=true){
  const root=group(parent);root.name=name;
  const line=flat(root,null,0,.006,0,1,w,color,1,7);
  const glow=flat(root,texture(4,128,g=>{
    const r=g.createLinearGradient(0,0,0,128);
    for(const [a,v] of [[0,0],[.4,.36],[.5,.6],[.6,.36],[1,0]])r.addColorStop(a,'rgba(255,255,255,'+v+')');
    g.fillStyle=r;g.fillRect(0,0,4,128);
  }),0,.005,0,1,w*6,color,1,6,true);
  const tip=flat(root,arrowMap(),0,.0065,0,w*6,w*7,color,1,8);
  return (x,z,angle,length,k)=>{
    root.visible=k>.001&&length>.001;if(!root.visible)return;
    root.position.set(x,0,z);root.rotation.y=angle;
    tip.visible=head;tip.position.x=length-w*2;tip.material.opacity=k;
    line.scale.x=glow.scale.x=Math.max(.001,length-(head?w:0));
    line.position.x=glow.position.x=line.scale.x/2;
    line.material.opacity=k;glow.material.opacity=k*.62;
  };
}
export function trace(parent){
  const disc=discMap();
  const prints=Array.from({length:11},(_,j)=>{
    const i=j-2,s=i%2?1:-1;
    const p=group(parent,i*step,0,.092*s);p.rotation.y=-s*(i===0?turn:.315);
    p.name=i===0?'witness':'mark'+j;
    const layer=(channel,color,order)=>flat(p,makePrint(channel,s),.099,.002+order*.0002,0,1024/3000,640/3000,color,1,order);
    const base=layer('wet','#ffffff',3),edge=layer('edge',cyan,4),toes=layer('toes',cyan,5);
    const aura=pool(p,.096,0,.45,.249,cyan,.13,true,2);
    const tip=pool(p,.2,0,.16,.2,cyan,.42,true,4);
    const dot=flat(p,disc,0,.008,0,.059,.059,gold,1,9);
    const bloom=pool(p,0,0,.251,.251,gold,.47,true,8);
    if(i===0){dot.name='firstHeel';toes.name='toeOutline';}
    return {p,i,s,base,edge,toes,aura,tip,dot,bloom};
  });
  const naive=beam(parent,white,.0046,'axis');
  const out=prints.map(({i})=>beam(parent,cyan,.008,'splay'+(i+2)));
  const connect=beam(parent,white,.008,'heelLine',false);
  const likely=beam(parent,cyan,.013,'onward'),other=beam(parent,red,.01,'opposite');
  const runner=pool(parent,0,-.092,.29,.29,gold,.52,true,9);
  runner.name='tracer';
  const point=flat(parent,disc,0,.009,-.092,.066,.066,white,1,10);
  const closing=beam(parent,white,.0038,'questionLine');
  return (f,view)=>{
    const overhead=view==='path', verdict=view==='direction',end=view==='return';
    const line=ease(265,307,f), now=line*2.78;
    const sweep=ease(594,622,f);
    prints.forEach(({p,i,s,base,edge,toes,aura,tip,dot,bloom},j)=>{
      const main=i===0;
      let k=main?1:0;
      if(view==='intro')k=main?1:(i>0&&i<4?.59:0);
      if(overhead)k=main?1:ease(174+Math.abs(i)*5,194+Math.abs(i)*5,f);
      if(verdict)k=1;
      p.visible=k>.005;
      if(!p.visible)return;
      const lit=overhead?ease(124,136,f)*(1-ease(179,196,f))+.7*ease(193,207,f)*(1-ease(240,262,f)):
        verdict?ease(589+2*j,600+2*j,f):end?.46+.54*ease(684,699,f):ease(15,34,f);
      const hit=overhead?ease(257+i*6,268+i*6,f):verdict?.83:0;
      const heel=(s<0&&i>=0&&i<=6)?hit:0;
      base.material.opacity=k;edge.material.opacity=k*(main?.72:.48);
      toes.material.opacity=lit*k;tip.material.opacity=lit*k*.31;
      aura.material.opacity=(.094+.09*lit)*k;
      dot.material.opacity=heel;bloom.material.opacity=.6*heel;
      dot.scale.setScalar(.092*(1+.44*ease(0,.68,heel)*(1-ease(.68,1,heel))));
      out[j](p.position.x,p.position.z,p.rotation.y,.33*ease(192,212,f),
        overhead?ease(193,207,f)*(1-ease(229,249,f)):0);
    });
    naive(0,-.092,turn,.539*ease(135,162,f),overhead?1-ease(180,196,f):0);
    connect(0,-.092,0,verdict?2.87:now,overhead||verdict?1:0);
    runner.visible=overhead&&f>=265&&f<318;
    runner.position.x=now;runner.material.opacity=.73*(1-ease(307,317,f));
    point.visible=runner.visible;point.position.x=now;
    point.material.opacity=ease(267,275,f)*(1-ease(307,317,f));
    likely(1.16,-.092,0,.36+1.37*ease(618,652,f),verdict?ease(603,615,f):0);
    other(1.16,-.092,Math.PI,.97,verdict?ease(603,614,f)*(1-ease(619,632,f)):0);
    closing(0,-.092,turn,.318*ease(681,695,f),end?.83*(1-ease(699,714,f)):0);
  };
}

// Pressure glints are anchored to the floor, independent of the raised leg.
export function contact(parent){
  const skin=flat(parent,makePrint('wet',1),.099,.002,.092,1024/3000,640/3000,white,1,3);
  const toe=flat(parent,makePrint('toes',1),.099,.004,.092,1024/3000,640/3000,cyan,1,4);
  const glow=pool(parent,0,.092,.28,.34,cyan,.7,true,5);
  const contactRing=flat(parent,discMap(),0,.005,.092,.104,.104,cyan,1,6);
  contactRing.name='pressure';
  return (back,f)=>{
    const first=back?397:509;
    const on=ease(first-1,first+2,f);
    const roll=ease(526,546,f),at=back?.206:.199*roll;
    const tint=new T.Color(back?cyan:gold).lerp(new T.Color(cyan),roll);
    contactRing.position.x=glow.position.x=at;
    contactRing.material.color.copy(tint);glow.material.color.copy(tint);
    contactRing.material.opacity=on*(1-ease(first+12,first+27,f))*.94;
    contactRing.scale.setScalar(.058+.187*ease(first,first+26,f));
    skin.material.opacity=(back?ease(408,421,f):ease(520,542,f))*.93;
    toe.material.opacity=back?on:ease(539,550,f);
    glow.material.opacity=on*(.85-.48*ease(567,581,f));
    return {at,tint,on};
  };
}
