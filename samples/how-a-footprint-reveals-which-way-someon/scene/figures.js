import * as T from 'three';
import {group,mesh,ball,matte,pool,ease,mix,cyan,ink} from './env.js';

const pi=Math.PI, sides=[-1,1];
// A stack of cross sections along Y. The figure looks down the hall toward +X.
function loft(rows,n=32){
  const pos=[],idx=[];
  rows.forEach(([y,a,b,x=0,z=0],j)=>{
    for(let i=0;i<n;i++){
      const u=i*2*pi/n;
      pos.push(x+a*Math.cos(u),y,z+b*Math.sin(u));
      if(!j)continue;
      const k=(j-1)*n+i,l=(j-1)*n+(i+1)%n;
      idx.push(k,k+n,l,l,k+n,l+n);
    }
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(idx);g.computeVertexNormals();return g;
}
const head=loft([
  [-.135,0,0,.054],[-.131,.041,.044,.051],[-.109,.063,.065,.04],[-.065,.098,.088,.02],
  [-.006,.115,.1,.009],[.044,.122,.105],[.085,.112,.099,-.005],[.114,.094,.084,-.009],
  [.14,.063,.06,-.011],[.153,.032,.031,-.01],[.157,0,0,-.01]
],48);
const chest=loft([[-.098,0,0],[-.088,.128,.173],[-.016,.137,.186],[.11,.112,.15],
  [.206,.128,.168],[.322,.145,.208],[.386,.134,.222],[.438,.117,.198],[.484,.091,.122],
  [.501,.067,.074],[.502,0,0]]);
const armShape=loft([[-.318,0,0],[-.295,.047,.047],[-.22,.052,.05],[-.113,.069,.064],
  [-.034,.074,.073],[.009,.073,.07],[.048,.053,.055],[.069,.026,.029],[.073,0,0]]);
const forearm=loft([[-.266,0,0],[-.256,.032,.028],[-.225,.035,.032],[-.104,.05,.047],
  [-.058,.053,.051],[.003,.044,.043],[.033,.024,.026],[.043,0,0]]);
const thigh=loft([[-.478,0,0],[-.461,.045,.04],[-.439,.063,.059],[-.361,.066,.062],
  [-.234,.083,.077],[-.137,.105,.089],[-.049,.112,.095],[.024,.096,.091],[.071,.048,.05],[.081,0,0]]);
const calf=loft([[-.472,0,0],[-.445,.032,.03],[-.418,.035,.033],[-.384,.032,.029],
  [-.31,.036,.033,-.005],[-.212,.056,.048,-.013],[-.155,.068,.055,-.021],
  [-.119,.068,.056,-.019],[-.055,.057,.05,-.009],[0,.053,.053],[.027,.039,.037],[.041,0,0]]);
const trunks=loft([[-.234,0,0],[-.231,.102,.092],[-.11,.115,.098],[.045,.106,.096],[.068,0,0]]);
const shortsBand=loft([[-.08,0,0],[-.068,.135,.189],[.04,.137,.19],[.075,.129,.179],[.075,0,0]]);
const tee=loft([[-.088,0,0],[-.088,.149,.206],[-.047,.146,.198],[.105,.131,.173],
 [.3,.153,.208],[.38,.141,.225],[.436,.124,.218],[.479,.105,.144],[.5,.08,.094],[.498,0,0]]);
const sleeve=loft([[-.162,0,0],[-.162,.082,.081],[-.096,.084,.081],[.003,.085,.081],[.049,.064,.066],[.07,.036,.039],[.076,0,0]]);
const ring=(r,d,h)=>loft([[-h,r,d],[h,r,d]]);
export const digits=[
  [.203,.038,.027,.015,.015],[.205,.011,.025,.012,.012],
  [.199,-.012,.022,.0108,.011],[.189,-.032,.02,.009,.01],[.177,-.048,.016,.008,.009]
];
// Right and left medial arches slope in opposite directions.
function sole(side){
  const geo=loft([
    [-.043,0,0,-.034],[-.04,.017,.016,-.033],[-.031,.029,.029,-.032],
    [-.017,.036,.035,-.036],[0,.044,.036,-.044],[.014,.047,.036,-.047],
    [.036,.043,.037,-.049],[.061,.035,.036,-.048,.004*side],
    [.09,.028,.04,-.039,.005*side],[.114,.027,.047,-.031,.003*side],
    [.135,.026,.053,-.026],[.154,.023,.056,-.023],[.168,.02,.053,-.02],
    [.181,.014,.042,-.018,-.007*side],[.189,.006,.023,-.017,-.016*side],[.192,0,0,-.016,-.017*side]
  ],44);
  geo.rotateZ(-pi/2);return geo;
}
function towel(hand){
  const fabric=group(hand,.011,-.025,.022);
  const cloth=matte('#1875b5',.96),edge=matte(cyan,.92);
  for(let layer=0;layer<2;layer++){
    const len=.442-layer*.069;
    for(const [start,end,m] of [[0,len-.052,cloth],[len-.052,len-.04,edge],[len-.04,len-.027,cloth],
      [len-.027,len-.022,edge],[len-.022,len,cloth]]){
      const g=new T.PlaneGeometry(1,1,44,16),a=g.attributes.position;
      for(let i=0;i<a.count;i++){
        const u=a.getX(i),v=mix(start,end,.5-a.getY(i));
        a.setXYZ(i,u*(.106+.215*ease(0,.32,v)),-v+.009*Math.cos(u*8)*v/.44,
          layer*.036+.024*Math.cos(15*u+v*4)+.009*Math.sin(28*u)+v*.092);
      }
      g.computeVertexNormals();m.side=T.DoubleSide;mesh(fabric,g,m);
    }
  }
  return fabric;
}
function luminousBody(color,amount,overhead){
  const m=matte(color,.54);
  m.transparent=true;m.opacity=amount;m.depthWrite=true;
  // Keep the ghost steps visible when the overhead camera passes through torso height.
  if(overhead)m.defines={...m.defines,TRACE_STEPS:1};
  m.onBeforeCompile=shader=>{
    if(overhead){
      shader.vertexShader='varying float traceHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        traceHeight = (modelMatrix * vec4(transformed, 1.0)).y;`);
      shader.fragmentShader='varying float traceHeight;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if (traceHeight >= .41) discard;`);
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge = 1.0 - max(0.0,dot(normalize(vViewPosition),normal));
      outgoingLight += vec3(.17,.72,1.)*(.085+1.27*pow(edge,3.8));
      diffuseColor.a = min(1.,opacity * (1.0 + pow(edge,2.0)*1.25));
      #ifdef TRACE_STEPS
        diffuseColor.a *= 1.0 - smoothstep(.135,.41,traceHeight);
      #endif
      #include <opaque_fragment>`);
  };
  return m;
}
export function figure(parent,name,style='dad',size=1){
  const ghost=style==='study'||style==='memory', child=style==='son', dad=style==='dad';
  const root=group(parent);root.name=name;root.scale.setScalar(size);
  const skin=ghost?luminousBody('#85b1c3',style==='study'?.71:.32,style==='memory'):matte('#d9dedc',.58);
  const shorts=ghost?skin:matte(child?'#145a85':'#182d41',.83);
  const shirt=matte('#29455c',.89),trim=matte(child?'#ffb359':'#58829a');
  const body=group(root), spine=group(body), face=group(spine,.022,.66,0);
  mesh(spine,dad?tee:chest,dad?shirt:skin);
  mesh(body,shortsBand,shorts);mesh(body,ring(.138,.191,.014),ghost?skin:trim,0,.055);
  ball(spine,skin,.002,.522,0,.064,.112,.062);
  if(dad)mesh(spine,ring(.093,.105,.012),trim,0,.49);
  mesh(face,head,skin);if(child)face.scale.setScalar(1.155);
  const shadow=pool(root,0,0,1.4,.84,ink,.78);
  const limbs=sides.map(s=>{
    const arm=group(spine,0,.386,.216*s),elbow=group(arm,0,-.287,0),hand=group(elbow,0,-.278,0);
    mesh(arm,armShape,skin);mesh(elbow,forearm,skin);
    if(dad){mesh(arm,sleeve,shirt);mesh(arm,ring(.083,.082,.006),trim,0,-.153);}
    ball(hand,skin,0,-.018,0,.042,.069,.024);
    ball(hand,skin,.035,-.019,-s*.016,.016,.042,.015).rotation.z=.26;
    const fabric=dad&&s===1?towel(hand):null;
    const hip=group(body,0,0,s*.092),knee=group(hip,0,-.444,0);
    mesh(hip,thigh,skin);mesh(knee,calf,skin);
    mesh(hip,trunks,shorts);mesh(hip,ring(.103,.093,.009),ghost?skin:trim,0,-.21);
    const foot=group(root),hind=group(foot),toes=group(foot,.164,0);
    foot.name=name+(s===1?'Right':'Left');
    mesh(hind,sole(s),skin);
    for(const [x,z,w,d,h] of digits)ball(toes,skin,x-.164,h,-s*z,w,h,d);
    const shade=pool(root,0,0,.46,.218,'#010914',.96,2);
    return {s,arm,elbow,hand,fabric,hip,knee,foot,hind,toes,shade};
  });
  function pose(x,y,feet,{lean=.055,nod=.05,turn=0,swing=0,reach=0,receive=0,breath=0,point=0}={}){
    body.position.set(x,y,0);spine.rotation.set(.022*swing,.115*swing,-lean);
    spine.scale.y=1+.005*breath;face.rotation.set(0,turn,-nod);
    shadow.position.x=x;
    limbs.forEach(({s,hip,knee,foot,hind,toes,arm,elbow,hand,fabric,shade},i)=>{
      const {at,lift=0,angle=0,yaw=-s*.061,flex=0}=feet[i];
      // Rotate around the ground contact, then solve the knee against the ankle.
      const pivot=angle>0?-.014:.203;
      const toeAngle=angle+flex;
      const toeSupport=.015*(1-Math.cos(toeAngle))+.039*(Math.sin(angle)-Math.sin(toeAngle))
        +Math.hypot(.027*Math.sin(toeAngle),.015*Math.cos(toeAngle))-.015;
      const dy=-pivot*Math.sin(angle)+lift+(angle<0?toeSupport:0);
      const dx=pivot*(1-Math.cos(angle));
      foot.position.set(at+dx,dy,.092*s);foot.rotation.set(0,yaw,angle,'YXZ');
      toes.rotation.z=flex;
      const ax=at+dx+.006*Math.cos(angle)-.069*Math.sin(angle);
      const ay=dy+.069*Math.cos(angle)+.006*Math.sin(angle);
      const r=Math.min(.88799,Math.hypot(ax-x,y-ay));
      const bend=Math.acos(r/.888);
      hip.rotation.z=Math.atan2(ax-x,y-ay)+bend;knee.rotation.z=-2*bend;
      shade.position.set(at+.078,.001,.092*s);shade.rotation.z=yaw;
      shade.material.opacity=Math.max(.18,.94-lift*4-Math.abs(angle)*.7);
      const offered=s>0?reach:point;
      arm.rotation.set(-s*(.107+.08*receive),0,-.14+s*swing*.37+offered*1.11+receive*.73);
      elbow.rotation.z=.23+.12*Math.abs(swing)+offered*.31+receive*.31;
      if(s<0)arm.rotation.z+=point*.39;
      hand.rotation.z=-.15*receive;
      if(fabric)fabric.rotation.z=lean-arm.rotation.z-elbow.rotation.z+.126*swing-.035;
    });
  }
  function walk(phase,spacing,extra={}){
    const n=Math.floor(phase),u=phase-n,k=ease(0,1,u),lift=Math.sin(pi*u)**2;
    const feet=sides.map((s,i)=>i===((n%2+2)%2)?{at:n*spacing,yaw:-s*(extra.out||.089)}:
      {at:(n-1+2*k)*spacing,lift:.093*lift,angle:-.29*lift*Math.sin(2*pi*u),yaw:-s*(extra.out||.089)});
    pose((phase-.5)*spacing,.905+.037*lift,feet,{swing:Math.cos(phase*pi),...extra});
  }
  return {root,pose,walk,limbs,face,skin,shadow};
}
