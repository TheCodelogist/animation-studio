import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {PI,abs,sin,cos,ease,mix,unit,group,mesh,grid,mat} from './env.js';
import {end,seat,W,thickness} from './anatomy.js';

// Long rectangular studio lights reflected in the polished steel.
function studio(){
  const w=256,h=128,data=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h;
    const strip=(u>.025&&u<.115)||(u>.45&&u<.52)||(u>.72&&u<.79);
    const c=(v>.67&&v<.82)||(strip&&v>.22&&v<.93)?255:
      v>.49&&v<.54?165:v<.36?45:12+16*(1+sin(8*PI*u));
    data.set([c*.81,c*.934,c,255],(x+y*w)*4);
  }
  const map=new T.DataTexture(data,w,h);
  map.mapping=T.EquirectangularReflectionMapping;
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export function clippers(scene){
  const rig=group(scene,'clippers');
  const envMap=studio();
  const steel=mat(0xe5edf3,.18,{metalness:.86,envMap,envMapIntensity:1.48,side:T.DoubleSide});
  const bevel=mat(0xfff8ee,.235,{metalness:.66,envMap,envMapIntensity:1.64,side:T.DoubleSide});
  const satin=mat(0x8098a5,.35,{metalness:.76,envMap,envMapIntensity:1.1,side:T.DoubleSide});
  const recess=mat(0x223c48,.31,{metalness:.53,envMap});
  const block=(obj,m,x,y,z,l,h,w,r=.038)=>mesh(obj,new RoundedBoxGeometry(l,h,w,3,r),m,x,y,z);
  const pin=(obj,m,x,y,r,h)=>mesh(obj,new T.CylinderGeometry(r,r,h,48),m,x,y,0);
  const shaft=.96;
  pin(rig,satin,shaft,0,.161,1.46);
  pin(rig,steel,shaft,-.725,.206,.073);
  const jaws=[];
  let station;
  for(const sign of [-1,1]){
    const arm=group(rig,sign>0?'blade':'anvil');
    const sheets=[];
    // The cutting edge and the nail share a two-axis camber. Blend that
    // camber into the flat leaf spring behind the flared shoulder.
    const coords=(x,y,z)=>{
      const s=Math.max(-1,Math.min(1,z/W)),edge=end(s,station);
      const bend=1-ease(.19,1.15,x);
      return [x+bend*(edge-station),sign*y+bend*(seat(edge,s)+thickness/2-.76),z];
    };
    function strip(m,profile,n=1,reverse=false){
      const o=grid(arm,m,n,80,null,reverse);
      sheets.push(()=>o.shape((u,v)=>coords(...profile(u,v))));
    }
    const outline=[[0,0],[.038,.013],[.265,.264],[.302,.304],[.300,.396],
      [.164,.39],[.094,.342],[.008,.114],[0,0]];
    for(let i=1;i<outline.length;i++){
      const [x,y]=outline[i-1],[X,Y]=outline[i];
      strip(i===1||i===7?bevel:i===2?satin:steel,
        (u,v)=>[mix(x,X,u),mix(y,Y,u),1.237*(v*2-1)],1,sign>0);
    }
    for(const side of [-1,1]){
      const poly=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
      const g=new T.ShapeGeometry(poly),attr=g.attributes.position;
      const pts=Array.from({length:attr.count},(_,k)=>[attr.getX(k),attr.getY(k)]);
      mesh(arm,g,steel);
      sheets.push(()=>{
        pts.forEach(([x,y],i)=>attr.setXYZ(i,...coords(x,y,side*1.237)));
        attr.needsUpdate=true;
        g.computeVertexNormals();
        g.computeBoundingSphere();
      });
    }
    const spring=(u,v,d)=>{
      const x=mix(.22,5.2,u);
      const width=1.235-.467*ease(.24,1.34,x)-.095*ease(3.7,5.2,x);
      return [x,.35+d-.015*ease(.2,1.25,x)-.279*ease(1,5.24,x),v*width];
    };
    for(const side of [-1,1]){
      strip(side===1?steel:satin,(u,v)=>spring(u,v*2-1,side*.052),72,side*sign<0);
      const wall=grid(arm,bevel,72,3,null,side*sign>0);
      sheets.push(()=>wall.shape((u,v)=>coords(...spring(u,side,(2*v-1)*.052))));
    }
    pin(arm,recess,shaft,sign*.376,.251,.066);
    pin(arm,bevel,shaft,sign*.411,.209,.047);
    jaws.push({arm,sign,sheets});
  }
  // Pivot, rolled fulcrum and thumb lever.
  const lever=group(rig,'lever',shaft,.744,0);
  block(lever,steel,1.95,.009,0,4.68,.144,1.23,.068);
  block(lever,satin,2.76,.087,0,2.68,.025,.983,.012);
  for(let i=0;i<11;i++)block(lever,bevel,1.58+i*.232,.111,0,.057,.03,.82,.014);
  pin(lever,recess,0,.078,.239,.035);
  pin(lever,steel,0,.11,.193,.07);
  pin(lever,satin,0,.154,.104,.028);
  block(lever,recess,0,.171,0,.144,.012,.023,.005);
  const cam=mesh(lever,new T.CylinderGeometry(.155,.155,1.073,48),steel,.37,-.15,0);
  cam.rotation.x=PI/2;
  for(const side of [-1,1]){
    const cap=mesh(lever,new T.CylinderGeometry(.086,.086,.021,36),satin,.37,-.15,side*.54);
    cap.rotation.x=PI/2;
  }
  return (cut,withdraw,squeeze,tilt)=>{
    rig.visible=withdraw<7;
    if(!rig.visible)return;
    if(cut!==station){
      station=cut;
      for(const jaw of jaws)for(const reshape of jaw.sheets)reshape();
    }
    rig.position.set(cut+withdraw,.76+.08*withdraw,0);
    rig.rotation.z=tilt;
    const gap=.295*(1-squeeze);
    for(const {arm,sign} of jaws){
      arm.position.y=sign*gap;
      arm.rotation.z=-sign*gap/5.2;
    }
    lever.rotation.z=.335-.292*squeeze;
    lever.position.y=.593+.225*(1-squeeze);
  };
}
