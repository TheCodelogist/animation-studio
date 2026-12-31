import * as T from 'three'
import {group,box,drum,ring,oval,line,rod,plane,flat,std,texture,radial,lens,red,blue,ivory,ink,PI,tau,smooth,pulse} from './env.js'

function star(c,x,y,size,strength){
  c.save()
  c.translate(x,y)
  c.globalAlpha=strength
  c.globalCompositeOperation='lighter'
  radial(c,0,0,size*3,[[0,'#ffffffff'],[.1,'#d9eeff99'],[.38,'#b0d7ff31'],[1,'#93c5fd00']])
  for(let i=0;i<8;i++){
    c.rotate(PI/4)
    const r=size*(i%2?2.28:1.04)
    const g=c.createLinearGradient(0,0,r,0)
    g.addColorStop(0,'white');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g
    c.beginPath();c.moveTo(0,-size*.16)
    c.quadraticCurveTo(r*.22,-size*.037,r,0)
    c.quadraticCurveTo(r*.22,size*.037,0,size*.16)
    c.fill()
  }
  radial(c,0,0,size*.47,[[0,'white'],[.42,'white'],[1,'#ffffff00']])
  c.restore()
}

function display(body,s){
  const g=group(body,'photoScreen',-.51,0,.805)
  box(g,s.nickel,0,0,0,3.77,2.47,.14,.066)
  box(g,s.rubber,0,0,.05,3.73,2.43,.15,.073)
  const map=texture(1200,720,()=>{})
  const screen=plane(g,flat('white',{map}),0,0,.129,3.54,2.124)
  screen.name='starImage'
  const c=map.image.getContext('2d')
  return (f,turn)=>{
    const spread=smooth(73,96,f)
    const clear=smooth(542,572,f)
    const a=(.63+.12*smooth(44,61,f)+.25*spread)*(1-smooth(.02,.81,turn))*(1-clear)
    const b=smooth(.64,1,turn)*(1-clear)
    c.fillStyle=ink;c.fillRect(0,0,1200,720)
    radial(c,600,360,690,[[0,'#253046'],[.66,'#161c2a'],[1,'#0c101a']])
    // Four ground-glass framing corners, with enough space for the halo.
    c.strokeStyle='#dedfdf9c';c.lineWidth=4
    for(const x of [-1,1])for(const y of [-1,1]){
      c.save();c.translate(600,360);c.scale(x,y)
      c.beginPath();c.moveTo(447,248);c.lineTo(516,248);c.lineTo(516,186);c.stroke()
      c.restore()
    }
    // Leave the lower part of the display clear for the caption line.
    c.save()
    c.translate(0,-90)
    for(const [amount,hue,hot] of [[a,red,'#ff5261'],[b,'#397df9',blue]]){
      if(amount<.005)continue
      c.save();c.globalAlpha=Math.min(1,amount*4)
      const r=35+153*amount
      radial(c,600,360,r*1.43,[[0,hue+'22'],[.39,hue+'55'],[.59,hue+'db'],[.69,hot],[.75,hue+'f8'],[.88,hue+'69'],[1,hue+'00']])
      radial(c,600,360,r*1.12,[[0,'#ffffff'],[.18,'#fff8efea'],[.38,hot+'63'],[1,hue+'00']])
      c.restore()
    }
    const blur=Math.max(a,b)
    const flash=pulse(551,566,567,585,f)
    radial(c,600,360,52+blur*102,[[0,'white'],[.27,'#ffffffed'],[.6,'#d8edff45'],[1,'#d8edff00']])
    star(c,600,360,89+20*pulse(28,41,42,56,f)+flash*28,1-.65*blur)
    c.restore()
    map.needsUpdate=true
  }
}

// The camera looks down -Z. Its front group opens into a cutaway as the
// helical focusing ring moves away from the film plane.
function barrel(body,s){
  const axis=group(body,'objective',-.45,0,-.69)
  axis.rotation.y=PI/2
  const collar=group(axis,'focusBarrel')
  const shell=s.black.clone(), grip=s.rubber.clone(), ribs=s.steel.clone()
  for(const m of [shell,grip,ribs]){m.transparent=true;m.depthWrite=false}
  function band(p,m,x,w,r){
    const q=drum(p,m,x,0,0,r,w)
    q.rotation.z=-PI/2
    return q
  }
  band(axis,s.nickel,.095,.16,1.32)
  band(axis,s.black,.255,.19,1.27)
  band(axis,shell,1.08,1.52,1.23)
  band(collar,grip,1.62,1.14,1.28)
  for(let i=0;i<88;i++){
    const t=i*tau/88
    rod(collar,ribs,[1.13,1.28*Math.sin(t),1.28*Math.cos(t)],[2.1,1.28*Math.sin(t),1.28*Math.cos(t)],.022)
  }
  band(collar,s.nickel,2.19,.065,1.294)
  band(collar,s.rouge,2.25,.055,1.284)
  band(collar,s.black,2.34,.14,1.29)
  const crown=lens(collar,s,'cameraGlass')
  crown.position.x=1.92;crown.scale.setScalar(.8)
  const flint=lens(collar,s,'cameraDoublet',2)
  flint.scale.set(.8,.8,.8);flint.rotation.y=PI
  flint.position.x=1.53
  crown.rotation.y=PI
  const cut=group(axis,'cutaway')
  const rays=[]
  for(const k of [-1,1])for(const [col,r] of [[red,1.96],['#478df5',1.42]]){
    const m=flat(col)
    const beam=drum(cut,m,0,0,0,.021,1)
    rays.push({beam,r,k})
  }
  return (f,turn)=>{
    const open=pulse(105,134,197,207,f)
    collar.rotation.x=-1.8*turn
    collar.position.x=.54*turn
    shell.opacity=grip.opacity=1-.91*open
    ribs.opacity=1-.975*open
    for(const m of [shell,grip,ribs])m.depthWrite=open<.01
    flint.visible=f>450
    cut.visible=open>.38
    for(const {beam,r,k} of rays){
      const end=new T.Vector3(-r,-k*.91,0)
      beam.position.set(1.92+collar.position.x,k*.91,0).addScaledVector(end,.5)
      beam.scale.y=end.length()
      beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.normalize())
    }
  }
}

function photographer(parent,s){
  const skin=std('#be7853',.56), nail=std('#e3a588'), hair=std('#302329',.5), silk=std('#88a9ce',.64)
  const head=group(parent,'photographer',3.26,1.28,3.08)
  head.rotation.y=.91
  oval(head,silk,0,-2.92,.45,2.14,1.73,1.51)
  oval(head,skin,0,-1.74,.09,.68,1.14,.73)
  oval(head,skin,0,-.15,-.12,1.13,1.52,1.26)
  oval(head,skin,0,-.42,-1.31,.17,.18,.23)
  oval(head,hair,0,.33,.29,1.27,1.56,1.28)
  oval(head,hair,.02,1.38,1.33,.85,.88,.82)
  oval(head,s.rouge,0,1.26,1.07,.81,.19,.76).rotation.x=-.68
  for(let i=0;i<6;i++){
    const u=i*.1
    line(head,hair,[[-.3-u,1.07,-.86],[-.87-u*.46,.82,-.7+u],[-1.12-u*.26,.45,-.18+u],[-1.1,.52,.62],[-.44,1.16,1.25]],.145)
  }
  oval(head,skin,-1.075,-.28,-.15,.22,.42,.29)
  ring(head,s.nickel,-1.23,-.72,-.18,.235,.044).rotation.y=PI/2
  oval(head,s.ceramic,-1.255,-.5,-.18,.083)
  line(head,hair,[[-.81,.19,-1.02],[-.57,.261,-1.18],[-.37,.225,-1.27]],.042)
  const eye=oval(head,s.rubber,-.604,-.085,-1.18,.083,.127,.065)
  // A fixed grip and a thumb rolling on the milled edge of the wheel.
  const hand=group(parent,'grip')
  line(hand,silk,[[3.92,-2.48,3.72],[3.59,-1.89,2.13],[3.17,-.97,.97]],.64)
  line(hand,skin,[[3.2,-1,.97],[3.02,-.63,.7],[2.78,.04,.22]],.46)
  oval(hand,skin,2.77,.07,.1,.58,1.08,.77)
  for(let i=0;i<4;i++){
    const y=.99-i*.435
    line(hand,skin,[[2.88,y-.12,.23],[2.92,y,-.45],[2.6,y+.045,-.89],[2.2,y+.02,-.94]],.207)
  }
  const thumb=group(hand,'thumb',1.54,1.68,0)
  line(thumb,skin,[[1.19,-1.26,.43],[1.04,-.65,.61],[.77,-.22,.66],[.42,.037,.59]],.235)
  oval(thumb,skin,.405,.055,.58,.29,.208,.235).rotation.z=-.52
  oval(thumb,nail,.34,.142,.767,.16,.11,.044).rotation.z=-.48
  return (f,turn)=>{
    thumb.rotation.y=.23-.71*turn
    thumb.position.y=1.68+.046*pulse(110,119,122,135,f)
    head.position.y=1.28-.16*pulse(58,107,545,580,f)+.066*smooth(573,605,f)
    head.rotation.x=-.34+.08*smooth(568,608,f)
    eye.scale.y=.127*(1-.91*pulse(76,79,80,83,f))
  }
}

export function photograph(set,s){
  const key=s.room(set,-2.32)
  // Recessed observatory window. The distant source and the image share
  // the same diffraction pattern.
  box(set,s.cream,0,1.8,-8.01,19,6.5,.5,.24)
  box(set,s.steel,0,1.8,-7.81,18.57,6.09,.25,.12)
  const sky=texture(3072,992,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    g.addColorStop(0,'#111521');g.addColorStop(.7,'#2a3650');g.addColorStop(1,'#56647c')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    star(c,w*.475,h*.57,35,1)
  })
  plane(set,flat('white',{map:sky}),0,1.8,-7.66,18.4,5.94)
  s.shadow(set,.1,-2.31,0,7,4,.3)
  drum(set,s.steel,0,-2.23,0,1.68,.14)
  drum(set,s.cream,0,-2.085,0,1.79,.229,1.84)
  drum(set,s.nickel,0,-1.804,0,.44,.4,.55)
  box(set,s.black,0,-1.515,0,2.35,.22,1.23,.1)
  const body=group(set,'cameraBody')
  box(body,s.rubber,0,0,0,5.13,2.83,1.56,.216)
  box(body,s.cream,0,1.154,0,5.16,.6,1.58,.139)
  box(body,s.nickel,0,.876,0,5.145,.053,1.554,.026)
  box(body,s.nickel,0,-1.324,0,5.09,.181,1.5,.087)
  box(body,s.black,-.46,1.433,0,1.35,.69,1.59,.187)
  box(body,s.rubber,-.46,1.445,.802,1.22,.649,.21,.1)
  box(body,s.steel,-.46,1.445,.919,.845,.427,.062,.03)
  box(body,std('#142133',.115,.46),-.46,1.445,.959,.708,.337,.045,.022)
  const paint=display(body,s), focus=barrel(body,s)
  for(const [x,y,r,m] of [[1.966,-.28,.461,s.steel],[1.966,-.28,.355,s.black],[1.966,-.28,.194,s.nickel],[1.73,.581,.116,s.rouge],[2.16,.581,.116,s.black],[1.94,-1,.104,s.steel]]){
    const b=drum(body,m,x,y,.817+(.5-r)*.22,r,.127)
    b.rotation.x=PI/2
  }
  drum(body,s.nickel,-1.869,1.508,0,.394,.129)
  drum(body,s.black,-1.869,1.586,0,.35,.065)
  drum(body,s.rubber,1.54,1.46,0,.659,.103)
  const dial=group(body,'focusDial',1.54,1.693,0)
  drum(dial,s.black,0,0,0,.602,.395)
  drum(dial,s.nickel,0,.203,0,.585,.027)
  drum(dial,s.black,0,.219,0,.531,.021)
  for(let i=0;i<60;i++){
    const a=i*tau/60, sin=Math.sin(a), cos=Math.cos(a)
    drum(dial,s.steel,sin*.598,-.03,cos*.598,.019,.294)
    if(i%2===0)box(dial,i===0?s.rouge:s.cream,sin*.444,.235,cos*.444,i===0?.059:.02,.012,i%6===0?.143:.063,.004).rotation.y=a
  }
  box(body,s.rouge,1.54,1.459,.707,.061,.018,.137,.008)
  const pose=photographer(set,s)
  const bounce=new T.PointLight(red,0,4);bounce.position.set(-.53,.19,1.65);set.add(bounce)
  return f=>{
    const turn=-.047*pulse(111,119,119,129,f)+.622*smooth(119,150,f)+.378*smooth(163,189,f)+.018*pulse(184,190,190,196,f)
    dial.rotation.y=.24-1.58*turn
    paint(f,turn);pose(f,turn);focus(f,turn)
    key.intensity=.57+.6*pulse(106,136,187,199,f)+.36*smooth(549,575,f)
    bounce.color.set(f>500?ivory:turn>.7?blue:red)
    bounce.intensity=.15+.24*pulse(50,87,93,135,f)+.64*pulse(550,565,568,585,f)
  }
}
