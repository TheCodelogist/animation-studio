import * as T from 'three';
import {ease,cyan,red,gold,white} from './env.js';

const pad=n=>String(n).padStart(2,'0');
export function display(canvas,W,H){
  const g=canvas.getContext('2d');
  function type(str,x,y,size,color,align='left',spacing=3){
    g.font='600 '+size+'px "SFMono-Regular",Menlo,Consolas,monospace';
    g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
    g.letterSpacing=spacing+'px';g.shadowColor='#030810';g.shadowBlur=7;
    g.fillText(str,x,y);g.shadowBlur=0;
  }
  function dot(x,y,r,c){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();
  }
  function path(pts,color,w){
    g.strokeStyle=color;g.lineWidth=w;g.beginPath();
    pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
  }
  function sample(f){
    const k=ease(476,489,f)*(1-ease(527,540,f));
    if(!k)return;
    g.save();g.globalAlpha=k;
    const x=111,y=197;
    type('24 / 24',x,y,53,white,'left',2);
    for(let i=0;i<24;i++){
      const u=x+11+(i%12)*34,v=y+88+Math.floor(i/12)*66;
      const a=ease(486+i*.35,490+i*.35,f);
      const hit=ease(505+i*.17,509+i*.17,f);
      g.globalAlpha=k*a;
      g.fillStyle='#aecad7';g.beginPath();g.moveTo(u-5,v-4);
      g.bezierCurveTo(u-4,v-16,u-17,v-30,u-1,v-31);
      g.bezierCurveTo(u+20,v-28,u+1,v-15,u+5,v-6);
      g.bezierCurveTo(u+9,v+8,u-7,v+7,u-5,v-4);g.fill();
      for(let j=0;j<5;j++)dot(u-8+j*4.2,v-34-(4-j)*.8,2.4-j*.21,white);
      g.globalAlpha=k*hit;g.shadowColor=gold;g.shadowBlur=11;
      dot(u,v,6.2,gold);g.shadowBlur=0;
    }
    g.restore();
  }
  return function draw(f,camera,view){
    g.save();g.scale(W/1920,H/1080);
    const vignette=g.createRadialGradient(960,498,232,960,489,1120);
    vignette.addColorStop(0,'#02081100');vignette.addColorStop(.65,'#02081126');
    vignette.addColorStop(1,'#020811bf');g.fillStyle=vignette;g.fillRect(0,0,1920,1080);
    const band=g.createLinearGradient(0,0,0,1080);
    band.addColorStop(0,'#030910ba');band.addColorStop(.2,'#03091000');
    band.addColorStop(.77,'#03091000');band.addColorStop(1,'#020611c9');
    g.fillStyle=band;g.fillRect(0,0,1920,1080);
    const sec=Math.floor(f/30);
    dot(1578,90,6,red);
    type('00:'+pad(Math.floor(sec/60))+':'+pad(sec%60)+':'+pad(Math.floor(f)%30),1816,91,25,white,'right',2);
    const [chapter,label]=view==='intro' || view==='bench'?['01','']:
      view==='path'?(f<180?['02','TOES']:f<250?['03','OUTWARD']:['04','HEEL']):
      view==='back'?['05','BACKWARD']:view==='forward'?(f<538?['06',f<497?'':'HEEL']:['07','TOES']):
      view==='direction'?['08','TOES']:['09','?'];
    type(chapter,104,91,25,red);
    if(label)type('/   '+label,170,91,25,white);
    else for(let i=0;i<9;i++)path([[178+i*10,91-(i%4?4:9)],[178+i*10,91+(i%4?4:9)]],'#92adbb',2);
    const project=(x,y,z)=>{
      const p=new T.Vector3(x,y,z).project(camera);return [960+p.x*960,540-p.y*540];
    };
    if(view==='forward')sample(f);
    if(view==='back'||view==='forward'){
      const back=view==='back',off=f>=538;
      const alpha=back?ease(393,400,f)*(1-ease(414,424,f)):off?
        ease(542,552,f)*(1-ease(578,587,f)):ease(506,513,f)*(1-ease(529,537,f));
      if(alpha>.001){
        g.save();g.globalAlpha=alpha;
        const [x,y]=project(back||off?.205:-.008,.015,.125);
        const c=back||off?cyan:gold;
        const a=x-112,b=Math.min(962,y+104);
        path([[x-12,y],[a,b],[a-122,b]],c,2.4);
        dot(x,y,6,c);type(back||off?'TOES':'HEEL',a-9,b-27,30,white,'right',5);
        g.restore();
      }
    }
    if(view==='return'){
      const a=ease(698,718,f),[x,y]=project(.115,.006,-.15);
      const xx=Math.min(1670,x+326),yy=y-147;
      g.save();g.globalAlpha=a;path([[x+89,y-12],[xx-67,yy],[xx-20,yy]],'#cee9f6',2);
      type('?',xx,yy,65,white);g.restore();
    }
    g.restore();
  };
}
