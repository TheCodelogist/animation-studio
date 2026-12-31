// X points along the exit, -Z along the approach. Distances are metres.
export const PI = Math.PI, turn = PI / 2
export const red = '#E71024', blue = '#1353C7', gold = '#FFC328',
  grey = '#58595D', ink = '#0B1018', white = '#F7FAFF'
export const clamp = x => Math.max(0, Math.min(1,x))
export const mix = (a,b,k) => a+(b-a)*k
export function smooth(a,b,x) {
  const u=clamp((x-a)/(b-a))
  return u*u*(3-2*u)
}
export function span(f,a,b,c,d) {return smooth(a,b,f)*(1-smooth(c,d,f))}

export function arc(s,r,c=0) {
  const h=turn*clamp(s/(r*turn))
  return {x:c-r*Math.cos(h)+Math.max(0,s-r*turn),
    z:c-r*Math.sin(h)-Math.min(0,s),h}
}
export function offset(p,d) {
  return {x:p.x+d*Math.cos(p.h),z:p.z+d*Math.sin(p.h),h:p.h}
}
export const inside = s=>arc(s,10)
// Solve for the circle tangent to both outside straights and the inside apex.
export const radius=(18.1*Math.SQRT2-10)/(Math.SQRT2-1)
export const center=radius-18.1, length=radius*turn
export function wide(s) {
  const p=arc(s,radius,center)
  if(s<0) {
    const u=clamp((s+23)/22)
    p.x+=4.1*(1-u*u*(3-2*u))
    p.h=-Math.atan(4.1*6*u*(1-u)/22)
  }
  return p
}
// The blue tyres cannot generate the requested curvature at the replay speed.
export const slideRadius=21
export function slide(s) {
  const a=arc(s,slideRadius)
  return {x:a.x-10+slideRadius,z:a.z,h:a.h}
}
export const skidAngle=s=>.263*smooth(.72,10.7,s)
export function rearAxle(path,s) {
  const p=path(s),h=p.h+(path===slide?skidAngle(s):0)
  return {x:p.x-1.476*Math.sin(h),z:p.z+1.476*Math.cos(h),h}
}

export function action(f,shot) {
  let r=0,b=0, lift=0, slip=0, twin=false, route=inside, spin=0
  if(shot==='chase') r=(f-51)*.52
  if(shot==='slide') {
    twin=true
    // Equal travel per frame. Brake the replay clock smoothly into the hold.
    const k=Math.max(0,Math.min(f,255)-218)
    b=f<218 ? (f-218)*.226 : .226*k+.004*k*k-.000012*k*k*k
    if(f>248) {
      const d=Math.min(1,(f-248)/7)
      b=10.056+2.58*(d-.5*d*d)
    }
    r=b+9.25
    slip=skidAngle(b)/.263
    route=slide
    lift=.62*smooth(247,261,f)
  }
  if(shot==='line') {
    r=f<284 ? (f-284)*.48 :
      f<321 ? (f-284)*length/74 : length/2+(f-321)*length/98
  }
  if(shot==='grip'||shot==='run') {
    twin=true
    r=19.8
    b=-4.2
    lift=1.12*smooth(385,403,f)+.11*span(f,399,403,403,411)+
      .48*span(f,437,468,500,523)
    lift*=1-smooth(590,603,f)
    if(f>603) {
      const q=f-603
      const tail=Math.min(18,Math.max(0,q-47))
      const d=q<12 ? q*q/24 : Math.min(41,q-6)+tail-tail*tail/36
      r+=.87*d
      b+=.48*d
      spin=.024*Math.sin(q*.65)*Math.exp(-q*.16)
    }
  }
  return {r,b,lift,slip,twin,route,spin,a:wide(r),o:route(b)}
}
