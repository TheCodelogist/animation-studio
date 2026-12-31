import * as T from 'three';
import {group,put,V,ease,mix,glow,oval,ink,line,random} from './detail.js';

const PI=Math.PI;
// Rough fabric and clay. Two narrow grazing lights pick out the silhouette.
// 'bounce' is the changing radiance from the pencil and tablet.
export function materials(){
  const bounce={value:0};
  const surface=(hex,shine=.04,cloth=0)=>{
    const tint=new T.Color(hex).convertLinearToSRGB();
    return new T.ShaderMaterial({
      uniforms:{tint:{value:tint},shine:{value:shine},cloth:{value:cloth},bounce},
      vertexShader:`
        varying vec3 n,e; varying vec2 tex;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          e=-p.xyz;n=normalMatrix*normal;tex=uv;
        }`,
      fragmentShader:`
        varying vec3 n,e;varying vec2 tex;
        uniform float shine,cloth,bounce;
        uniform vec3 tint;
        void main(){
          vec3 N=normalize(n),V=normalize(e);
          vec3 L=normalize(vec3(.92,.63,.24)),D=normalize(vec3(.74,-.88,.58));
          float rim=pow(1.-max(dot(N,V),0.),3.3);
          float warm=max(dot(N,L),0.),cool=max(dot(N,D),0.);
          vec3 key=vec3(1.,.61,.29);
          vec3 ice=vec3(.26,.65,1.);
          float gloss=pow(max(0.,dot(N,normalize(L+V))),38.);
          float pattern=sin(440.*tex.x)*sin(332.*tex.y);
          float weave=1.+cloth*pattern*.072*(1.-smoothstep(.004,.013,length(fwidth(tex))));
          vec3 c=tint*weave*(vec3(.31,.24,.46)+key*warm*.89+
            ice*cool*(.74+.46*bounce)+vec3(.35,.17,.32)*max(0.,-N.x));
          c+=shine*gloss*key+.028*pow(cool,3.)*ice;
          c+=rim*(key*max(0.,dot(N,vec3(.95,.57,.05)))+
             ice*(.18+.78*max(0.,dot(N,vec3(-.67,.54,-.22)))));
          c+=.009*fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.453,8.443)))*43758.54);
          gl_FragColor=vec4(c,1.);
        }`
    });
  };
  return {surface,bounce,skin:surface(0xf4a076,.072),nose:surface(0xeb8466),
    hair:surface(0x321731,.14),lock:surface(0x532744,.11),lip:surface(0x8f3047),
    night:surface(0x101029),gold:surface(0xffbf52,.6),coat:surface(0x334999,.11,1),
    cuff:surface(0x596bd2,.09,1),seam:surface(0x829adc,.07,1),white:ink(0xfffdeb),
    ice:ink(0x8eebff),red:surface(0xff5321,.23),dark:ink(0x120921)};
}

function ornament(g,m,r,x,y,z){
  const shape=new T.Shape();
  for(let j=0;j<11;j++){
    const a=j*PI/5,s=r*(j%2?.46:1);
    shape[j?'lineTo':'moveTo'](s*Math.sin(a),s*Math.cos(a));
  }
  return put(g,new T.ExtrudeGeometry(shape,{depth:.021,bevelSize:.009,bevelThickness:.007,bevelSegments:2}),m,[x,y,z]);
}

export function astronomer(parent,m){
  const rand=random(720);
  const girl=group(parent,'girl',-3.48,.59,.87);
  const head=group(girl,'head',.14,.08,.17);
  const hair=group(head,'hair');
  const features=group(head,'face');
  oval(features,m.skin,[0,.06,0],[1.14,1.32,1.082]);
  oval(features,m.skin,[0,-.418,.23],[.972,.84,.907]);
  oval(features,m.nose,[0,-.35,1.086],[.162,.125,.163]);
  oval(features,m.skin,[0,-.299,1.105],[.129,.134,.147]);
  const smile=line(features,m.lip,[[-.22,-.62,1.087],[-.062,-.661,1.105],[.08,-.66,1.105],[.211,-.618,1.084]],.024);
  const eyes=[],brows=[];
  for(const s of [-1,1]){
    const ear=group(features,'ear'+s,1.054*s,-.32,.124);
    oval(ear,m.skin,[0,0,0],[.24,.337,.178]);
    oval(ear,m.nose,[.09*s,.012,.075],[.144,.209,.117]);
    oval(ear,m.gold,[s*.123,-.232,.108],[.067,.067,.067]);
    ornament(ear,m.gold,.106,s*.131,-.384,.1).rotation.y=s*.91;
    const eye=group(features,'eye'+s,s*.488,-.096,.953);
    eye.rotation.y=s*.411;
    oval(eye,m.dark,[0,.023,.017],[.263,.295,.099]);
    oval(eye,m.white,[0,-.009,.032],[.242,.261,.101]);
    oval(eye,m.dark,[.045,-.044,.109],[.17,.217,.072]);
    oval(eye,m.lock,[.049,-.073,.127],[.144,.174,.058]);
    oval(eye,m.dark,[.057,-.04,.14],[.117,.16,.059]);
    oval(eye,m.white,[.11,.053,.197],[.047,.05,.018]);
    oval(eye,m.ice,[-.008,-.118,.193],[.024,.029,.01]);
    line(eye,m.dark,[[s*.166,.202,.035],[s*.239,.147,.044],[s*.315,.188,.031]],.022);
    const brow=line(features,m.hair,[[s*.221,.349,1.006],[s*.432,.419,.931],[s*.69,.35,.798]],.047);
    brows.push(brow);eyes.push(eye);
    // Wire-rimmed spectacles, a bridge, and the arms tucked behind her ears.
    const frame=group(features,'spectacles'+s,s*.502,-.107,1.112);
    frame.rotation.y=s*.295;
    put(frame,new T.TorusGeometry(.435,.021,9,76),m.gold);
    put(frame,new T.TorusGeometry(.434,.009,7,28,1.21),m.ice,[0,0,.018]).rotation.z=.785;
    line(features,m.gold,[[s*.922,-.08,.983],[s*1.044,-.031,.628],[s*1.123,-.055,.198]],.023);
    for(let k=0;k<6;k++){
      const x=.35+rand()*.41,y=-.35-rand()*.15,z=.23+.907*Math.sqrt(1-(x/.972)**2-((y+.418)/.84)**2);
      oval(features,m.lip,[s*x,y,z],[.018,.017,.017]);
    }
  }
  line(features,m.gold,[[-.096,-.064,1.242],[0,-.023,1.271],[.096,-.064,1.242]],.025);
  oval(hair,m.hair,[0,.24,-.34],[1.27,1.405,1.238]);
  oval(hair,m.hair,[0,.86,.05],[1.153,.775,1.003]);
  const bun=group(hair,'bun',-.26,1.261,-1.126);
  oval(bun,m.red,[0,-.146,.208],[.611,.423,.414]);
  oval(bun,m.hair,[0,.216,-.197],[.783,.748,.684]);
  for(let k=0;k<9;k++){
    const a=k*2*PI/9;
    oval(bun,k%3?m.hair:m.lock,[.492*Math.cos(a),.206+.46*Math.sin(a),-.21],[.334,.353,.565]).rotation.z=a;
  }
  // Tapered locks sweep across the brow. Fine strands catch the rim light.
  for(const s of [-1,1]){
    const bang=oval(hair,m.hair,[s*.566,.869,.754],[.722,.386,.388]);
    bang.rotation.z=-s*.568;
    oval(hair,m.hair,[s*1.026,.433,.332],[.233,.676,.349]).rotation.z=s*.13;
    for(let i=0;i<8;i++){
      const y=.06*i;
      line(hair,i%3?m.hair:m.lock,[[.18*s,1.47-y*.49,.38+y],[.689*s,1.22-y*.93,.78+y*.45],
        [s*1.015,.73-y*.69,.66+y*.56],[s*1.092,.186-y,.517],[s*1.019,-.302-y*.36,.378]],.012+rand()*.02);
    }
    for(let i=0;i<8;i++){
      const y=i*.12;
      line(hair,m.lock,[[s*.58,1.51-y*.38,-.27],[1.09*s,1.006-y*.65,-.55],[s*(1.07-.45*y),.732-y*.86,-1.01],[s*.32,.8,-1.38]],.014);
    }
  }
  for(let i=0;i<2;i++)line(hair,m.gold,[[-1.1,.435+i*.125,.762],[-1.052,.55+i*.126,.881],[-.938,.624+i*.133,.99]],.034);
  ornament(hair,m.gold,.125,-1.098,.463,.757).rotation.y=-.93;
  oval(girl,m.skin,[-.26,-1.17,0],[.447,.664,.451]);
  oval(girl,m.coat,[-.39,-2.46,-.024],[1.359,1.392,.932]);
  oval(girl,m.coat,[-.664,-1.63,-.222],[1.284,.576,1.002]).rotation.z=-.245;
  for(let i=0;i<3;i++){
    put(girl,new T.TorusGeometry(.717+i*.072,.125,15,64),i===1?m.cuff:m.coat,[-.291,-1.282-i*.12,0])
      .rotation.set(1.31,.37,.01);
  }
  for(let i=0;i<2;i++){
    const x=.318+i*.26;
    line(girl,m.seam,[[x,-1.44,.598],[x+.08,-1.78,.709],[x+.19,-2.23,.604]],.029);
    oval(girl,m.gold,[x+.19,-2.233,.604],[.039,.088,.039]);
  }
  // Near shoulder and upper arm. Elbow and wrist live in the desk coordinate frame.
  const upper=put(parent,new T.CylinderGeometry(.341,.475,1,40),m.coat);
  oval(parent,m.coat,[-3.913,-1.288,1.39],[.504,.549,.555]);
  const elbow=oval(parent,m.coat,[-3.11,-2.384,2.16],[.362,.353,.353]);
  const sleeve=put(parent,new T.CylinderGeometry(.25,.344,1,40),m.coat);
  const cuff=group(parent,'cuff');
  put(cuff,new T.CylinderGeometry(.245,.273,.376,48),m.cuff);
  for(let n=0;n<11;n++)
    put(cuff,new T.TorusGeometry(.27-n*.0027,.012,6,42),n===7?m.seam:m.cuff,[0,n*.033-.17,0])
      .rotation.x=PI/2;
  const Y=V(0,1,0);
  function connect(o,p,q){
    const v=q.clone().sub(p);
    o.position.lerpVectors(p,q,.5);
    o.scale.y=v.length();o.quaternion.setFromUnitVectors(Y,v.normalize());
  }
  return (t,wrist)=>{
    const pause=ease(2.64,3.65,t)*(1-ease(19.05,19.82,t));
    const nod=ease(19.34,19.74,t)-ease(19.74,20.47,t);
    const look=ease(1.67,2.54,t)-ease(2.76,3.32,t)+ease(20.11,20.94,t)-ease(21.49,22.77,t);
    head.rotation.set(.325-.33*look+.109*pause+.1*nod,.997+.219*look,-.116-.084*pause+.024*Math.sin(t*2),'YXZ');
    head.position.y=.102+.028*Math.sin(t*2.38)-.095*pause-.062*nod;
    head.position.x=.14+.127*pause;
    bun.rotation.x=.134*Math.sin(t*2.8)+.13*nod;
    let open=1;
    for(const at of [.465,2.84,4.532,19.371,21.76])open-=.956*Math.exp(-(((t-at)/.068)**2));
    eyes.forEach((eye,i)=>{
      eye.scale.y=open;
      brows[i].position.y=pause*(i?.033:.122)+look*.074;
    });
    smile.scale.y=.736+.267*ease(19.15,19.94,t);
    smile.position.y=-.655*(1-smile.scale.y);
    elbow.position.x=-3.044+.38*(wrist.x+1.48);
    elbow.position.y=-2.295+.19*(wrist.y+.83);
    connect(upper,V(-3.913,-1.289,1.39),elbow.position);
    connect(sleeve,elbow.position,wrist);
    cuff.quaternion.copy(sleeve.quaternion);
    cuff.position.copy(wrist).addScaledVector(Y.clone().applyQuaternion(sleeve.quaternion),-.126);
  };
}
