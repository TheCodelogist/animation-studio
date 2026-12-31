import * as T from 'three';
import { mat, put, group, box, disc } from './env.js';

export function ease(a,b,x) {
  const u=Math.min(1,Math.max(0,(x-a)/(b-a))); return u*u*(3-2*u);
}
const red='#ff132a';
const active=()=>mat('#8e0920',.25,.24,{emissive:red,emissiveIntensity:0});
const graphite=mat('#13212a',.36,.36), board=mat('#175056',.44,.29), tin=mat('#d4d9db',.22,.85);
const brass=mat('#e2ad61',.32,.68);
const glass=mat('#95deec',.17,.22,{transparent:true,opacity:.19,depthWrite:false});
export const level=1.35;
const Z=-.065, pitch=.14, row=i=>level+(i-9)*pitch;
const redLight=(p,x,y,z)=>put(p,new T.PointLight('#ff1025',0,.49,1.7),x,y,z);

// Additive feathering outside a fine red core. Beam endpoints are in the same
// plane as the windows in the moving jambs, even during reversal.
function rayFactory(scene){
  const c=document.createElement('canvas'); c.width=4; c.height=96;
  const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,96);
  for(const [u,a] of [[0,0],[.32,.13],[.435,.5],[.46,1],[.54,1],[.565,.5],[.68,.13],[1,0]])
    g.addColorStop(u,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g; ctx.fillRect(0,0,4,96);
  const alpha=new T.CanvasTexture(c), geo=new T.PlaneGeometry(1,1);
  const root=group(scene,0,0,Z,'lightCurtain');
  return (a,b)=>{
    const m=mat('#000000',1,0,{emissive:red,emissiveIntensity:2.8,transparent:true,
      depthWrite:false,alphaMap:alpha,map:alpha,side:T.DoubleSide,blending:T.AdditiveBlending});
    const mesh=put(root,new T.Mesh(geo,m)); mesh.renderOrder=3;
    mesh.userData.noSolid=true; mesh.raycast=()=>{};
    if(a===9&&b===9)mesh.name='palmBeam';
    return (gap,power,reach,focus)=>{
      mesh.visible=power>.005&&reach>.002;
      if(!mesh.visible)return;
      const dx=-2*gap*reach, dy=(row(b)-row(a))*reach;
      mesh.position.set(gap+dx*.5,row(a)+dy*.5,0);
      mesh.rotation.z=Math.atan2(dy,dx); mesh.scale.set(Math.hypot(dx,dy),.035+.027*focus,1);
      m.opacity=power; m.emissiveIntensity=2.2+focus*1.7;
    };
  };
}

export function curtain(scene,env){
  const [tx,rx]=env.doors;
  const cells=[tx,rx].map((door,k)=>Array.from({length:15},(_,i)=>{
    const x=k?-.02:.02,y=row(i), lens=active();
    box(door,graphite,x,y,-.057,.032,.06,.012,.004);
    disc(door,tin,x,y,-.064,.013,.005);
    const eye=disc(door,lens,x,y,Z-.003,.0102,.005);
    if(i===9)eye.name=k?'receiverCell':'emitter';
    return lens;
  }));
  const make=rayFactory(scene), rays=[];
  for(let i=0;i<15;i++){
    rays.push({i,j:i,draw:make(i,i)});
    if(i<13)for(const [a,b] of [[i,i+2],[i+2,i]])rays.push({i:a,j:b,draw:make(a,b)});
  }
  // A magnified receiver with its smoke cover lifted out of the optical path.
  const receiver=group(rx,-.111,level,-.057,'receiverBoard');
  box(receiver,graphite,0,0,0,.15,.241,.027,.009);
  box(receiver,board,0,0,-.015,.14,.231,.009);
  for(const x of [-.059,.059])for(const y of [-.101,.101])disc(receiver,tin,x,y,-.021,.005);
  for(const s of [-1,1]){
    for(let i=0;i<4;i++)box(receiver,brass,.028-i*.011,s*.072,-.021,.002,.084,.001);
    box(receiver,graphite,.011,s*.074,-.026,.056,.026,.012,.002);
    for(let i=0;i<6;i++)box(receiver,tin,.033-i*.009,s*.056,-.026,.004,.011,.004);
  }
  box(receiver,tin,.046,0,-.027,.017,.032,.014);
  for(const s of [-1,1])disc(receiver,brass,-.037,s*.019,-.034,.0082,.019);
  const lever=group(receiver,.043,0,-.046,'relay');
  box(lever,brass,-.041,0,0,.093,.009,.006,.003);
  disc(lever,tin,0,0,-.004,.006);
  const status=active(); disc(receiver,status,-.042,.073,-.027,.011);
  box(receiver,glass,0,0,-.057,.145,.237,.005);
  const ctrl=group(scene,-.098,2.429,-.178,'controller');
  box(ctrl,graphite,0,0,0,.64,.327,.057,.02);
  box(ctrl,board,0,0,-.031,.612,.302,.014);
  const power=active();
  for(const s of [-1,1]){
    for(let i=0;i<12;i++)box(ctrl,brass,-.09+i*.014,s*.084,-.042,.004,.09,.004);
    box(ctrl,graphite,0,s*.103,-.049,.242,.026,.021);
    for(const x of [-.284,.284])disc(ctrl,tin,x,s*.13,-.044,.009);
    for(let j=0;j<4;j++){
      box(ctrl,tin,s*.195,.09-j*.057,-.059,.087,.038,.038);
      box(ctrl,graphite,s*.195,.09-j*.057,-.08,.061,.021,.01);
    }
  }
  box(ctrl,graphite,0,0,-.054,.151,.122,.043);
  box(ctrl,power,0,0,-.08,.105,.078,.008);
  for(let i=0;i<5;i++)disc(ctrl,power,-.264,-.07+i*.035,-.047,.009);
  box(ctrl,glass,0,0,-.097,.634,.319,.013);
  const shield=box(ctrl,env.steel,0,0,-.112,.636,.32,.012);
  shield.material=env.steel.clone(); shield.material.transparent=true; shield.material.depthWrite=false;
  const signal=active(); signal.emissiveIntensity=4.5;
  const cable=group(scene), wire=[];
  for(let j=0;j<5;j++){
    const sleeve=box(cable,graphite,0,0,0,1,.026,.021);
    const conductor=box(cable,signal,0,0,0,1,.007,.006);
    wire.push({sleeve,conductor});
  }
  const pulse=put(cable,new T.Mesh(new T.SphereGeometry(.026,24,16),signal),0,0,0,'pulse');
  const spill=redLight(pulse,0,0,-.028);
  const palmGlow=redLight(scene,0,level,-.155), reflection=redLight(rx,-.064,level,-.15);
  const controlLight=redLight(ctrl,0,0,-.2);
  function route(gap,u){
    const x=-gap-.153;
    const points=[[x,level+.073],[x,2.15],[x+.055,2.205],[-.29,2.205],[-.253,2.242],[-.253,2.303]];
    const q=u*5;
    wire.forEach(({sleeve,conductor},i)=>{
      const [a,b]=points[i],[c,d]=points[i+1],k=Math.min(1,Math.max(0,q-i));
      for(const piece of [sleeve,conductor]){
        const f=piece===sleeve?1:k; piece.visible=f>.001;
        piece.position.set(a+(c-a)*f/2,b+(d-b)*f/2,piece===sleeve?-.184:-.196);
        piece.scale.x=Math.hypot(c-a,d-b)*f+.006;
        piece.rotation.z=Math.atan2(d-b,c-a);
      }
      if(i===Math.min(4,Math.floor(q)))pulse.position.set(a+(c-a)*k,b+(d-b)*k,-.202);
    });
  }
  return {ctrl,receiver,update(f,view,gap,handX,blocked){
    const finale=view==='loop', intro=view==='invisible', demo=view==='heights';
    const cross=view==='grid', macro=view==='cell'||view==='relay', travel=view==='wire', response=view==='reverse';
    const full=finale?ease(1320,1342,f)*(1-ease(1396,1423,f)):0;
    const lit=intro?ease(451,483,f):demo?1:finale?full:
      ['scan','grid','block','cell','relay','wire','reverse'].includes(view)?1:0;
    const isolate=view==='block'?ease(808,833,f):macro||travel||response?1:0;
    const die=response?1-ease(1082,1113,f):1;
    const strength=lit*die;
    let hit=0;
    for(const {i,j,draw} of rays){
      const main=i===9&&j===9, diagonal=i!==j;
      const begin=577+Math.abs(i-9)*3;
      let emit=1, reach=1;
      if(intro||demo)emit=main?1:0;
      else if(view==='scan'||cross){
        if(diagonal)emit=ease(766+i*.9,789+i*.9,f);
        else {
          emit=ease(begin-6,begin+3,f);
          reach=ease(begin,begin+31,f);
        }
      }else if(finale&&diagonal)emit=ease(1341,1368,f);
      if(!main)emit*=1-isolate;
      const fraction=(gap-handX)/Math.max(.001,2*gap);
      const height=row(i)+(j-i)*pitch*fraction;
      if(blocked&&height>level-.095&&height<level+.106){
        reach=Math.min(reach,fraction-.016/gap);
        if(main)hit=1;
      }
      draw(gap,strength*emit*(diagonal?.46:1),reach,main?Math.max(isolate,hit):0);
      if(!diagonal){
        const light=strength*emit;
        cells[0][i].emissiveIntensity=light*3.4;
        const test=view==='scan'?1+1.5*ease(655,673+i,f)*(1-ease(686,703,f)):1;
        cells[1][i].emissiveIntensity=light*ease(.93,1,reach)*3.2*test;
      }
    }
    palmGlow.position.x=handX+.045; palmGlow.intensity=.094*strength*hit;
    reflection.intensity=strength*(hit?.004:.062);
    receiver.visible=macro||travel||response;
    ctrl.visible=cable.visible=travel||response;
    lever.rotation.z=.23-.46*ease(977,983,f)+.036*ease(983,986,f)*(1-ease(986,991,f));
    status.emissiveIntensity=4*ease(980,986,f)*die;
    const u=.2*ease(1019,1041,f)+.8*ease(1041,1056,f);
    if(cable.visible)route(gap,u);
    pulse.visible=f>1019&&f<1057; spill.intensity=.25;
    shield.material.opacity=1-ease(1036,1054,f); shield.visible=shield.material.opacity>.005;
    power.emissiveIntensity=4.3*ease(1051,1061,f)*(1-ease(1088,1106,f));
    controlLight.intensity=power.emissiveIntensity*.11;
    if(response&&f>1083) {
      // The diagram clears as the moving panels retract into their pockets.
      cable.visible=receiver.visible=false;
    }
  }};
}
