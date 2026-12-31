import { Field, randomStream, group, ease, mix, tau, ink, ice, blue, frost, indigo,
  violet, rose, pink, pearl, amber } from './light.js'

const {sin,cos,exp,sqrt,PI}=Math
export const sites=[
  [-4.96,.49,-.25],[-3.89,-1.28,.36],[3.87,1.41,.24],[5.03,-.26,-.38]
]
export const arm=(r,i)=>3.92*Math.log(r+.48)+PI*i+.085*sin(5*r+i)

export function spiral(scene,height) {
  const disc=group(scene,'spiral'), plane=group(disc,'arms')
  const r=randomStream(7294), g=r.g, stars=new Field(), glow=new Field(), lanes=new Field()
  for(let i=0;i<182000;i++){
    const d=.12+4.62*sqrt(r()), u=r(), a=arm(d,i%2)
    const offset=u<.24?tau*r():g()*(.096+.092/d)+(u>.76?.67+.12*sin(6*d):0)
    const x=d*cos(a+offset),y=d*sin(a+offset),z=g()*(.035+.019*d)
    const grain=.38*sin(5*x+sin(11*y))+.31*cos(8*y+cos(6*x))+.26*sin(x*19+y*17)
    const dust=.15+.85*ease(.03,.39,Math.abs(sin(2*(offset+.25+.12*grain))))
    const power=(1-ease(3.1,4.78,d))*(.45+.94*exp(-.56*d))*dust*
      (.95+.64*grain)*(u<.24?.38:1)
    const tint=d<1.6+g()*.42?(r()<.44?amber:pearl):r()<.54?indigo:r()<.75?frost:violet
    stars.dot(x,y,z,tint,.008+.009*r(),power*(.19+.64*r()**3))
    if(i%13===0) glow.dot(x,y,z,tint,.09+r()*.21,.026*power,1)
    if(r()<.0011 && power>.15) glow.dot(x,y,z,tint,.09+.28*r()**3,.56+.63*r(),3)
  }
  for(let i=0;i<1150;i++){
    const d=.69+3.61*r(), a=arm(d,i%2)+.115*g()+(i%5===0?.69:0)
    const x=d*cos(a), y=d*sin(a), z=.075*g(), w=.014+.083*r()
    const tint=r()<.2?pink:r()<.5?ice:frost
    for(let j=0;j<38;j++) stars.dot(x+w*g(),y+w*g(),z+g()*.028,tint,.012,
      (.084+.21*r())*(tint===pink?1.65:1))
    glow.dot(x,y,z,tint,.12+3*w,.047,1)
    if(i%13===0) glow.dot(x,y,z,tint,.21,.88,3)
  }
  for(let i=0;i<19800;i++) {
    const w=.2+.72*r()
    stars.dot(w*g(),w*g(),.21*g(),r()<.4?pearl:amber,.012,.31*r())
  }
  for(const [size,power,tint] of [[3.9,.26,rose],[2.3,.43,amber],[1.24,.85,amber],[.79,1,pearl],[.39,1,pearl]])
    glow.dot(0,0,0,tint,size,power,1)
  // Extinction is strongest just inside each arm. Split it into discrete
  // clumps so the luminous spurs can be seen through breaks in the lanes.
  for(let i=0;i<2300;i++){
    const d=.39+3.84*r(), a=arm(d,i%2)+(i%3?-.247:.26)+.052*sin(13*d+i%2)+.046*g()
    const w=.025+.094*r()**2, depth=(1-ease(2.8,4.2,d))*(i%3?.26:.14)*r()
    for(let j=0;j<4;j++) lanes.dot(d*cos(a)+w*g()*.5,d*sin(a)+w*g()*.5,.12+.04*g(),
      ink,w*(1.7+1.5*r()),depth,1)
  }
  const drawStars=stars.finish(plane,'stellarDisc',height,{floor:1.2,order:6})
  const drawGlow=glow.finish(plane,'nucleus',height,{order:7})
  const drawDust=lanes.finish(plane,'dustLanes',height,{dust:true,order:8})
  return (t,zoom,alpha,distanceScale=1)=>{
    disc.visible=alpha>.001
    disc.position.set(...sites[1]).multiplyScalar(zoom)
    disc.scale.setScalar((1-.953*zoom)*distanceScale)
    disc.rotation.set(-1.01+.16*zoom+.04*sin(2*t),-.12,.4+.12*zoom,'ZXY')
    plane.rotation.z=.42+.33*t+.43*zoom
    drawStars(alpha*(1-.42*zoom),t)
    drawGlow(alpha,t)
    drawDust(alpha,t)
  }
}

// Resolved members of a cluster, with individual inclinations, bulges
// and winding arms. The unresolved members use elliptical light profiles.
function member(f,r,x,y,z,radius,a,tilt,warm) {
  const c=cos(a),s=sin(a), g=r.g
  for(let j=0;j<840;j++) {
    const d=.03+.97*r()**.72, b=arm(4*d,j%2)+g()*.17+(j%5===0?tau*r():0)
    const u=radius*d*cos(b),v=radius*d*sin(b)*tilt
    const col=d<.34?pearl:j%13===0?pink:warm?rose:j%2?frost:indigo
    f.dot(x+c*u-s*v,y+s*u+c*v,z+radius*.1*g(),col,
      .012+r()*.024,(1-d*d)*(.19+.62*r()))
  }
  f.dot(x,y,z,amber,radius*.94,.85,2,-1,-a,1.3)
  f.dot(x,y,z,warm?amber:ice,radius*2.9,.19,1)
  f.dot(x,y,z,pearl,radius*.24,1,1)
}

export function clusters(scene,height) {
  const map=group(scene,'pairs'), r=randomStream(91628),g=r.g
  const clouds=sites.map(([x,y,z],i)=>{
    const core=group(map,'cluster'+(i+1))
    core.position.set(x,y,z)
    const f=new Field(), mist=new Field()
    const mass=[.89,1.08,1.02,.86][i], turn=[.58,-.47,.34,-.96][i]
    const cool=i===0||i===3
    for(let j=0;j<5500;j++){
      const d=(.1+.65*r()**2)*mass, a=g()*d, b=g()*d*.77
      const X=a*cos(turn)-b*sin(turn), Y=a*sin(turn)+b*cos(turn), Z=g()*d*.78
      const c=r()<.32?amber:r()<.45?frost:r()<.66?indigo:violet
      f.dot(X,Y,Z,c,.013+.033*r()**3,.19+.66*r()**3)
      if(j%10===0) mist.dot(X,Y,Z,c,.23+.62*r(),.014,1)
      if(j%37===0) f.dot(X,Y,Z,c,.19+.37*r()**2,.57+r()*.47,3)
    }
    for(let j=0;j<138;j++){
      const d=.25+.61*r(), a=g()*d, b=g()*d*.81, h=g()*d
      const c=r()<.37?amber:r()<.43?ice:frost
      f.dot(a,b,h,c,.07+.34*r()**3,.33+.62*r(),2,0,r()*PI,1.35+r()*2.6)
    }
    member(f,r,0,0,0,.52*mass,turn,.58,!cool)
    for(let j=0;j<9;j++){
      const a=j*2.4+i, d=.49+r()*.74
      member(f,r,d*cos(a),d*sin(a)*.82,.39*g(),.095+.15*r(),r()*PI,.19+.69*r(),j%3===0)
    }
    mist.dot(0,0,0,blue,4.9,.36,1)
    mist.dot(0,0,0,cool?indigo:violet,2.6,.24,1)
    mist.dot(0,0,0,cool?ice:rose,1.1,.27,1)
    f.dot(0,0,.12,pearl,1.12,.84,3)
    const stars=f.finish(core,'members'+i,height,{wander:.009,order:5})
    const halo=mist.finish(core,'halo'+i,height,{order:4})
    return (t,alpha,pulse)=>{
      core.rotation.set(.044*sin(t*.48+i),.097*cos(.51*t+i),.033*sin(.65*t+i))
      stars(alpha*(1+.52*pulse),t)
      halo(alpha*(1+1.25*pulse),t)
    }
  })
  return (t,alpha,left,right)=>{
    map.visible=alpha>.001
    clouds.forEach((draw,i)=>draw(t,alpha,i<2?left:right))
  }
}
