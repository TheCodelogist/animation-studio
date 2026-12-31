import { small, large, onTrack, near, far, cupX } from './env.js'

export const clamp = x => Math.min(1,Math.max(0,x))
export const ramp = (f,a,b) => clamp((f-a)/(b-a))
export const ease = t => t*t*(3-2*t)
export const smooth = (f,a,b) => ease(ramp(f,a,b))
export const mix = (a,b,t) => a+(b-a)*t
const run = (x,r) => [x,onTrack(x,r),0]
const floor = r => .17+r
const rest = (side,r) => [side*cupX,floor(r),0]

// Two contacts per drop, first the slope (or its rounded end) and then
// the cup. The oscillation dies away without integrating any previous frames.
export function drop(r,age) {
  const blue = r===small
  const sign = blue ? -1 : 1
  const start = blue ? near : far
  const touch = blue ? 14 : 12
  const land = blue ? 23 : 19
  const x = blue ? -.72 : 1.34
  // Both beads touch the sloping face before clearing its bevel.
  const slope = 1.25/1.04
  const y = 1.94 - Math.abs(x)*slope + (r+.029)*Math.hypot(1,slope)
  const foot = blue ? -1.64 : 1.69
  if (age<=touch) {
    const u=clamp(age/touch)
    return [mix(start,x,u),mix(onTrack(start,r),y,u*(.12+.88*u)),0]
  }
  if (age<=land) {
    const u=(age-touch)/(land-touch)
    return [mix(x,foot,u),mix(y,floor(r),u*(.56+.44*u)),0]
  }
  const t=age-land
  return [sign*cupX + (foot-sign*cupX)*Math.cos(t*.29)*Math.exp(-.15*t),
    floor(r)+.22*Math.abs(Math.sin(t*.51))*Math.exp(-.23*t),0]
}

const smallHome=-3.901, bigHome=-5.614, strike=-1.3
// Find the horizontal separation for tangent spheres on the sloping rails.
let lo=strike-1,hi=strike
for(let i=0;i<32;i++) {
  const x=(lo+hi)/2
  if (Math.hypot(strike-x,onTrack(x,large)-onTrack(strike,small))>large+small) lo=x
  else hi=x
}
const hit=(lo+hi)/2
function overshoot(f) {
  if(f<=219) return run(mix(smallHome,strike,ramp(f,152,219)**1.32),small)
  if(f<223) return run(mix(strike,near,ramp(f,219,223)),small)
  if(f<=251) {
    const u=ramp(f,223,251)
    return [mix(near,1.79,u),mix(onTrack(near,small),floor(small),u*(.2+.8*u)),0]
  }
  const t=f-251
  return [cupX+(.11+.09*t)*Math.exp(-.17*t)*Math.cos(t*.24),
    floor(small)+.32*Math.abs(Math.sin(t*.43))*Math.exp(-.17*t),0]
}
function swing(f,start,end) {
  return -.047*smooth(f,start-4,start)+1.66*smooth(f,start,start+10)
    -.063*smooth(f,start+10,start+15)-1.55*smooth(f,end,end+10)
    +.04*Math.sin(Math.max(0,f-end-10)*.66)*Math.exp(-.35*Math.max(0,f-end-10))
}

export function poses(set,f) {
  let a=rest(-1,small), b=rest(1,large), front=0, back=0
  if(set==='question' || set==='result') {
    const age=set==='question'? 7.7+.85*smooth(f,0,31) :
      (f<592 ? mix(7.7,9,smooth(f,560,592)) : 9+(f-592)*.7)
    a=drop(small,age)
  } else if(set==='routes') {
    a=f<72 ? run(mix(-1.25,near,ramp(f,53,72)),small) : drop(small,f-72)
    b=f<95 ? run(mix(.32,far,ramp(f,54,95)**1.42),large) : drop(large,f-95)
  } else if(set==='together') {
    front=swing(f,143,218)
    back=swing(f,143,195)
    a=overshoot(f)
    b=run(f<=219 ? mix(bigHome,hit,ramp(f,152,219)**2.35)
      : mix(hit,-1.14,1-(1-ramp(f,219,274))**1.57),large)
  } else if(set==='separate'||set==='compare') {
    front=swing(f,274,305)+swing(f,334,367)
    back=swing(f,309,354)
    a=f<350 ? run(mix(smallHome,near,ramp(f,283,350)**1.68),small) : drop(small,f-350)
    b=run(mix(bigHome,near,ramp(f,318,379)**1.62),large)
  } else if(set==='fit') {
    a=f<424 ? run(mix(-1.99,near,ramp(f,390,424)),small) : drop(small,f-424)
    let x
    if(f<=462) x=mix(-4.2,near,smooth(f,390,462))
    else if(f<=499) x=near+.10*ramp(f,462,499)
    else x=mix(near+.10,far,ramp(f,499,540)**1.63)
    b=f<540 ? run(x,large) : drop(large,f-540)
    front=swing(f,371,437)
  }
  return {a,b,front,back}
}

export function moveRig(rig,set,f) {
  const {a,b,front,back}=poses(set,f)
  rig.front.rotation.x=-front
  rig.back.rotation.x=-back
  function move({node,contact},p,r) {
    node.position.set(...p)
    node.rotation.z=-(p[0]+6)/r+Math.max(0,2.8-p[1])*(r===small&&set!=='together'?1:-1)
    contact.position.x=p[0]
    contact.material.opacity=.46*(1-clamp((p[1]-floor(r))/.52))
    contact.visible=contact.material.opacity>.01
  }
  move(rig.lead,a,small)
  move(rig.follower,b,large)
  const weight=({question:0,routes:smooth(f,86,99),together:1-smooth(f,209,222),
    separate:smooth(f,299,313),compare:smooth(f,350,361),fit:smooth(f,442,463),
    result:.52*smooth(f,598,623)})[set] ?? 0
  const x=mix(a[0],b[0],weight), y=mix(a[1],b[1],weight)
  rig.softbox.position.set(x-.46,y+1.62,1.04)
  rig.softbox.intensity=1.45+(set==='result'?1.22*smooth(f,591,613):0)
  return {a,b}
}
