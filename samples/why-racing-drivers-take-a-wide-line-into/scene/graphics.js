import * as T from 'three'
import {red,blue,white,ink,gold,wide,inside,offset,rearAxle,length,radius,slideRadius,clamp,mix,smooth,span} from './lines.js'

// At the illustrated speed the smallest attainable radius is slideRadius.
// Normalise lateral demand v²/r by the common maximum v²/slideRadius.
const redLoad=slideRadius/radius,blueLoad=slideRadius/10

const bound=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
export function graphics(c,W,H) {
  const v=new T.Vector3()
  let view
  function point(p,y=.05) {
    v.set(p.x,y,p.z).project(view)
    return [(1+v.x)*960,(1-v.y)*540]
  }
  function fade(a,fn) {
    if(a<=0)return
    c.save();c.globalAlpha*=a;fn();c.restore()
  }
  function path(ps,fill,stroke,width) {
    c.beginPath()
    ps.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function rect(x,y,w,h,color) {
    c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  function slash(x,y,w,h,color){
    path([[x+11,y],[x+w+11,y],[x+w,y+h],[x,y+h]],color)
  }
  function circle(x,y,r,color,stroke=0) {
    c.beginPath();c.arc(x,y,r,0,2*Math.PI)
    if(stroke){c.lineWidth=stroke;c.strokeStyle=color;c.stroke()}
    else {c.fillStyle=color;c.fill()}
  }
  function text(value,x,y,size,color=white,align='left',italic=false,outline=0) {
    c.font=(italic?'italic ':'')+'900 '+size+'px Arial, Helvetica, sans-serif'
    c.textAlign=align;c.textBaseline='middle'
    if(outline){
      c.strokeStyle=ink;c.lineWidth=outline;c.strokeText(value,x,y+1)
    }
    c.fillStyle=color;c.fillText(value,x,y)
  }
  function hair(ps,color=white) {
    path(ps,null,'#0409158c',5)
    path(ps,null,color,2.4)
  }
  function connect([x,y],[tx,ty],color) {
    const dir=Math.sign(tx-x)
    hair([[x,y],[tx-dir*36,ty],[tx,ty]])
    circle(x,y,8,ink)
    circle(x,y,6,white)
    circle(x,y,4,color)
  }
  function replay(paused) {
    slash(94,66,204,60,'#00000099')
    slash(96,63,200,57,paused?gold:red)
    const fg=paused?ink:white
    for(let i=0;i<2;i++) {
      const x=121+i*15
      if(paused)rect(x,81,8,21,fg)
      else path([[x,80],[x+14,91],[x,102]],fg)
    }
    text(paused?'PAUSE':'REPLAY',164,93,28,fg,'left',true)
  }
  function note(p,title,x,y,color,a) {
    fade(a,()=>{
      const w=title.length*26+50
      const left=bound(x-w/2,86,1836-w)
      const cy=bound(y+12*(1-a),157,800)
      const end=bound(p[0],left,left+w)
      connect(p,[end,cy+32],color)
      rect(left,cy+29,w,6,ink)
      rect(left,cy+29,w,4,color)
      text(title,left+w/2,cy,46,white,'center',false,7)
    })
  }
  function speedPanel(x,y,isRed,speed,p,alpha,grip=0,demand=0,sideLeader=false) {
    fade(alpha,()=>{
      const color=isRed?red:blue
      const w=365
      if(p) {
        const edge=bound(p[0],x+12,x+w-12)
        if(sideLeader){
          const joint=[x-110,p[1]+36]
          hair([p,joint,[x-40,y+72],[x,y+72]])
          circle(...p,8,ink);circle(...p,6,white);circle(...p,4,color)
        }else if(p[1]>y+110||p[1]<y){
          connect(p,[edge,p[1]>y+110?y+101:y],color)
        }else connect(p,[x+(isRed?w:0),y+49],color)
      }
      slash(x-3,y+3,w+6,104,'#00040c66')
      slash(x,y,w,102,'#080e19f2')
      slash(x+10,y+11,84,63,color)
      text(isRed?'27':'08',57+x,y+44,40,white,'center',true)
      text(String(Math.round(speed)),x+207,y+46,68,white,'right',true)
      text('KM/H',x+225,y+54,32,white,'left',true)
      for(let j=0;j<29;j++)rect(x+14+11.7*j,y+85,9,8,j<speed/3?color:'#f7faff45')
      fade(grip,()=>{
        rect(x,y+102,w,109,'#080e19ec')
        const limit=150, amount=mix(1,isRed?redLoad:blueLoad,demand)
        text(demand>.45?'Grip needed':'Grip limit',x+20,y+133,31,white)
        const bx=x+20, by=y+165
        for(let j=0;j<32;j++) {
          const d=j*10.3
          const fill=d<amount*limit?(d>limit?gold:color):'#f7faff29'
          rect(bx+d,by,8,21,fill)
        }
        rect(bx+limit-2,by-9,4,40,white)
        path([[bx+limit-8,by-12],[bx+limit+8,by-12],[bx+limit,by-4]],white)
      })
    })
  }
  // Same scale and same crossbar for both inward force arrows.
  function arrow(p,amount,color,k) {
    if(k<=0)return
    const [x,y]=point(p,.17)
    const [x2,y2]=point(offset(p,1),.17)
    const a=Math.atan2(y2-y,x2-x)
    const l=86*amount
    c.save();c.translate(x,y);c.rotate(a)
    fade(k,()=>{
      rect(83,-36,6,72,ink)
      rect(85,-35,3,70,white)
      const tip=22+(l-22)*k
      path([[0,-9],[tip-22,-9],[tip-22,-21],[tip+3,0],[tip-22,21],[tip-22,9],[0,9]],color,white,3)
      circle(0,0,10,ink);circle(0,0,7,color)
      rect(85,-33,3,66,white)
    })
    c.restore()
  }
  function routeCallout(s,title,k,delta,up) {
    const p=point(wide(s))
    const a=clamp(k*2.1)*smooth(10,145,Math.min(p[0],1920-p[0]))
    fade(a,()=>{
      circle(...p,15+15*(1-k),ink,7)
      circle(...p,15+15*(1-k),gold,4)
      note(p,title,p[0]+delta,p[1]+up,gold,a)
    })
  }
  return (f,shot,m,cam)=>{
    view=cam
    c.save()
    c.scale(W/1920,H/1080)
    c.lineJoin='round';c.lineCap='round'
    const rim=c.createRadialGradient(960,473,310,960,473,1170)
    rim.addColorStop(0,'#070e1600')
    rim.addColorStop(.68,'#070e1610')
    rim.addColorStop(1,'#02081481')
    rect(0,0,1920,1080,rim)
    const frozen=(shot==='slide'&&f>=253)||((shot==='grip'||shot==='run')&&f<603)
    replay(frozen)
    const rp=point(m.a,m.lift+.8), bp=point(m.o,m.lift+.8)
    if(shot==='chase'){
      speedPanel(1440,75,true,72,null,span(f,70,82,125,132))
    }
    if(shot==='slide'){
      const speed=span(f,134,143,243,254)
      speedPanel(371,65,true,72,rp,speed)
      speedPanel(1375,802,false,72,bp,speed*smooth(147,156,f))
      const onCurve=point(inside(6.2))
      note(onCurve,'Tighter curve',1260,146,blue,span(f,170,178,192,207))
      const drift=span(f,234,243,258,266)
      if(drift>0){
        const u=point(inside(m.b)),t=point(m.o)
        fade(drift,()=>{
          hair([u,t],gold)
          circle(...u,10,gold,4)
        })
        note(bp,'Slide',1518,264,gold,drift)
      }
    }
    if(shot==='line'){
      const out=1-smooth(381,391,f)
      const opening=smooth(272,285,f)
      if(f<298)routeCallout(0,'Wide',opening*(1-smooth(289,297,f)),-290,-184)
      if(f>308&&f<348)routeCallout(length/2,'Close',span(f,309,323,338,348),260,-195)
      if(f>=348){
        routeCallout(0,'Wide',smooth(354,367,f)*out,115,-172)
        routeCallout(length/2,'Close',smooth(349,359,f)*out,200,-147)
        routeCallout(length,'Wide',smooth(359,372,f)*out,-145,-172)
      }
    }
    if(shot==='grip'||shot==='run'){
      const trace=shot==='grip'
      const visible=trace?span(f,385,395,436,453):span(f,511,521,595,607)
      const gauge=trace?smooth(399,418,f):1
      const loadB=smooth(539,558,f), loadR=smooth(555,575,f)
      if(trace) {
        const k=span(f,462,476,505,515)
        note(point(inside(2.9)),'Tighter curve',835,196,'#7bbaff',k)
        note(point(wide(42)),'Gentler curve',1426,196,'#ff5359',span(f,474,489,505,515))
      }else{
        arrow(offset(rearAxle(inside,m.b),.84),blueLoad,gold,loadB*visible)
        arrow(offset(rearAxle(wide,m.r),.84),redLoad,red,loadR*visible)
      }
      speedPanel(100,201,true,72,rp,visible,gauge,loadR)
      speedPanel(1442,591,false,72,bp,visible,gauge,loadB,true)
      if(!trace){
        const after=span(f,607,615,625,631)
        speedPanel(1460,68,true,72,null,smooth(607,615,f))
        speedPanel(105,682,false,40,bp,after)
      }
    }
    c.restore()
  }
}
