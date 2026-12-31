import * as THREE from 'three'
import { blue, red, white, sand, X, Y, country, walls, gap, colonnades,
  polygon, tau, paper, grain } from './atlas.js'
import { ramp } from './env.js'

// Arc-length parametrisation keeps the nib travelling at the same rate along
// a bastion as along a straight stretch of wall.
function trace(points,p) {
  const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]))
  let left=lengths.reduce((a,b)=>a+b,0)*p
  const out=[points[0]]
  for(let i=0;i<lengths.length;i++){
    const [x,y]=points[i], [u,v]=points[i+1]
    const t=Math.min(1,left/lengths[i])
    out.push([x+t*(u-x),y+t*(v-y)])
    left-=lengths[i]
    if(left<=0)break
  }
  return out
}
function circle(x,y,r){
  const p=new Path2D();p.arc(x,y,r,0,tau);return p
}
function strokes(g,p,...pairs) {
  for(let i=0;i<pairs.length;i+=2){
    g.strokeStyle=pairs[i];g.lineWidth=pairs[i+1];g.stroke(p)
  }
}
function fill(g,p,color){g.fillStyle=color;g.fill(p)}
function label(g,text,x,y,size,opacity,light=true,italic=false) {
  if(opacity<=.001)return
  g.save();g.globalAlpha*=opacity
  g.textAlign='center';g.textBaseline='middle'
  g.font=(italic?'italic ':'')+'bold '+size+'px Georgia, "Times New Roman", serif'
  if(light){
    g.shadowColor='#050507cc';g.shadowBlur=9;g.shadowOffsetY=4
    g.strokeStyle='#101f26cc'; g.lineWidth=size*.096;g.strokeText(text,x,y)
    g.shadowColor='transparent'
  }
  g.fillStyle=light?white:blue;g.fillText(text,x,y)
  g.restore()
}
function pin(g,x,y,r,pulse) {
  g.save();g.translate(x,y)
  const path=circle(0,0,r)
  if(pulse>0&&pulse<1){
    g.save();g.globalAlpha*=1-pulse
    strokes(g,circle(0,0,r*(1.25+1.95*pulse)),white,4)
    g.restore()
  }
  g.shadowColor='#050507a8';g.shadowBlur=12;g.shadowOffsetX=3;g.shadowOffsetY=7
  fill(g,path,blue)
  g.shadowColor='transparent'
  strokes(g,path,'#081b29',10,white,6)
  fill(g,circle(0,0,r-3),red)
  g.restore()
}
function nib(g,[x,y],r=9){
  g.save();g.shadowBlur=20;g.shadowColor='#ffecac'
  fill(g,circle(x,y,r+3),white);fill(g,circle(x,y,r),red);g.restore()
}

function handLens(atlas){
  const detail=paper(810)
  detail.translate(405,405);detail.scale(3.25,3.25);detail.translate(-582,-370)
  detail.drawImage(atlas,X-1280,Y-800,2560,1600)
  detail.lineJoin='round'
  for(const side of colonnades){
    const p=polygon(side,false)
    strokes(detail,p,'#725534',18,'#fff3d0',15,'#c6a96f',8,'#ead8ae',5)
    side.forEach(([x,y],i)=>{
      if(i%2)return
      const angle=Math.atan2(y-370,x-579)
      for(const d of [-6,6]){
        const path=circle(x+d*Math.cos(angle),y+d*Math.sin(angle),1.74)
        fill(detail,path,'#fffbe4');strokes(detail,path,'#82683d',.42)
      }
    })
  }
  for(const y of [336,370,404]){
    const p=circle(579,y,6.1)
    fill(detail,p,y===370?'#866344':blue)
    strokes(detail,p,'#745833',2.6,white,1.4)
    fill(detail,circle(579,y,2),sand)
  }
  grain(detail,.48,111)
  return detail.canvas
}

export function register(overlay,W,H,atlas){
  const g=overlay.getContext('2d'), detail=handLens(atlas)
  const vignette=g.createRadialGradient(W*.48,H*.46,H*.18,W*.48,H*.46,W*.6)
  vignette.addColorStop(0,'#071a2000');vignette.addColorStop(.64,'#071a2016')
  vignette.addColorStop(1,'#03131d80')
  const vec=new THREE.Vector3()
  return (f,camera,width,glow)=>{
    camera.updateMatrixWorld()
    function project([x,y],z=0) {
      vec.set(x-X,Y-y,z).project(camera)
      return [(1+vec.x)*W/2,(1-vec.y)*H/2]
    }
    const treaty=ramp(285,312,f)*(1-ramp(415,442,f))
    const wall=ramp(179,242,f), closure=ramp(300,341,f)
    const inset=ramp(235,258,f)*(1-ramp(345,365,f))
    const wide=ramp(494,509,f)*(1-ramp(560,571,f))
    const broad=ramp(173,186,f)*(1-ramp(411,437,f))*ramp(95,155,width)
    const hero=1-ramp(45,82,f)+ramp(568,587,f)
    const center=project([X,Y])
    const path=(pts,z=0,close=false)=>polygon(pts.map(p=>project(p,z)),close)
    g.save()
    g.lineJoin='round';g.lineCap='round'
    g.fillStyle=vignette;g.fillRect(0,0,W,H)

    if(broad>0||wide>0){
      const outline=path(country,0,true)
      g.save()
      g.globalAlpha=Math.max(broad,wide)
      if(treaty>0){
        // A translucent drafting sheet slides into register. Keep the same
        // coordinates as the relief, including across the mouth of the square.
        g.save();g.globalAlpha*=treaty
        g.translate(28*(1-treaty),-62*(1-treaty))
        g.fillStyle='#fff1c66b';g.fillRect(-100,-100,W+200,H+200)
        const grid=new Path2D()
        for(let i=-800;i<=2000;i+=40) {
          grid.moveTo(...project([i,-400]));grid.lineTo(...project([i,1250]))
          grid.moveTo(...project([-700,i]));grid.lineTo(...project([2000,i]))
        }
        strokes(g,grid,'#49351b38',1.2)
        g.clip(outline);g.fillStyle='#d00d301a';g.fillRect(0,0,W,H)
        g.beginPath()
        for(let i=-H;i<W;i+=11){g.moveTo(i,H);g.lineTo(i+H,0)}
        g.strokeStyle='#a1072336';g.lineWidth=1.7;g.stroke()
        g.restore()
      }
      if(wide>0) {
        g.save()
        g.shadowColor='#100a08aa';g.shadowBlur=14;g.shadowOffsetY=11
        strokes(g,outline,'#40151d',13);g.shadowColor='transparent'
        const wash=g.createLinearGradient(230,170,830,660)
        wash.addColorStop(0,'#ed1235db');wash.addColorStop(.6,'#d00d30d5');wash.addColorStop(1,'#a20425db')
        fill(g,outline,wash);strokes(g,outline,red,10,white,4);g.restore()
      }
      if(broad>0&&wall>0) {
        const points=trace(walls,wall), ridge=path(points,8.8)
        strokes(g,ridge,'#1c1511bb',12,red,8,white,4)
        if(wall<1)nib(g,project(points[points.length-1],8.8),11)
        if(wall===1&&closure<1) {
          for(const pt of [walls[0],gap[0]]) nib(g,project(pt,8.8),9)
        }
        if(closure>0) {
          const route=trace(gap,closure)
          const line=path(route)
          strokes(g,line,'#401b18bd',15,white,11,red,6)
          if(closure<1)nib(g,project(route[route.length-1]))
        }
      }
      g.restore()
    }
    if(inset>0) {
      g.save();g.globalAlpha=inset
      const x=1456,y=499,r=344*inset
      const link=new Path2D('M992 524 Q1040 481 1102 504')
      strokes(g,link,'#0505078a',10,white,5)
      fill(g,new Path2D('M1108 507L1085 488L1088 509Z'),white)
      const lens=circle(x,y,r)
      g.shadowColor='#00101cce';g.shadowOffsetY=20;g.shadowBlur=34
      fill(g,lens,blue);g.shadowColor='transparent'
      g.save();g.clip(lens)
      g.drawImage(detail,x-405,y-405)
      const toLens=([a,b])=>[x+3.25*(a-582),y+3.25*(b-370)]
      const section=polygon(walls.map(toLens),false)
      strokes(g,section,'#1e1a17',15,red,11,white,5)
      if(treaty>0){
        g.save();g.globalAlpha*=treaty
        fill(g,lens,'#fff1bf57')
        g.clip(polygon(country.map(toLens)))
        fill(g,lens,'#d00d3029')
        g.beginPath()
        for(let i=x-1150;i<x+400;i+=14){g.moveTo(i,y+400);g.lineTo(i+800,y-400)}
        g.lineWidth=1.7;g.strokeStyle='#98152c55';g.stroke()
        g.restore()
      }
      const segment=trace(gap,closure).map(toLens)
      if(closure>0)strokes(g,polygon(segment,false),'#32151d',16,white,12,red,7)
      if(closure<1)nib(g,segment[segment.length-1],11)
      const rim=g.createRadialGradient(x-55,y-55,148,x,y,352)
      rim.addColorStop(0,'#00000000');rim.addColorStop(.79,'#0D304E09');rim.addColorStop(1,'#0D304E83')
      fill(g,lens,rim);g.restore()
      strokes(g,lens,'#071421',15,white,8)
      g.restore()
    }
    if(treaty*inset>0) {
      g.save();g.globalAlpha=treaty*inset
      g.translate(1456,840+18*(1-treaty))
      g.fillStyle='#fff0ca';g.fillRect(-220,-43,440,86)
      g.strokeStyle=blue;g.lineWidth=3;g.strokeRect(-216,-39,432,78)
      g.lineWidth=1;g.strokeRect(-210,-33,420,66)
      label(g,'Treaty map  ·  1929',0,3,42,1,false,true)
      g.restore()
    }

    // The ink lifts off the strip at "stone" and returns with the last step.
    const stone=ramp(417,426,f)*(1-ramp(435,451,f))+ramp(583,601,f)*(1-ramp(634,660,f))
    if(stone>0){
      g.save();g.globalAlpha=stone
      const edge=Math.min(29,width*.43)
      const strip=path([[X,Y-edge],[X,Y+edge]],.005)
      g.shadowColor='#ffd389';g.shadowBlur=28*glow
      strokes(g,strip,white,12,red,6);g.restore()
    }
    const italy=1-ramp(48,68,f)
    label(g,'Italy',W*.77,H*.699,78,italy,true,true)
    const rome=ramp(489,501,f)*(1-ramp(554,566,f))
    if(rome>0) {
      label(g,'Rome',W*.815,H*.346,105,rome)
    }
    const pulse=Math.max(...[10,56,100,180,247,337,389,450,510,590].map(start=>{
      const u=(f-start)/27;return u>0&&u<1?u:0
    }))
    pin(g,...center,22+10*hero+4*glow,pulse)
    const name=ramp(606,622,f)
    if(name>0) {
      const x=W*.24,y=H*.29+12*(1-name)
      label(g,'Vatican City',x,y,90,name)
      g.save();g.globalAlpha=name
      g.fillStyle=red;g.fillRect(x-96*name,y+63,192*name,5)
      g.restore()
    }
    g.restore()
  }
}
