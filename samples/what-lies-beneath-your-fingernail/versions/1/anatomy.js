import * as T from 'three';
import {PI,sin,cos,sqrt,abs,unit,ease,bell,mix,group,mat,ink,grid,texture,tube} from './env.js';

const C=h=>new T.Color(h);
export const W=1.21;
const arc=s=>sqrt(Math.max(0,1-s*s));
const root=s=>-2.01+.19*s*s+.51*(1-arc(s));
export const margin=s=>1.36-.416*s*s;
export const end=(s,x)=>x-.416*s*s-(.135+.18*(x-1.82))*(1-arc(s**4));
export const floor=(x,s)=>-.79+1.35*arc(s*W/1.66)+.055*(1-.25*x*x);
export const seat=(x,s)=>floor(x,s)+.18;
export const thickness=.133;
const sample=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const span=u=>sin(PI*(u-.5));

function skin(scene){
  const pores=texture(), body=mat(0xffffff,.67,{bumpMap:pores,bumpScale:.016,vertexColors:true});
  const base=C(0xeca378),rose=C(0xd87561),deep=C(0x963f3c),light=C(0xffc59a);
  // The distal pad turns continuously from the dorsal surface to the pulp.
  // The curve starts at exactly the same station as the end of the bed.
  grid(scene,body,396,144,(u,v,i)=>{
    const a=(v-.5)*PI,h=cos(a),z=1.66*sin(a),s=z/W,stop=margin(s);
    const turn=PI*unit((i-230)/76);
    const length=i<230?-8*(1-i/230)**1.45:i>306?-8*((i-306)/90)**1.25:0;
    const x=stop+length+.585*h*sin(turn);
    const knuckle=bell(x+3.87,.76), taper=1+.072*knuckle+.055*ease(-2.6,-5,x);
    const seam=x+3.71+.25*(z/1.66)**2+.03*sin(z*6);
    const wrinkles=bell(seam,.049)+.8*bell(seam+.21-.08*sin(2*z),.034)+.45*bell(seam-.18,.027);
    const dorsal=(1+cos(turn))*.5;
    const d=x-root(s), border=abs(s)-1;
    const valley=ease(-.1,.02,d)*(1-ease(-.04,.02,border))*dorsal;
    const rim=bell(border-.053,.083)*ease(-.36,.12,d)*ease(.02,-.42,length)*dorsal;
    const fold=bell(d+.11,.17)*ease(1.1,.86,abs(s))*dorsal;
    const crown=mix(.17,.055*(1-.25*Math.min(4,x*x)),dorsal);
    const y=-.79+cos(turn)*h*(1.35*taper+crown)+.19*rim+.19*fold
      -.048*wrinkles*h-.016*valley+.006*sin(26*x+5*sin(3*z))*knuckle;
    const tint=base.clone().lerp(rose,.38*ease(-1.6,2,x)+.15*(1-dorsal))
      .lerp(light,.35*rim+.24*fold).lerp(deep,.77*valley+.18*wrinkles);
    tint.multiplyScalar(.97+.025*sin(4*x+sin(5*z))*cos(9*z)-.13*bell(d,.075)*dorsal);
    return [x,y,z*taper,tint];
  });
  // A thin fold of living skin over the proximal nail. Its feathered ends
  // sink into the two lateral ridges instead of wrapping around the free edge.
  const cuticle=group(scene,'cuticle');
  const fold=grid(cuticle,body,40,100);
  let lastOpening;
  function retract(opening){
    if(opening===lastOpening)return;
    lastOpening=opening;
    fold.shape((u,v)=>{
      const s=span(v),a=2*PI*u, r=.98*arc(s)+.04;
      // Keep both lateral ends and the back of the fold anchored to the skin.
      const lip=opening*(1-s*s)*(.5+.5*cos(a));
      const x=root(s)-.069+.299*cos(a)*r-.2*lip;
      const y=floor(x,s)+r*(.171-.179*sin(a)+.032*cos(a))+.28*lip*lip;
      return [x,y,s*W,rose.clone().lerp(light,.53-.29*sin(a)).multiplyScalar(.88+.12*cos(a))];
    });
  }
  retract(0);
  const matrix=group(scene,'matrix');
  const fresh=mat(0xffdfbb,.39,{emissive:0xffab71});
  grid(matrix,fresh,26,72,(u,v)=>{
    const s=.947*span(v),x=root(s)+mix(-.16,.52*arc(s/.947),u);
    return [x,seat(x,s)+.12+.036*sin(PI*u),s*W];
  });
  return {retract,matrix,fresh};
}

// Closed, rolled section swept over a curved nail. The lower face runs back
// along the same stations, so the cut piece fits the remaining plate exactly.
function shell(parent,material,a,b,base,thick,tint,n=64){
  const geo=grid(parent,material,2*n+20,84);
  function shape(){
    geo.shape((u,v,i)=>{
      const s=span(v),start=a(s),stop=b(s),r=Math.min(.035,.18*(stop-start));
      let x,h;
      if(i<10){
        const q=PI*i/10;
        x=start+r*(1-sin(q)); h=(1-cos(q))/2;
      }else if(i<=n+10){
        x=mix(start+r,stop-r,(i-10)/n);h=1;
      }else if(i<n+20){
        const q=PI*(i-n-10)/10;
        x=stop-r*(1-sin(q));h=(1+cos(q))/2;
      }else{
        x=mix(stop-r,start+r,(i-n-20)/n);h=0;
      }
      const f=.5+(h-.5)*Math.min(1,arc(s)*5);
      return [x,base(x,s)+thick*f,W*s,tint?.(x,s,f)];
    });
  }
  shape();
  return shape;
}

export function finger(scene){
  const {retract,matrix,fresh}=skin(scene);
  const bed=group(scene,'bed'),plate=group(scene,'plate');
  const pink=mat(0xffffff,.42,{vertexColors:true,transparent:true,depthWrite:false,emissive:0xc8353e});
  const keratin=texture(true);
  const glass=mat(0xffffff,.265,{vertexColors:true,transparent:true,depthWrite:false,
    bumpMap:keratin,bumpScale:.006,emissive:0xffddcc});
  const pearl=mat(0xfff6e9,.31,{bumpMap:keratin,bumpScale:.007,transparent:true,depthWrite:false,emissive:0xffebce});
  shell(bed,pink,root,margin,(x,s)=>floor(x,s)+.012,.168,(x,s,f)=>{
    const c=C(0xdc6060).lerp(C(0xffaaa4),.68*f+.12*sin(x*3+s*4));
    return c.lerp(C(0x973636),.28*abs(s)**8+.27*bell(x-root(s),.16));
  });
  shell(plate,glass,root,margin,seat,thickness,(x,s,f)=>{
    const moon=ease(.58,.48,x-root(s)+.51*s*s);
    return C(0xf89f99).lerp(C(0xffddce),.34*f+.12*abs(s)).lerp(C(0xfff3de),.86*moon);
  });
  let length=2.36;
  const resize=shell(plate,pearl,margin,s=>end(s,length),seat,thickness,null,24);
  const edgeInk=ink(0xfff6e9,.6),coralInk=ink(0xffc4ad,.73);
  for(const side of [-1,1]){
    const s=side*.992;
    for(const [obj,offset,paint] of [[bed,.139,coralInk],[plate,.296,edgeInk]]){
      tube(obj,paint,.007,sample(36,u=>{
        const x=mix(root(s),margin(s),u);
        return [x,floor(x,s)+offset,W*s];
      }));
    }
  }
  for(const [obj,offset,paint] of [[bed,.16,coralInk],[plate,.312,edgeInk]]){
    tube(obj,paint,.008,sample(64,v=>{
      const s=span(v),x=margin(s);
      return [x,floor(x,s)+offset,W*s];
    }),80);
  }
  // A migrating band and a fine leading line follow new keratin from the fold.
  const growth=group(scene,'growth');
  const glow=ink(0xffebbc),front=ink(0xfff6e9);
  const wave=grid(growth,glow,25,64);
  const lip=grid(growth,front,2,64);
  function flow(p){
    for(const [o,w] of [[wave,.37],[lip,.016]]){
      o.shape((u,v)=>{
        const s=span(v)*.979, x=mix(root(s)+.14,end(s,length)-.025,p)-w*(1-u);
        return [x,seat(x,s)+thickness+.01,s*W];
      });
    }
  }
  bed.traverse(o=>o.renderOrder=4);
  plate.traverse(o=>o.renderOrder=6);
  growth.traverse(o=>o.renderOrder=8);
  const chips=[[2.36,2.68],[1.82,2.36]].map(([lo,hi],i)=>{
    const obj=group(scene,i?'secondChip':'firstChip',lo,.79,0);
    const piece=group(obj,'crescent'+i,-lo,-.79,0);
    shell(piece,mat(0xfff6e9,.32),s=>end(s,lo),s=>end(s,hi),seat,thickness,null,12);
    return obj;
  });

  return {bed,plate,chips,update({raise,lift,extent,flush,opening,travel,shine,white}){
    bed.position.y=lift;
    plate.position.y=raise;
    const separation=ease(.04,.6,raise);
    pink.opacity=.99-.14*separation;
    pink.emissiveIntensity=.05+.29*flush;
    glass.opacity=.54-.13*separation;
    glass.emissiveIntensity=.018+.06*separation;
    pearl.opacity=.965-.13*separation-.46*(1-white);
    pearl.emissiveIntensity=.038+.24*shine;
    coralInk.opacity=.42+.52*flush;
    edgeInk.opacity=.29+.42*separation;
    if(extent!==length){length=extent;resize();}
    matrix.visible=opening>.01;
    fresh.emissiveIntensity=.38*opening;
    retract(opening);
    growth.visible=travel>0&&travel<1;
    if(growth.visible){
      flow(travel);
      glow.opacity=.29*ease(0,.15,travel)*ease(1,.87,travel);
      front.opacity=glow.opacity*2.8;
    }
  }};
}
