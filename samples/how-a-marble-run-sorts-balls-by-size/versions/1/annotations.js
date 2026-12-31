import { Vector3 } from 'three'
import { cupX, near, far, rail, gap, small, large } from './env.js'
import { drop, mix, smooth, ramp } from './motion.js'

const blue='#2563EB', ink='#18181B', paper='#F2EFE9'

export function illustrator({overlay,W,H}) {
  const g=overlay.getContext('2d')
  const v=new Vector3()
  return (camera,set,f,{a,b}) => {
    const px = p => {
      v.set(...p).project(camera)
      return [(1+v.x)*W*.5,(1-v.y)*H*.5]
    }
    const dot=(p,r,color) => {
      g.fillStyle=color
      g.beginPath()
      g.arc(...p,r,0,Math.PI*2)
      g.fill()
    }
    const stroke=(path,width,color) => {
      g.beginPath()
      path.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p))
      g.lineWidth=width
      g.strokeStyle=color
      g.stroke()
    }
    const line=(path,color=ink) => {
      stroke(path,6,'rgba(255,253,246,.82)')
      stroke(path,2.6,color)
    }
    const leader=(label,point,anchor,side,color) => {
      const [x,y]=anchor
      const path=[point,[x-side*48,y],[x,y]]
      line(path,color)
      dot(point,8,paper)
      dot(point,5,color)
      g.font='bold 55px Arial, sans-serif'
      g.textAlign=side<0?'right':'left'
      g.textBaseline='middle'
      g.strokeStyle=paper
      g.lineWidth=10
      g.strokeText(label,x+side*16,y)
      g.fillStyle=ink
      g.fillText(label,x+side*16,y)
    }
    const labels=(opacity,which=0) => {
      if(opacity<=0) return
      g.globalAlpha=opacity
      for(const side of [-1,1]) {
        if(which&&which!==side) continue
        const p=px([side*(cupX+.75),.6,.51])
        const x=side<0?Math.max(.21*W,p[0]-86):Math.min(.79*W,p[0]+86)
        leader(side<0?'Small':'Large',p,[x,p[1]-118],side,side<0?blue:ink)
      }
      g.globalAlpha=1
    }
    const dots=(count,until,get,color) => {
      for(let i=0;i<count;i++) {
        const t=(i+.5)/count
        if(t>until) break
        const p=px(get(t))
        dot(p,7,paper)
        dot(p,4.8,color)
      }
    }
    g.save()
    g.lineCap=g.lineJoin='round'
    if(set==='question') {
      labels(smooth(f,7,21)*(1-smooth(f,49,55)),-1)
      g.globalAlpha=1-smooth(f,48,55)
      dots(18,ramp(f,25,47),t=>[mix(a[0]+.31,1.37,t),
        a[1]+.35*Math.sin(Math.PI*t)-1.12*t*t,0],blue)
    }
    if(set==='routes') {
      for(const [start,r,color] of [[72,small,blue],[95,large,ink]]) {
        const duration=r===small ? 23 : 19
        g.globalAlpha=.82*(1-smooth(f,start+duration,start+duration+13))
        dots(16,ramp(f,start+2,start+duration+2),t=>drop(r,t*duration),color)
      }
      g.globalAlpha=1
      labels(smooth(f,65,77)*(1-smooth(f,123,130)))
    }
    if(set==='together') {
      const t=ramp(f,218,232)
      if(t>0&&t<1) {
        const p=px([-1.56,3.41,.22])
        g.globalAlpha=1-t*t
        for(const k of [-1,1]) for(const j of [-1,0,1]) {
          const h=Math.PI*.5*k+.42*j
          const pt=d=>[p[0]+Math.cos(h)*d,p[1]+Math.sin(h)*d]
          stroke([pt(24+125*t),pt(52+110*t+35*Math.sin(t*Math.PI))],7,blue)
        }
      }
      g.globalAlpha=1
      labels(smooth(f,242,251)*(1-smooth(f,262,268)),1)
    }
    if(set==='compare') {
      g.globalAlpha=smooth(f,334,344)*(1-smooth(f,384,391))
      // Bracket the blue collars from outside the clear bead's silhouette.
      const offset=.46+.14*smooth(f,362,374)
      const top=px([near,rail(near),-offset])
      const low=px([near,rail(near),offset])
      leader('Same gap',top,[Math.min(top[0]+163,W-315),top[1]-103],1,blue)
      for(const [p,d] of [[top,-1],[low,1]]) {
        const [x,y]=p
        stroke([[x-13,y+d*42],[x,y+d*22],[x+13,y+d*42]],6,blue)
      }
    }
    if(set==='fit') {
      const x=b[0]
      const light=smooth(f,473,487)*(1-smooth(f,501,512))
      if(light>0) {
        g.globalAlpha=light
        for(const side of [-1,1]) {
          const p=px([x,rail(x)+.065,side*(gap(x)+.035)])
          dot(p,12,paper)
          dot(p,7,blue)
        }
      }
      const wide=smooth(f,512,523)*(1-smooth(f,538,545))
      if(wide>0) {
        g.globalAlpha=wide
        const x=far+.37
        for(const side of [-1,1]) {
          const p=px([x,rail(x),side*gap(x)])
          const q=px([x,rail(x),side*.035])
          const theta=Math.atan2(p[1]-q[1],p[0]-q[0])
          const wing=ang=>[p[0]-21*Math.cos(theta+ang),p[1]-21*Math.sin(theta+ang)]
          line([q,p],blue)
          line([wing(-.57),p,wing(.57)],blue)
        }
      }
    }
    if(set==='result') labels(smooth(f,574,593))
    g.restore()
  }
}
