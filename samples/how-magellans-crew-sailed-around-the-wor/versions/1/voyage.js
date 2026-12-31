import * as THREE from 'three'
import {mix,ease,span,ink,red,compass,pin,dateRule} from './ink.js'
import {outward,crossing,islands,home} from './geography.js'
import {geo,polar} from './env.js'

function track(coords){
  const spline=new THREE.CatmullRomCurve3(coords.map(([x,y])=>new THREE.Vector3(x,y,0)))
  const pts=spline.getSpacedPoints(300)
  const at=u=>{
    const p=spline.getPointAt(Math.max(0,Math.min(1,u)))
    return [p.x,p.y]
  }
  function draw(v,u=1,size=1,arrow=false,solid=false){
    if(u<=.001)return at(0)
    let {g,line,path,place}=v
    let p=new Path2D()
    p.moveTo(...at(0))
    for(let i=1;i<300*u;i++)p.lineTo(pts[i].x,pts[i].y)
    let [x,y]=at(u)
    p.lineTo(x,y)
    g.save()
    if(!solid)g.setLineDash([27*size,18*size])
    g.translate(1*size,4*size)
    line(p,'#321D1470',14*size)
    g.translate(-1*size,-4*size)
    line(p,'#FFEFC3',15*size);line(p,'#AF2513',9*size);line(p,red,4*size)
    g.restore()
    if(arrow){
      let [a,b]=at(u-.01)
      place(x,y,size,()=>path('M13 0L-31 -19L-22 0L-31 19Z','#C92A15','#FFF0C3',3),1,Math.atan2(y-b,x-a))
    }
    return [x,y]
  }
  return {at,draw}
}
const departure=track([[1330,472],[1223,507],[1030,540],[850,538],[607,580]])
const south=track(outward.map(geo)), ocean=track(crossing.map(geo)),west=track(home.map(geo))
const mouth=track([[2170,17],[1870,182],[1720,324],[1570,381]])
const passage=track([[1570,381],[1489,368],[1340,449],[1245,447],[1067,570],[961,512],[944,416],[816,347],[645,376],[477,324],[231,326]])
const complete=track([...outward,...crossing.slice(1),...islands.slice(1),...home.slice(1)].map(polar))
const harbor=track([[556,1112],[768,859],[941,711],[1143,604],[1330,472]])
const hops=(f,a,b,h=.15)=>{
  const u=Math.min(1,Math.max(0,(f-a)/(b-a)))
  return mix(u,ease(0,1,u),.66)-h*Math.sin(u*Math.PI*6)/(Math.PI*6)
}

function spain(v,f,arrival){
  const {g,ship,face,label,beam,man,place,glow,line}=v
  let p=ease(48,84,f),r=ease(566,624,f)
  let ring=arrival?ease(612,647,f):ease(0,31,f)
  if(arrival){
    place(0,0,1,()=>departure.draw(v,.91,.79),.66)
    harbor.draw(v,mix(.32,1,r),.81)
  }else{
    departure.draw(v,.39+.34*hops(f,0,49)+.27*ease(49,106,f),.81)
  }
  pin(g,1330,472,13,ring)
  label('SPAIN',1516,253,65)
  label('Sanlúcar',1523,424,47,'script')
  line('M1343 468l55 -36h23',ink,2.3)
  if(!arrival){
    const x=1044-244*hops(f,0,49)-191*ease(49,106,f)
    let y=543-46*p-18*span(46,61,68,82,f)
    beam(x,y-128)
    ship(0,x,y,.78-.293*p)
    const fade=ease(47,65,f)
    face(0,168+41*fade-16*p,438,.91+.055*fade,fade*(1-ease(94,113,f)))
    for(let i=1;i<5;i++){
      let a=ease(55+i*3,69+i*3,f)
      let x=(i%2?782:1135)+(1-a)*150+(1-ease(70,110,f))*58
      ship(i,x,(i<=2?319:873)+(1-a)*28,.423*(.77+.23*a),a)
    }
    place(0,0,1,()=>label('Atlantic Ocean',577,756,47,'water'),1-ease(46,62,f))
  }else{
    const x=mix(908,1067,r),y=mix(712,522,r)
    beam(mix(595,1308,r),mix(590,475,r))
    ship(0,x,y,.72+.032*r,1,{east:true,crew:false})
    // Six men in each rank. The entrance sweeps from the shoreward file to the last man.
    for(let i=0;i<18;i++){
      const j=i%6,row=Math.floor(i/6)
      const a=ease(560+row*5+(5-j)*1.85,570+row*5+(5-j)*1.85,f)
      man(i,295+j*73,493+row*160+23*(1-a),1.04,a)
    }
    place(0,0,1,()=>{
      glow(1340,457,215,166,'#FFEF9975')
      line('M1310 448l-14 -23M1334 440l4 -28M1354 455l23 -16','#AB5417',4)
    },span(612,623,630,647,f))
  }
}

function cloves(v){
  const {place,line,path,oval,glow,wash,label}=v
  place(313,512,1,()=>{
    for(let i=0;i<3;i++)glow(0,11,340,235,'#FFF0C8E0')
    for(let i=0;i<3;i++)place((i-1)*47,28,1,()=>{
      path('M-7 4L-16 -83L-35 -105L-9 -98L0 -125L12 -100L33 -106L15 -78L7 5Z',wash(-14,0,15,0,ink,'#A65A2F','#4F2917'),ink,3)
      oval(0,-104,20,21,wash(-18,-124,21,-88,'#F3BF66','#9F4722',ink),ink,2)
      line('M-2 -4L-7 -82','#F4B968',2.1)
    },1,(i-1)*.48)
    label('Spice Islands',0,90,53,'script')
    line('M-164 135H164','#B3602D',2)
    path('M-11 135L0 128L11 135L0 142Z',red,ink,1.5)
  })
}
function atlantic(v,f){
  const {g,screen,label,beam,ship,k,place}=v
  const u=.10+.9*hops(f,104,144)
  let [x,y]=south.draw(v,u,k,true)
  pin(g,-64,-368,11*k)
  place(0,0,1,()=>{
    label('SOUTH',-596,-1,43);label('AMERICA',-596,52,43)
  },1-ease(116,123,f))
  place(0,0,1,()=>label('AFRICA',198,-152,50),1-ease(128,134,f))
  label('Atlantic Ocean',-65,154,50,'water')
  beam(x,y)
  ship(0,x,y,.445*k)
  screen(()=>cloves(v),span(106,115,134,146,f))
}
function strait(v,f){
  let {g,k,beam,ship,scoutBoat,label,place}=v
  const entry=ease(140,167,f)
  const [x0,y0]=mouth.draw(v,.52+entry*.48,.9*k)
  // Lower the boat at the bow, then pull clear on the first stroke.
  const u=.08+.065*ease(192,200,f)+.855*hops(f,196,245,.08)
  const retreat=ease(247,269,f)
  const sail=ease(255,280,f)
  const [x,y]=passage.at(u*(1-retreat))
  if(f>=192)passage.draw(v,u,.79*k,true)
  if(f>255)passage.draw(v,sail,1.02*k)
  label('PATAGONIA',1067,155,58)
  place(0,0,1,()=>label('Tierra del Fuego',1320,683,42,'script',338),1-ease(219,224,f))
  place(0,0,1,()=>label('Pacific Ocean',189,171,61,'water'),ease(208,231,f))
  const [sx,sy]=sail>0?passage.at(sail):[x0,y0]
  beam(mix(sx,x,ease(191,205,f)),mix(sy,y,ease(191,205,f)))
  ship(0,sx,sy,.51-.17*ease(173,208,f))
  if(f>=192)scoutBoat(x,y,.446,retreat>0,span(192,201,260,264,f))
  if(f>=238)place(0,0,1,()=>pin(g,231,326,12,ease(240,265,f)),ease(238,245,f))
}
function pacific(v,f){
  const {g,k,label,place,face,beam,ship}=v
  const u=hops(f,269,321,.36)
  const [x,y]=ocean.draw(v,u,k*.92,true)
  place(0,0,1,()=>label('Pacific Ocean',-1540,429,64,'water'),1-ease(319,332,f))
  label('SOUTH',-574,-32,40);label('AMERICA',-574,18,40)
  label('AUSTRALIA',-2260,267,41)
  place(0,0,1,()=>{
    pin(g,-2150,-135,8)
    label('Marianas',-2101,-389,37,'water')
    label('Philippines',-2370,-389,44,'script')
  },span(292,308,319,331,f))
  ship(0,x,y,.485*k,1-ease(321,335,f))
  place(0,0,1,()=>{
    pin(g,-2360,-103,12,ease(337,364,f))
    label('Mactan',-2344,-207,46,'script')
  },ease(322,333,f))
  beam(mix(x,-1748,ease(320,341,f)),y)
  let a=span(318,336,351,365,f)
  face(0,-1705-47*ease(318,365,f),-84,.814+.052*ease(326,357,f),a)
}
function moluccas(v,f){
  const {g,label,beam,ship,face,glow,place,line}=v
  const a=hops(f,359,411), leak=ease(434,460,f),go=ease(495,529,f)
  const x=mix(235,472,a)-345*go,y=mix(340,534,a)+123*go
  const tx=mix(1770,1545,a)+22*leak,ty=mix(302,533,a)+38*leak
  const e=span(469,487,502,522,f)
  place(0,0,1,()=>{
    label('SPICE ISLANDS',1031,153,63)
    pin(g,825,443,12,ease(396,424,f))
    label('Tidore',930,403,44,'script')
  },1-ease(474,497,f))
  beam(mix(mix(849,tx,ease(421,441,f)),x,ease(469,498,f)),485)
  ship(0,x,y,.845+.08*a,1,{wind:ease(491,509,f)})
  ship(1,tx,ty,.87+.22*leak,1-ease(467,484,f),{leak,crew:true})
  place(0,0,1,()=>{
    label('Victoria',x,y+111,52,'water')
    place(0,0,1,()=>label('Trinidad',tx,ty+114,52,'water'),1-ease(426,440,f))
  },span(379,400,428,441,f)+span(474,487,494,512,f))
  if(leak>0)place(tx+76,ty,1,()=>{
    glow(0,0,137,89,'#FDE693BD')
    for(let i=0;i<3;i++)line('M'+(-43+45*i)+' 71l'+((i-1)*19)+' 35','#AD2412',6)
  },span(434,446,457,469,f))
  face(1,1338-93*e,434,.971,e)
  for(let i=0;i<4;i++){
    let u=(f-489-i*2)/20
    place(x+492-236*u,y-330+46*i,1,()=>{
      line('M0 0q-119 5 -187 -10q-46 -12 -19 -32q21 -13 27 7','#FFFCDF',4)
    },span(0,.22,.64,1,u))
  }
}
function africa(v,f){
  const {g,ship,k,label,beam,place}=v
  const u=.044+.692*hops(f,514,562,.08)
  const [x,y]=west.draw(v,u,k,true)
  beam(x,y)
  label('AFRICA',186,-67,54)
  label('Indian Ocean',793,-61,51,'water')
  label('AUSTRALIA',1339,258,41)
  place(0,0,1,()=>{
    label('Cape of Good Hope',445,550,40,'script')
    pin(g,183,345,10,ease(546,568,f))
  },ease(537,549,f))
  ship(0,x,y,.491*k,1,{wind:1})
}
function finish(v,f){
  const {place,g,face,disc,beam,label,k}=v
  let u=ease(649,708,f)
  let angle=-.45*(1-u)-.022*ease(708,745,f)
  disc(angle)
  place(0,0,1,()=>{
    complete.draw(v,1,1.04*k)
    for(let t of [.13,.38,.57,.81,.95]){
      const [x,y]=complete.at(t),[X,Y]=complete.at(t-.004)
      place(x,y,k,()=>v.path('M14 0L-16 -12L-10 0L-16 12Z','#BC2413','#FFF3CA',2),1,Math.atan2(y-Y,x-X))
    }
    pin(g,...polar(outward[0]),12*k,ease(682,721,f))
    pin(g,...polar(islands.at(-1)),7*k)
    place(0,0,1,()=>{
      v.line('M20 180L53 194',ink,1.8)
      label('SPAIN',110,197,26)
      label('AFRICA',115,247,25)
      label('ASIA',148,-22,26)
      label('Pacific Ocean',-151,-358,30,'water')
    },ease(673,698,f))
  },1,angle)
  beam(-32+142*u,173-256*u)
  const a=ease(675,701,f)
  face(1,-772,-86,.775,a)
  face(0,772,-86,.775,a)
  place(0,0,1,()=>{
    label('1522',-772,282,56)
    label('1519',772,282,56)
  },a)
}

export function animate(begin){
  return {update(t,frame,camera,set){
    const v=begin(camera,t),f=frame
    const year={port:1519,atlantic:1519,strait:1520,pacific:1521,spice:1521,cape:1522,arrival:1522}
    if(set==='port'||set==='arrival')spain(v,f,set==='arrival')
    if(set==='atlantic')atlantic(v,f)
    if(set==='strait')strait(v,f)
    if(set==='pacific')pacific(v,f)
    if(set==='spice')moluccas(v,f)
    if(set==='cape')africa(v,f)
    if(set==='loop')finish(v,f)
    if(year[set])v.screen(()=>{
      dateRule(v.g,String(year[set]),Math.min(f/646,1))
      compass(v.g,1743,839,1.04)
    })
  }}
}
