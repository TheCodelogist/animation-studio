import * as T from 'three'
import {C,print,put,block,group,layer,fade,stroke,dot,rect,type,size,lerp,ramp,pop} from './paper.js'
const {ink,sea,white,gold,skin,blue,east,west,pink}=C
const road=x=>-55+7*Math.sin((x-41)*.018)
const green='#247365'
function house(p,x,red){
  const g=group(p,x,-101,2)
  const roof=red?'#d83d43':blue, trim=red?east:sea
  const ground=print(g,0,0,0,164,118,c=>{
    for(const [a,b,h] of [[-58,36,68],[54,36,49],[65,36,35]]){
      rect(c,a-2,b-h*.6,4,h*.6,ink)
      for(let j=0;j<3;j++){
        const y=b-h+j*h*.18,r=h*(.16+j*.03)
        stroke(c,`M${a} ${y}l${-r} ${h*.43}h${r*2}Z`,j===0?'#479883':green,ink,1.25)
      }
    }
    rect(c,-45,34,90,7,'#efe0b1',ink,1.5,2)
    rect(c,17,-40,11,28,'#ae6143',ink)
    rect(c,15,-44,15,6,white,ink)
    for(let i=-1;i<=1;i+=2){
      for(let k=0;k<3;k++) dot(c,i*(33+6*k),31+k,7-k,green,ink)
      for(let k=0;k<6;k++)dot(c,i*(30+k*3),30+Math.sin(k*3.8)*3,1.5,k%2?gold:white)
    }
  },1.45)
  ground.renderOrder=1
  block(g,0,10,2,72,47,4,'#fff3d7')
  const roofShape=new T.Shape()
  roofShape.moveTo(-44,7);roofShape.lineTo(0,43);roofShape.lineTo(44,7)
  roofShape.lineTo(37,4);roofShape.lineTo(0,33);roofShape.lineTo(-37,4)
  roofShape.closePath()
  put(g,new T.Mesh(new T.ExtrudeGeometry(roofShape,{depth:4,bevelEnabled:false}),new T.MeshLambertMaterial({color:roof})),0,0,4)
  print(g,0,-2,9,100,102,c=>{
    stroke(c,'M-36 36V-5L0-34L36-5V36Z',white,ink,1.8)
    stroke(c,'M-35 3L0-25L35 3V-4L0-33L-35-4Z','#e6cead',null)
    stroke(c,'M-45-6L0-44L45-6L40 0L0-33L-40 0Z',roof,ink,2)
    stroke(c,'M-42-6L0-41L42-6',null,trim,2.2)
    dot(c,0,-13,7,trim,ink,1.6)
    stroke(c,'M-6-13H6M0-19V-7',null,white,1.5)
    rect(c,-8,9,16,27,roof,ink,1.4,1)
    rect(c,-5,12,10,9,'#a2e0e7',ink,1)
    dot(c,4,27,1.4,gold)
    for(const a of [-23,23]){
      rect(c,a-9,7,18,17,trim,ink,1.3)
      rect(c,a-6,7,12,17,'#ade3ec',ink,1.4)
      rect(c,a-6,16,12,7,gold)
      stroke(c,`M${a} 8V23M${a-6} 16h12`,null,ink,1.25)
      rect(c,a-9,23,18,3,'#e4c799',ink)
    }
  },0)
  return g
}
export function face(c,x,y,s,hair,complexion=skin,glasses=false){
  c.save();c.translate(x,y);c.scale(s,s)
  dot(c,0,-1,10.8,hair,ink,1.2)
  dot(c,-9,1,2.5,complexion,ink,1)
  dot(c,9,1,2.5,complexion,ink,1)
  dot(c,0,1,9.2,complexion,ink,1.15)
  stroke(c,'M-10-1Q-11-11 0-11Q10-11 10-1Q5-2 3-6Q-3-1-10-1Z',hair,ink,1.1)
  for(const i of [-1,1]){
    if(glasses) dot(c,i*3.7,1.1,3.4,'#ffffff73',ink,1)
    dot(c,i*3.6,1,1,ink)
    dot(c,i*6,4.5,1.3,'#ee7064')
  }
  stroke(c,'M-2.5 5Q0 8 2.5 5',null,ink,1.1)
  c.restore()
}
function meet(t){
  return ramp(t,1.29,2.06)-ramp(t,2.91,3.23)+ramp(t,26.74,27.47)
}
function grandma(p){
  const g=group(p,-121,-50,12,'grandma')
  const a=group(g,10,-25,1,'wave')
  print(a,4,-6,1,22,32,c=>{
    stroke(c,'M-6 10L3-4L9-1L1 13Z',blue,ink,1.3)
    dot(c,6,-7,4.6,skin,ink,1.3)
    stroke(c,'M4-5L.5-9',null,skin,2)
  },.35)
  print(g,0,-29,3,48,68,c=>{
    rect(c,-11,23,9,6,ink,null,0,3)
    rect(c,2,23,9,6,ink,null,0,3)
    stroke(c,'M-14 24L-11-3Q0-12 11-3L14 24Z',blue,ink,1.6)
    stroke(c,'M-10-4Q-17-1-17 11L-10 12L-7 4',sea,ink,1.3)
    dot(c,-14,13,3.5,skin,ink)
    stroke(c,'M-10-4L0 5L10-4',pink,ink,1)
    for(let i=0;i<3;i++)dot(c,0,9+i*5,1.15,gold)
    dot(c,-7,-24,7,'#d5d4d8',ink,1.4)
    face(c,0,-13,1.23,'#f7f5eb',skin,true)
  },.84)
  layer(g,14)
  layer(a,23)
  g.scale.setScalar(1.16)
  a.scale.setScalar(1.11)
  return t=>{
    fade(g,1-ramp(t,6.33,6.71)+ramp(t,8.46,8.8))
    a.rotation.z=lerp(-.4+.45*Math.sin(t*11)*(.28+.72*(1-ramp(t,2,3)+ramp(t,25,26.6))),-1.49,ramp(meet(t),.72,1))
    g.rotation.z=.032*Math.sin(5*t)
  }
}
function cap(c){
  face(c,0,0,1,ink)
  stroke(c,'M-11-5Q-10-16 0-15Q10-15 11-5Z',gold,ink,1.4)
  rect(c,-15,-7,25,3,gold,ink,1,1)
  dot(c,0,-16,2.8,east,ink)
}
function child(p,body){
  const passenger=print(body,14,-31,2,23,24,c=>{c.scale(.68,.68);cap(c)},0,7)
  const kid=group(p,0,0,18,'child')
  const feet=[-1,1].map(i=>{
    const leg=group(kid,i*3,-10,1)
    print(leg,0,5,1,13,15,c=>{
      rect(c,-2.5,-6,5,10,blue,ink,1.1)
      rect(c,-5,2,8,4,ink,null,0,2)
    },.25)
    return leg
  })
  print(kid,0,-23,3,35,50,c=>{
    stroke(c,'M-7 15L-8 4L-15 1L-13-4L-5-1H6L13 9L9 12L6 8L7 15Z',gold,ink,1.4)
    dot(c,-14,-2,2.5,skin,ink,1)
    dot(c,11,11,2.5,skin,ink,1)
    stroke(c,'M-7-1L-1 6L6-1Z',east,ink,1)
    c.translate(0,-7);cap(c)
  },.6)
  layer(kid,22)
  return (t,carX)=>{
    const u=meet(t)
    const leaving=ramp(u,0,.21)
    const step=Math.sin(u*5*Math.PI)
    passenger.material.opacity=1-leaving
    size(kid,leaving*(.74+.46*ramp(u,.02,.29))*(1-ramp(t,2.57,2.8)+ramp(t,3,4)))
    kid.position.x=lerp(carX+14,-96,u)
    kid.position.y=lerp(53,49,u)+Math.abs(step)*3
    kid.rotation.z=.13*Math.sin(u*Math.PI)+.06*step
    feet[0].rotation.z=.65*step
    feet[1].rotation.z=-.65*step
  }
}
function motor(p){
  const g=group(p,0,0,14,'familyCar')
  const body=group(g,0,0,0)
  print(body,0,-23,1,96,56,c=>{
    stroke(c,'M-42 15V5Q-41 0-27-2L-15-19Q-13-22-7-22H20Q24-22 26-18L34-3Q42-2 42 6V16Z',sea,ink,2)
    stroke(c,'M-23-2L-12-18H1V-2ZM5-18H20L29-2H5Z','#eef7ef',ink,1.45)
    face(c,-8,-9,.66,'#582f24')
    rect(c,-41,1,82,4,white,ink,.8)
    rect(c,-44,10,88,6,'#e4dfca',ink,1.5,2)
    rect(c,-42,2,6,6,gold,ink,1,2)
    rect(c,37,1,5,7,east,ink)
    rect(c,13,5,6,1.6,ink)
    stroke(c,'M0 2V11',null,ink,1)
    stroke(c,'M-11-23H20',null,ink,1.6)
    rect(c,-6,-27,20,5,'#c1693d',ink,1,1)
  },1)
  const wheels=[-26,26].map(x=>print(g,x,-8,3,20,20,c=>{
    dot(c,0,0,8.5,ink);dot(c,0,0,5,white)
    dot(c,0,0,2,blue);dot(c,0,-3.5,1,sea)
  },.25))
  const arrive=child(p,body)
  layer(g,18)
  return (t,close)=>{
    const open=ramp(t,.04,1.38),pass=ramp(t,7.73,9.82),last=ramp(t,25.22,26.84)
    const drive=t<3?open:t<12?pass:last
    const x=lerp(142,t>=3&&t<12?-57:-31,drive)+4*Math.sin(Math.PI*ramp(t,25,25.35))
    arrive(t,x)
    g.position.set(x,-road(x),14)
    size(g,(1-.26*close)*(1-ramp(t,2.54,2.9)+ramp(t,3.3,3.79)))
    g.rotation.z=-.116*Math.cos((x-41)*.018)
    body.position.y=Math.sin(drive*37)*Math.sin(Math.PI*drive)*1.35
    body.rotation.z=.037*Math.sin(drive*3*Math.PI)
    wheels.forEach(w=>w.rotation.z=-x/8.5)
  }
}
function crossing(p){
  // Hinge on the north verge so the boom clears the captions as it opens.
  const g=group(p,44,-108,7,'crossing')
  const pivot=group(g,0,0,1,'gateArm')
  print(pivot,0,29,1,14,70,c=>{
    rect(c,-5,-33,10,66,white,ink,1.6,2)
    for(let j=-31;j<25;j+=13)stroke(c,`M-4 ${j}l8 4v6l-8-4Z`,east,null)
  },1)
  print(g,0,0,4,30,32,c=>{
    rect(c,-11,-10,22,24,blue,ink,1.6,3)
    rect(c,-9,-13,18,20,gold,ink,1.5,2)
    dot(c,0,-3,5,white,ink,1.4);dot(c,0,-3,2,ink)
  },.8)
  layer(g,16)
  return t=>{
    size(g,pop(t,3.12,.43)*(1-ramp(t,24.77,25.44)))
    pivot.rotation.z=-1.55*ramp(t,7.39,7.98)+.09*ramp(t,7.21,7.4)*(1-ramp(t,7.4,7.55))-.075*Math.sin(Math.PI*ramp(t,7.92,8.17))
  }
}
export function citizen(c,i){
  const hair=[ink,'#863e25','#e7ab3e','#452536','#d7dee2'][i%5]
  const clothes=[blue,sea,'#742f59',white,gold,'#de5642'][i%6]
  stroke(c,'M-10 14L-9 1Q-8-6 0-6Q9-6 10 2L11 14Z',clothes,ink,1.5)
  stroke(c,'M-5-3L0 3L5-3',i%2?pink:gold,ink,1)
  face(c,0,-7,.79,hair,i%4===3?'#bd7950':skin,i%5===4)
}
function march(p){
  const crowd=group(p,141,-115,6,'marchers')
  const people=Array.from({length:13},(_,i)=>{
    const x=i<7?(i-3)*20:(i-9.5)*22
    const m=print(crowd,x,0,2+i*.18,28,36,c=>citizen(c,i),.5)
    m.renderOrder=11+i*.1
    return m
  })
  const signs=[-48,0,48].map((x,i)=>{
    const pole=group(crowd,x,-1,3,['peace','travelSign','suitcase'][i])
    print(pole,0,-31,1,74,73,c=>{
      rect(c,-1.7,-16,3.4,48,white,ink,1)
      const w=i===1?68:40
      rect(c,-w/2,-33,w,32,i===1?gold:white,ink,1.6,1)
      c.translate(0,-17)
      if(!i){
        dot(c,0,0,12,null,sea,2)
        stroke(c,'M0-12V12M-8 8L0 0L8 8',null,sea,2)
      }else if(i===1){
        type(c,'FREEDOM',0,-6,10.8,ink,'bold','Arial')
        type(c,'TO TRAVEL',0,6.5,10.2,ink,'bold','Arial')
      }else{
        rect(c,-5,-11,10,7,null,ink,2,2)
        rect(c,-13,-7,26,16,east,ink,1.6,2)
        for(const a of [-8,6])rect(c,a,-7,2,16,ink)
      }
    },.84,6).renderOrder=11.65
    return pole
  })
  return t=>{
    const leave=1-ramp(t,6.4,6.96)
    size(crowd,leave)
    people.forEach((m,i)=>{
      const f=pop(t,3.68+.052*i)
      size(m,f)
      m.position.y=(i<7?12:-6)+Math.sin(t*6+i*2)*1.3
      m.position.x=(i<7?(i-3)*20:(i-9.5)*22)+(1-f)*60
    })
    signs.forEach((m,i)=>{
      size(m,pop(t,[4.43,4.83,5.62][i]))
      m.rotation.z=(1-i)*.17+.038*Math.sin(4*t+i)
      m.position.y=(i===1?10:-1)+2*Math.sin(5*t+i)
    })
  }
}
function names(p){
  function label(x,y,str,w,h){
    const m=print(p,x,y,2,w,h*1.7,c=>type(c,str,0,0,h,ink,'bold'),0,4,str.replaceAll(' ',''))
    return m
  }
  const germany=label(31,-204,'Germany',240,40)
  const w=label(-115,-177,'West Germany',263,30)
  const e=label(183,-177,'East Germany',240,30)
  const towns=[['Hamburg',0,-255],['Berlin',245,-152],['Frankfurt',-95,89],['Leipzig',171,-34]]
  const marks=towns.map(([str,x,y],i)=>print(p,x,y,1,166,66,c=>{
    dot(c,0,0,3.3,ink)
    type(c,str,i===3?42:0,i===3?14:-16,19,ink,'normal')
  },0,4))
  return t=>{
    const separate=ramp(t,2.75,3.3)-ramp(t,23.85,24.47)
    const show=1-ramp(t,3.29,3.68)+ramp(t,8.8,9.06)
    fade(germany,1-ramp(t,2.63,3.14)+ramp(t,25.66,26.25))
    fade(w,show*separate);fade(e,show*separate)
    const cities=1-ramp(t,2.64,2.96)+ramp(t,9.38,9.75)
    // Hamburg clears the date tab later than the rest of the atlas.
    const hamburg=1-ramp(t,2.64,2.96)+ramp(t,10.15,10.47)-ramp(t,11.1,11.35)+ramp(t,23,23.32)
    marks.forEach((m,i)=>fade(m,i===0?hamburg:i===1?cities*(1-separate):cities))
  }
}
export function family(p){
  const a=house(p,-187,true),b=house(p,221,false)
  const wave=grandma(p),car=motor(p),bar=crossing(p),protest=march(p),places=names(p)
  const track=print(p,20,-55,3,450,48,c=>{
    c.translate(-20,55)
    const path=new Path2D()
    for(let x=-185;x<=221;x++)path.lineTo(x,road(x))
    stroke(c,path,null,'#7a492e',10)
    stroke(c,path,null,white,8)
    for(let x=-178;x<220;x+=10)dot(c,x,road(x),1.88,ink)
    for(const x of [-185,221])dot(c,x,road(x),5,gold,ink,2)
  },.55)
  track.renderOrder=4
  return t=>{
    const close=ramp(t,3.18,3.87)-ramp(t,8.55,9.15)
    size(a,1-close);size(b,1-close)
    wave(t);bar(t);protest(t);car(t,close);places(t)
  }
}
