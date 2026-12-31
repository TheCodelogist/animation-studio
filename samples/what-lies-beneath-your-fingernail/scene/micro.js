import * as T from 'three';
import {PI,cos,sin,ease,pulse,mix,random,group,mesh,tube,ink,mat,V} from './env.js';
import {floor,seat,W,margin} from './anatomy.js';

export function vessels(scene,no,ends){
  const network=group(scene,'vessels'), possible=group(scene,'projection');
  const rng=random(6473);
  const red=mat(0xc31827,.35,{emissive:0xff1c18});
  const crimson=mat(0x891833,.4,{emissive:0xb90c2b});
  const scarlet=mat(0xe43532,.35,{emissive:0xff3528});
  const trace=ink(0xa7eee6);
  const point=(x,s,h)=>[x,floor(x,s)+h,W*s];
  const arch=(x,s,h,lean,spread)=>{
    const points=[];
    for(let k=0;k<=12;k++){
      const a=k*PI/12,q=sin(a);
      points.push(point(x-spread*cos(a)+lean*q,s+.023*q,.044+h*q));
    }
    return points;
  };
  // Two branching arterioles, fanning into paired return vessels. Capillary
  // hairpins are taller distally and terminate just inside the pink margin.
  for(const sign of [-1,1]){
    const trunk=[];
    for(let i=0;i<=18;i++){
      const x=-1.88+i*.164;
      trunk.push(point(x,sign*(.47+.062*sin(3*x)),.073-.23*(1-ease(-1.88,-1.5,x))));
    }
    tube(network,red,.047,trunk,64,10);
    for(let j=0;j<5;j++){
      const s=sign*(.105+j*.187),limit=margin(s)-.115;
      const first=-1.62+.27*j, branch=[],drain=[];
      function station(x){
        return mix(sign*(.47+.062*sin(first*3)),s,ease(first,first+.68,x))+.024*sin(x*7+j);
      }
      for(let i=0;i<=25;i++){
        const x=mix(first,limit+.06,i/25),v=station(x);
        branch.push(point(x,v,.069+.015*sin(x*8+j)));
        drain.push(point(x,v+sign*.059,.048+.014*cos(x*6+j)));
      }
      tube(network,red,.027,branch,46);
      tube(network,crimson,.021,drain,46);
      for(let i=0;i<6;i++){
        const x=mix(first+.5,limit,i/5),v=station(x);
        const high=.119+.105*rng()+.115*(i/5)**3;
        const loop=arch(x,v,high,.039,.061);
        loop[0]=point(x-.078,station(x-.078),.069);
        loop[12]=point(x+.061,station(x+.061)+sign*.059,.058);
        tube(network,i%3?scarlet:red,.014+rng()*.008,loop,24);
        if(i<5){
          tube(network,crimson,.012,[loop[1],point(x+.035,v-sign*.058,.10),
            point(x+.126,v-sign*.086,.075),point(x+.18,v-sign*.11,.005)],14,6);
        }
      }
    }
  }
  // Only the hypothetical extension is dashed. No blood enters the white part.
  for(let j=0;j<3;j++){
    const s=.8-j*.69;
    const x0=margin(s),points=[point(x0-.08,s,.065)];
    for(let i=0;i<3;i++){
      points.push(...arch(x0+.146+.267*i,s,.28+.022*j,.024,.075));
    }
    const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)));
    for(let i=0;i<26;i++){
      const seg=new T.LineCurve3(curve.getPointAt(i/26),curve.getPointAt((i+.57)/26));
      mesh(possible,new T.TubeGeometry(seg,1,.012,6),trace);
    }
  }
  const side=.968,limitX=margin(side)+.02;
  const stop=group(scene,'boundary',limitX,floor(limitX,side),W*side);
  const mark=ink(0xffe6b8);
  for(const [a,b] of [[.018,.43],[.48,.9],[.95,1.52]]){
    tube(stop,mark,.009,[[0,a,0],[0,b,0]],2);
  }
  return (f,reveal,flush)=>{
    network.visible=reveal>.01;
    network.position.y=-.5*(1-reveal);
    const beat=(1-cos(2*PI*(f-82)/25))*.5;
    red.emissiveIntensity=.055+.24*flush+.077*beat;
    crimson.emissiveIntensity=.05+.15*flush;
    scarlet.emissiveIntensity=.084+.26*flush+.086*beat;
    possible.visible=f>177&&f<no+5;
    trace.opacity=.73*pulse(177,193,no-1,no+5,f);
    possible.position.y=-.065*(1-ease(177,192,f));
    stop.visible=f>=no&&f<ends+18;
    mark.opacity=.93*pulse(no,no+7,ends+9,ends+18,f);
    stop.scale.y=(.75+.25*ease(no,no+8,f))*(1-.52*ease(ends+5,ends+18,f));
  };
}

export function optics(scene){
  const glints=group(scene,'rays');
  const paths=[];
  for(let j=0;j<3;j++){
    const x=1.66+.23*j,s=.66-.08*j,z=s*W,y=seat(x,s);
    const pts=[[x-.38,y+.81,z],[x-.036,y+.135,z],[x,y,z],
      [x+.125,y+.126,z],[x+.52,y+.66,z]];
    const path=new T.CurvePath();
    for(let k=1;k<pts.length;k++)path.add(new T.LineCurve3(V(...pts[k-1]),V(...pts[k])));
    const beam=ink(0xfff2bf),soft=ink(0xffc780);
    const a=mesh(glints,new T.TubeGeometry(path,110,.007,6),beam);
    const b=mesh(glints,new T.TubeGeometry(path,110,.025,6),soft);
    const dot=mesh(glints,new T.SphereGeometry(.025,12,10),beam);
    paths.push({path,a,b,dot,beam,soft});
  }
  // A pair of wisps pick out the empty space under the curved lip.
  const air=group(scene,'air');
  const mist=ink(0xa1eee4);
  for(let i=0;i<2;i++){
    const pts=[];
    for(let k=0;k<=16;k++){
      const x=1.66+k*.056+.092*i;
      pts.push([x,.492-i*.119+.034*sin(k*.35+i)-.197*ease(1,10,k),.47]);
    }
    tube(air,mist,.007,pts);
  }
  return f=>{
    const gap=pulse(334,346,362,375,f)+pulse(486,500,514,531,f);
    air.visible=gap>0;
    mist.opacity=.76*gap;
    air.position.x=.17*(1-ease(f<400?334:486,f<400?355:508,f))+(f<400?0:.16);
    glints.visible=f>499&&f<552;
    if(glints.visible)paths.forEach(({path,a,b,dot,beam,soft},i)=>{
      const p=ease(499+4*i,528+4*i,f),q=ease(531+3*i,545+3*i,f);
      beam.opacity=.95*pulse(499+i*4,507+i*4,531+3*i,545+3*i,f);
      soft.opacity=beam.opacity*.18;
      dot.position.copy(path.getPoint(p));
      for(const piece of [a,b]){
        const start=Math.floor(110*q);
        piece.geometry.setDrawRange(start*36,Math.max(0,Math.floor(p*110)-start)*36);
      }
    });
  };
}
