import * as T from 'three'
import {sites} from './galaxies.js'
import {bridgePath} from './web.js'
import {ease,span,tau,mix} from './light.js'

const white='#FFF6E9', cyan='#91DFFF', coral='#FE948E'
const labels=[
  ['countTitle','FOUR GALAXY CLUSTERS',23,78],
  ['opticalTitle','VISIBLE LIGHT',148,250],
  ['mapTitle','GALAXY MAP',257,324],
  ['voidLabel','VOID',321,366],
  ['matterLabel','DARK MATTER',396,449],
  ['gasLabel','GAS',421,453],
  ['xrayTitle','X-RAY VIEW',447,579],
  ['distanceLabel','MILLIONS OF LIGHT-YEARS',587,643],
  ['webTitle','COSMIC WEB',662,710]
]
export const labelEvents=labels.map(([subject,word,from,to])=>({id:subject+'In',subject,from,to,chars:word.length}))

export function annotations(overlay,W,H) {
  const ctx=overlay.getContext('2d'), v=new T.Vector3()
  let camera
  function project(p) {
    v.set(...p).project(camera)
    return [(1+v.x)*960,(1-v.y)*540]
  }
  function line(points,color,alpha,width=1.65) {
    ctx.globalAlpha=Math.min(1,alpha)
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.beginPath()
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
    ctx.stroke()
  }
  function type(text,x,y,size,tracking,color,alpha) {
    ctx.save()
    ctx.globalAlpha=alpha
    ctx.font='600 '+size+'px "Avenir Next", "Helvetica Neue", Arial, sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle=color
    ctx.shadowColor='#02040C'
    ctx.shadowBlur=11
    const chars=Array.from(text), widths=chars.map(c=>ctx.measureText(c).width)
    x-=(widths.reduce((a,b)=>a+b,0)+tracking*(chars.length-1))/2
    chars.forEach((c,i)=>{
      ctx.fillText(c,x+widths[i]/2,y)
      x+=widths[i]+tracking
    })
    ctx.restore()
  }
  function circle(x,y,r,color,alpha,end=tau) {
    ctx.globalAlpha=alpha
    ctx.beginPath()
    ctx.arc(x,y,r,-Math.PI/2,end-Math.PI/2)
    ctx.strokeStyle=color
    ctx.lineWidth=1.65
    ctx.stroke()
  }
  function leader(p,dx,dy,text,color,alpha,u) {
    const [x,y]=project(p), r=12, dir=Math.sign(dx), sign=Math.sign(dy)
    const w=text.length*25+10, tx=x+dx,ty=y+dy
    circle(x,y,r,color,alpha)
    line([[x,y+sign*r],[x,y+dy*.45],[tx,ty],[tx+dir*w*u,ty]],color,alpha*.87)
    type(text,tx+dir*w*.5,ty-27,30,5,color,alpha*u)
  }
  // Enclose exactly the two members of each end. The ellipse is fitted
  // to their current projections while the camera moves past them.
  function pair(j,f,points){
    const start=j===0?78:99, a=span(f,start,start+10,132,153)
    if(!a)return
    const [x,y]=points[j], [X,Y]=points[j+1], d=Math.hypot(X-x,Y-y)
    const u=ease(start,start+18,f), b=Math.atan2(Y-y,X-x)
    const major=d*(.96+.15*(1-u)),minor=d*.562
    ctx.save()
    ctx.translate((x+X)/2,(y+Y)/2)
    ctx.rotate(b)
    for(let k=0;k<2;k++){
      const v=k*Math.PI+.1
      ctx.beginPath()
      ctx.ellipse(0,0,major,minor,0,v,v+u*(Math.PI-.15))
      ctx.globalAlpha=a*.84
      ctx.lineWidth=1.8
      ctx.strokeStyle=cyan
      ctx.stroke()
      circle(major*Math.cos(v),minor*Math.sin(v),3.3,white,a)
    }
    ctx.restore()
  }
  function guide(f) {
    const first=f<100
    const a=first?span(f,35,47,58,72):span(f,152,175,212,231)
    if(!a) return
    const start=first?ease(52,71,f):.5-.491*ease(151,187,f)
    const end=first?ease(35,53,f):1-start
    ctx.save()
    if(!first)ctx.setLineDash([8,12])
    const samples=Array.from({length:101},(_,i)=>project(bridgePath.getPoint(mix(start,end,i/100)).toArray()))
    ctx.shadowBlur=8
    ctx.shadowColor=cyan
    line(samples,cyan,a*(first?.61:.68),1.9)
    ctx.setLineDash([])
    if(!first){
      for(const [x,y] of [samples[0],samples[100]]) circle(x,y,6,white,a)
      const [x,y]=samples[50]
      const rad=23+47*(1-ease(155,182,f))
      for(let j=0;j<4;j++){
        ctx.beginPath()
        ctx.arc(x,y,rad,j*Math.PI*.5+.2,(j+1)*Math.PI*.5-.2)
        ctx.strokeStyle=white
        ctx.globalAlpha=a*.87
        ctx.stroke()
      }
    }else{
      circle(...samples[f<53?100:0],4,white,a)
    }
    ctx.restore()
  }
  return (f,cam)=>{
    camera=cam
    ctx.save()
    ctx.scale(W/1920,H/1080)
    ctx.lineCap='round'
    ctx.lineJoin='round'
    ctx.shadowColor='#02040C'
    ctx.shadowBlur=4
    if(f<235) {
      const points=sites.map(project)
      points.forEach(([x,y],i)=>{
        const from=15+i*3,u=ease(from,from+14,f),a=span(f,from,from+10,57,76)
        if(a) circle(x,y,87+46*(1-u),cyan,.71*a,tau*u)
      })
      pair(0,f,points)
      pair(2,f,points)
      guide(f)
    }
    for(const [id,text,from,to] of labels){
      const u=ease(from,from+10,f),alpha=u*(1-ease(to-9,to,f))
      if(!alpha)continue
      if(id==='voidLabel') leader([-.5,.28,0],102,-111,text,white,alpha,u)
      else if(id==='matterLabel') leader([-.92,-3.04,.88],-123,-119,text,'#C6B7FF',alpha,u)
      else if(id==='gasLabel') leader([1.08,-3.27,.47],113,-195,text,cyan,alpha,u)
      else if(id==='distanceLabel'){
        const x=project(bridgePath.getPoint(0).toArray())[0]
        const X=project(bridgePath.getPoint(1).toArray())[0]
        const m=(x+X)*.5,y=768,gap=301
        for(const edge of [x,X]){
          const side=Math.sign(edge-m),a=m+gap*side,b=mix(a,edge,u)
          line([[a,y],[b,y]],coral,alpha)
          line([[b,y-12],[b,y+12]],coral,alpha)
        }
        type(text,m,y,29,4,white,alpha)
      }else{
        type(text,960,127-9*(1-u),id==='webTitle'?39:32,8+3*(1-u),id==='xrayTitle'?coral:white,alpha)
      }
    }
    ctx.restore()
  }
}
