import {C,layer,group,print,rect,stroke,dot,type,pop,ramp,size,lerp,fade} from './paper.js'
import {citizen} from './family.js'
import {atlas} from './atlas.js'
const {white,ink,east,west,gold,blue,sea,skin}=C

function parliament(p,x,y,isEast){
  const g=group(p,x,y,3,isEast?'eastChamber':'westChamber')
  const color=isEast?east:west
  print(g,0,-34,1,147,91,c=>{
    rect(c,-56,-12,112,50,'#c7ae8e',ink,1.8)
    for(let i=-2;i<=2;i++)rect(c,i*21-5,3,10,26,blue,ink,1,5)
    for(let i=0;i<6;i++){
      const a=-52.5+21*i
      rect(c,a-5,-9,10,39,white,ink,1.35)
      rect(c,a+2,-8,2,35,'#dbc7ab')
      rect(c,a-7,-9,14,5,white,ink)
      rect(c,a-7,26,14,5,white,ink)
    }
    rect(c,-62,31,124,6,white,ink,1.35)
    rect(c,-66,37,132,5,white,ink,1.35)
    rect(c,-63,-15,126,6,white,ink,1.5)
    stroke(c,'M-69-15L0-42L69-15Z',white,ink,2)
    stroke(c,'M-49-19L0-37L49-19Z',color,ink,1.1)
    dot(c,0,-26,6.5,white,ink)
    for(const [i,col] of [ink,'#e53532',gold].entries())rect(c,-4,-30+i*2.6,8,2.6,col)
  },1.25)
  const members=[]
  for(let row=0;row<2;row++){
    const n=7-row
    for(let i=0;i<n;i++){
      const a=i-(n-1)/2,b=a*18
      const bench=group(g,b,25+row*19-a*a*1.55,4+row*2.4)
      print(bench,0,0,1,26,38,c=>{
        rect(c,-10,-7,20,21,color,ink,1,4)
        c.scale(.84,.84)
        citizen(c,i+row*4+(isEast?0:1))
      },.4)
      const arm=group(bench,6,-1,1.5)
      print(arm,2,-8,0,13,23,c=>{
        rect(c,-2,-4,5,15,blue,ink,1,1)
        dot(c,1,-6,3.7,skin,ink,1)
        rect(c,-3,-4,7,3,white,ink,.75)
      },.23)
      layer(bench,8+row*4)
      layer(arm,9+row*4)
      members.push({bench,arm,i:members.length})
    }
    const rail=print(g,0,31+19*row,6+3*row,154,43,c=>{
      const w=row===0?68:59
      stroke(c,`M-${w}-15Q0 16 ${w}-15v10Q0 27 -${w}-5Z`,blue,ink,1.6)
      stroke(c,`M-${w}-14Q0 17 ${w}-14`,null,gold,2)
    },.55)
    rail.renderOrder=10+4*row
  }
  return {g,animate(t,enter,vote){
    size(g,pop(t,enter,.41))
    for(const {bench,arm,i} of members){
      size(bench,pop(t,enter+.12+i*.029,.24))
      const up=pop(t,vote+.021*(i%6),.29)
      size(arm,up)
      arm.rotation.z=-.86+.49*up+.065*Math.sin(t*6+i)
    }
  }}
}
function approval(p,x,y,name,r=20){
  const g=group(p,x,y,17,name)
  print(g,0,0,1,r*2.5,r*2.5,c=>{
    c.scale(r/20,r/20)
    dot(c,0,0,20,gold,ink,1.7)
    dot(c,0,0,16.9,null,ink,.85)
    stroke(c,'M-10-1L-3 7L11-8',null,ink,4.8)
  },.87).renderOrder=24
  return (t,a)=>{
    size(g,pop(t,a,.28))
    g.rotation.z=.34*(1-ramp(t,a,a+.37))
  }
}
function voting(p){
  const g=group(p,100,-106,2,'poll')
  const voters=[[-61,-20],[60,-22],[-75,10],[75,9]].map(([x,y],i)=>{
    const q=print(g,x,y,1,34,48,c=>{c.scale(1.28,1.28);citizen(c,i+2)},.85)
    q.renderOrder=3
    return q
  })
  print(g,0,1,4,102,74,c=>{
    stroke(c,'M-43-17H43V30H-43Z',white,ink,2)
    rect(c,32,-16,10,45,'#dbc8ad')
    rect(c,-47,-21,94,9,blue,ink,1.5,1)
    stroke(c,'M-47-21L-39-32H39L47-21Z','#abc7dc',ink,1.65)
    rect(c,-28,-28.5,56,4,ink,null,0,1)
    dot(c,0,8,15,east,ink,1.4)
    stroke(c,'M-7 7L-2 13L8 2',null,white,3.5)
  },1.1)
  const slips=[0,1,2].map(i=>{
    const slip=group(g,0,-26,5,'ballot'+i)
    print(slip,0,-19,1,40,40,c=>{
      rect(c,-18,-19,36,38,white,ink,1.5)
      for(let n=0;n<3;n++){
        const b=n*10-10
        rect(c,-13,b-3,6,6,null,ink,.9)
        rect(c,-3,b-1,16,2,blue)
        if(n===i)stroke(c,`M-14 ${b-4}l8 8m-8 0l8-8`,null,east,2.3)
      }
    },.4).renderOrder=8+i
    return slip
  })
  return t=>{
    size(g,pop(t,11.46,.47)*(1-ramp(t,15.29,15.89)))
    voters.forEach((q,i)=>{
      const f=pop(t,11.54+i*.1,.39)
      size(q,f)
      q.rotation.z=(1-f)*.27+.032*Math.sin(t*5+i)
    })
    slips.forEach((q,i)=>{
      const a=11.86+.47*i
      const f=ramp(t,a,a+.44), drop=ramp(t,a+.39,a+.65)
      size(q,1.2*pop(t,a,.24))
      q.position.x=(i%2?55:-55)*(1-f)
      q.position.y=26+16*Math.sin(f*Math.PI)
      q.rotation.z=(i%2?-.55:.5)*(1-f)
      const m=q.children[0]
      m.scale.y=Math.max(.001,1-drop)
      m.position.y=19*(1-drop)
      m.material.map.repeat.y=1-drop
      m.material.map.offset.y=drop
      q.visible=q.visible&&drop<.997
    })
  }
}
function pieces(p){
  const halves=[false,true].map(e=>{
    const q=print(p,97,-135,7,160,168,c=>{
      c.scale(.20,.20);c.translate(-33,75)
      if(!e){
        c.save()
        stroke(c,atlas.de,west,ink,10)
        c.globalCompositeOperation='destination-out'
        stroke(c,atlas.east,ink,ink,4)
        c.restore()
        stroke(c,atlas.divide,null,ink,9)
      }else{
        c.clip(atlas.de)
        stroke(c,atlas.east,east,ink,10)
      }
    },1,5,e?'eastPiece':'westPiece')
    q.renderOrder=e?19:18
    return q
  })
  return t=>{
    const f=ramp(t,17.41,17.99)
    halves.forEach((q,i)=>{
      const enter=pop(t,i?16.46:15.89,.51)
      size(q,enter)
      q.position.x=97+(i?1:-1)*(26*(1-f)+2*Math.sin(Math.PI*ramp(t,17.23,17.5)))
      q.position.y=139+(i?1:-1)*4*(1-f)
      q.rotation.z=(i?-.12:.06)*(1-f)
    })
  }
}
export function election(p){
  const vote=voting(p),chamber=parliament(p,271,-130,true)
  const fit=pieces(p)
  const yes=approval(p,334,-161,'easternVote',21)
  return t=>{
    vote(t);chamber.animate(t,13.04,16.11);fit(t);yes(t,16.29)
  }
}

function signature(p,x,y,i){
  const path=i===0?[[0,6],[8,-3],[7,5],[4,8],[6,-2],[12,-9],[15,-7],[12,0],[8,5],[12,4],[18,-2],[15,5],[21,0],[22,3],[28,-5],[25,4],[36,0],[43,1],[17,8],[49,4]]:
    [[0,5],[8,-8],[6,3],[15,-6],[12,4],[18,-1],[21,3],[29,-6],[26,-8],[24,0],[24,4],[34,-1],[31,4],[40,0],[47,0],[14,7],[49,5]]
  const pen=group(p,x,y,15,i?'eastPen':'westPen')
  print(pen,0,-47,1,24,100,c=>{
    stroke(c,'M0 47L-6 31H6Z',gold,ink,1.2)
    dot(c,0,37,1.5,ink)
    stroke(c,'M0 47V37',null,ink,.8)
    rect(c,-6,-44,12,76,blue,ink,1.5,4)
    rect(c,-5,-37,10,7,i?east:west)
    rect(c,-4,-26,2,47,'#76acc4')
    for(const b of [-39,-30,22,27])rect(c,-6,b,12,2,gold)
  },.82).renderOrder=23
  // Each stroke grows from the preceding pen position, including the flourish.
  const lines=path.slice(1).map(([a,b],k)=>{
    const [u,v]=path[k],d=Math.hypot(a-u,b-v)
    const m=print(p,x+u,y+v,9,d+2,4,c=>stroke(c,`M${-d/2} 0h${d}`,null,blue,1.6),0,7)
    m.renderOrder=21
    m.rotation.z=-Math.atan2(b-v,a-u)
    return {a,b,u,v,m}
  })
  return t=>{
    const start=19.36+i*.13
    const progress=ramp(t,start,start+.63)*lines.length
    let px=0,py=0
    lines.forEach(({a,b,u,v,m},k)=>{
      const f=Math.min(1,Math.max(0,progress-k))
      m.visible=f>0;m.scale.x=f
      m.position.x=x+lerp(u,a,f/2);m.position.y=-y-lerp(v,b,f/2)
      if(f>0){px=lerp(u,a,f);py=lerp(v,b,f)}
    })
    const s=i?1:-1
    const lift=1-ramp(t,18.94,start)+ramp(t,start+.61,start+.94)
    pen.position.x=x+px+84*s*lift;pen.position.y=-y-py+36*lift
    pen.rotation.z=-s*(.77+.21*lift)+.053*Math.sin(progress*2)
    size(pen,1-lift*lift)
  }
}
export function agreement(p){
  const paper=group(p,41,-153,4,'treaty')
  print(paper,0,0,2,170,186,c=>{
    rect(c,-78,-86,159,174,'#d5ba8b',ink,1.7)
    rect(c,-81,-89,159,174,white,ink,1.55)
    rect(c,-74,-82,145,160,null,'#996845',.92)
    rect(c,-71,-79,139,154,null,'#c5a37c',.6)
    for(let i=0;i<3;i++)rect(c,-12,-72+i*3,24,3,[ink,'#df3338',gold][i])
    type(c,'Unification',-1,-50,16)
    type(c,'Treaty',-1,-33,16)
    stroke(c,'M-57-21H54',null,'#a2875e',1)
    for(let i=0;i<5;i++){
      const y=-14+i*5.1
      rect(c,-57,y,i===4?77:111,1.25,'#948975')
    }
    for(const x of [-31,29])rect(c,x-26,31,52,.85,'#938675')
    stroke(c,'M-46 58H43M-23 63H20',null,'#a2875e',1)
  },1.42).renderOrder=18
  const pens=[signature(paper,-56,21,0),signature(paper,4,21,1)]
  const parliamentW=parliament(p,-125,-147,false)
  const parliamentE=parliament(p,207,-147,true)
  const seals=[approval(paper,-33,49,'westSeal',16),approval(paper,30,49,'eastSeal',16)]
  return t=>{
    const slide=ramp(t,18.67,19.16)
    paper.position.y=153-36*(1-slide)
    paper.scale.setScalar(lerp(.38,.89,slide))
    paper.rotation.z=-.17*(1-slide)+.019*Math.sin(Math.PI*ramp(t,19.06,19.45))
    pens.forEach(draw=>draw(t))
    parliamentW.animate(t,20.19,21.04)
    parliamentE.animate(t,20.31,21.16)
    seals.forEach((seal,i)=>seal(t,21.07+i*.27))
  }
}
