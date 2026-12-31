import {mix,ease} from './env.js';

const {abs,PI,sin,cos,hypot,atan2}=Math;
const tau=2*PI;
export const windowAt=(f,a,b,c,d)=>ease(a,b,f)*(1-ease(c,d,f));

// All three Carthaginian arms share a tangent at each joint of the oval.
export function ring(i,press) {
  const a=tau*i/25, rx=4.54-.34*press,rz=2.83-.29*press;
  return {
    x:rx*sin(a), z:-1.22-rz*cos(a),
    yaw:-atan2(rz*sin(a),rx*cos(a)),w:.248*hypot(rx*cos(a),rz*sin(a))
  };
}

// Wheel in single file around the Roman rear. Distance along the arc
// controls both the spacing of the riders and their heading.
export function cavalry(i,f,goal) {
  const n=12-abs(i),s=Math.sign(i),t=f-(s<0?3:0);
  const chase=.55*ease(466,530,t)+.45*ease(529,550,t);
  const gallop=ease(541,620,t);
  const distance=-1.13+chase+8.64*gallop-n*(.9+.1*gallop);
  const a=Math.min(PI/2,Math.max(0,(distance-.35)/2.33));
  const x=4.84+2.33*cos(a)-Math.max(0,distance-.35-2.33*PI/2);
  const z=Math.min(.35,distance)+2.33*sin(a);
  const turn=ease(585+n*1.6,617+n,t);
  const hit=ease(604+n,631+n,t);
  const close=hit+.04*sin(PI*ease(631+n,641+n,t));
  return {
    x:s*mix(x,abs(goal.x),turn), z:mix(z,goal.z,close),
    yaw:mix(-s*a,goal.yaw,ease(593,624+n,t)),
    w:mix(.98,goal.w,hit),d:mix(1,.97,hit),
    lift:.032*sin(PI*gallop)*Math.pow(sin(t*.49+n),2)
  };
}

export function deploy(units,f) {
  const squeeze=.43*ease(667,689,f)+.57*ease(699,726,f);
  const pivot=ease(432,452,f)-.055*windowAt(f,422,430,430,438);
  const wheel=ease(448,474,f)+.038*sin(PI*ease(474,484,f));
  const press=ease(192,253,f), crowd=ease(335,390,f);
  for(const u of units) {
    const {kind,i,row}=u, s=Math.sign(i),k=abs(i), q=i/4;
    const goal=ring(i,squeeze);
    let x,z,yaw=0,w=1,d=1;
    u.lift=0;
    if(kind==='center'||kind==='legion') {
      // Each file touches the bowed front at a different instant.
      const bend=ease(193+13*q*q,252,f);
      const yieldZ=mix(-.84-1.32*q*q,-2.85+.69*q*q,bend)
        -.074*(1-q*q)*sin(bend*PI*4)*sin(PI*bend);
      if(kind==='center') {
        x=mix(i*1.096,goal.x,crowd);
        z=mix(yieldZ,goal.z,crowd);
        yaw=mix(q*mix(.54,-.32,bend),goal.yaw,crowd);
        w=mix(1,goal.w,crowd);
      } else {
        const r=(row-2)/2;
        const start=ease(16+row*1.6+k*.66,43+row*1.6+k*.66,f);
        const array=ease(33,91,f), pack=ease(119+row*2,149+row*2,f);
        const push=ease(174+row,199+row,f);
        const follow=ease(191+row*1.4,252+row*1.4,f);
        const rush=ease(332+row*1.5,386+row,f);
        const compact=ease(411,473,f);
        const interval=1.095-.059*array-.039*pack-.049*rush;
        const depth=.84-.047*array-.047*pack;
        x=i*interval;
        z=1.13-.86*start+.066*windowAt(f,9,17,17,24)-.295*push+depth*row
          +(-2.01+.69*q*q)*follow
          -.067*(1-q*q)*sin(bend*PI*4)*sin(PI*bend)
          +.096*windowAt(f,320,331,331,343);
        // A slight lead from the gold standard, followed by the files behind.
        z-=.095*windowAt(f,12,29,37,58)*(1-abs(q))*(1-.18*row);
        z=mix(z,-3.19+1.29*q*q+row*(.77-.089*q*q),rush);
        yaw=PI-q*(.275*press+.12*rush)*(1-.14*row);
        w=.99-.041*rush; d=1-.081*q*q*rush;
        const spacing=(.88-.07*squeeze)*(1-.243*r*r);
        // The shorter outer ranks need less curvature to keep clear
        // of the longer rank immediately behind them.
        const front=(1.77-.17*squeeze)*(1-(.325-.102*abs(r))*q*q);
        x=mix(x,i*spacing,compact);
        z=mix(z,-1.22+r*front,compact);
        yaw=mix(yaw,PI+.32*q*r,compact);
        w=mix(w,spacing*.977,compact);
        d=mix(d,(1.07-.26*q*q)*(1-.088*squeeze),compact);
      }
    } else if(kind==='wing') {
      const j=k-5;
      x=mix(s*(5.65+.135*sin(pivot*PI)),goal.x,wheel);
      z=mix(-2.17+1.12*j,goal.z,wheel);
      yaw=mix(-s*pivot*PI/2,goal.yaw,wheel);
      w=mix(1-.09*sin(pivot*PI),goal.w,wheel);
      d=1-.085*sin(pivot*PI);
      u.lift=.041*Math.max(0,sin(PI*pivot));
    } else if(kind==='flee') {
      // The last horse reaches peak speed on "driven" and clears frame on "off".
      const panic=ease(492,535,f),run=ease(543-3*k,581-3*k,f);
      x=s*(7.16-.43*run+(k===1?.09:-.14)*panic);
      z=.14+(k-1)*1.04+.34*panic+4.4*run;
      yaw=PI+s*(PI-.155)*ease(493+3*k,536+3*k,f);
      w=d=1-ease(570,574,f)*.999;
    } else {
      Object.assign(u,cavalry(i,f,goal)); continue;
    }
    Object.assign(u,{x,z,yaw,w,d});
  }
}
