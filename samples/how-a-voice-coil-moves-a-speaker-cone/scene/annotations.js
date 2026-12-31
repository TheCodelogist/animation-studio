import {v,smooth,span} from './studio.js'

// Leader endpoints follow their parts through the perspective moves.
export const labels=[
  {id:'paper',text:'Cone',start:59,end:111,at:[356,178],part:'moving',tip:[1.597,1.12,-1.13]},
  {id:'stator',text:'Magnet',start:123,end:192,at:[250,269],part:'fixed',tip:[-1.16,1.29,.01]},
  {id:'wire',text:'Copper',start:267,end:328,at:[218,211],part:'moving',tip:[-.756,.576,.569],color:'#CB733B'},
  {id:'push',text:'Outward',start:339,end:389,at:[1622,203],part:'moving',tip:[1.465,.394,.91],color:'#F4AC19'},
  {id:'pull',text:'Inward',start:513,end:566,at:[255,232],part:'moving',tip:[-1.958,.394,.91],color:'#F4AC19'},
  {id:'name',text:'Voice Coil',start:676,end:Infinity,at:[261,167],part:'moving',tip:[.151,.085,.845],color:'#CB733B'}
]

function graph(ctx,f) {
  const show=span(f,231,244,316,335)+span(f,438,450,503,516)
  if(show<.001) return
  const x=85,y=504,w=288,h=85
  ctx.save()
  ctx.globalAlpha=show
  ctx.lineJoin='round'
  ctx.lineCap='round'
  ctx.strokeStyle='#29292C'
  ctx.lineWidth=2.4
  ctx.beginPath()
  ctx.moveTo(x-14,y)
  ctx.lineTo(x+w+16,y)
  ctx.moveTo(x,y+h*1.28)
  ctx.lineTo(x,y-h*1.35)
  ctx.stroke()
  ctx.fillStyle='#29292C'
  ctx.beginPath()
  ctx.moveTo(x-6,y-h*1.26)
  ctx.lineTo(x,y-h*1.46)
  ctx.lineTo(x+6,y-h*1.26)
  ctx.moveTo(x+w+9,y-6)
  ctx.lineTo(x+w+24,y)
  ctx.lineTo(x+w+9,y+6)
  ctx.fill()
  const u=f<360?.28*smooth(239,287,f)+.045*smooth(287,335,f):
    .325+.35*smooth(445,495,f)+.094*smooth(495,520,f)
  const at=s=>[x+w*s,y-h*Math.sin(2*Math.PI*s)]
  ctx.beginPath()
  for(let i=0;i<=120;i++) ctx.lineTo(...at(i/120))
  ctx.strokeStyle='#BFC1C3'
  ctx.lineWidth=4
  ctx.stroke()
  ctx.beginPath()
  for(let i=0;i<=100;i++) ctx.lineTo(...at(i/100*u))
  ctx.strokeStyle='#007F45'
  ctx.lineWidth=7
  ctx.stroke()
  ctx.strokeStyle='#00C848'
  ctx.lineWidth=4.5
  ctx.stroke()
  const [cx,cy]=at(u)
  ctx.strokeStyle='rgba(41,41,44,.45)'
  ctx.beginPath()
  ctx.moveTo(cx,y-h*1.18)
  ctx.lineTo(cx,y+h*1.18)
  ctx.lineWidth=2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx,cy,9,0,Math.PI*2)
  ctx.fillStyle='#00F2FA'
  ctx.fill()
  ctx.strokeStyle='#29292C'
  ctx.stroke()
  ctx.restore()
}

export function annotations(overlay,W,H,moving) {
  const ctx=overlay.getContext('2d')
  return (f,camera)=>{
    ctx.save()
    ctx.scale(W/1920,H/1080)
    graph(ctx,f)
    for(const {id,text,part,tip,start,end,at,color} of labels) {
      if(f<start || f>end) continue
      const point=v(...tip)
      if(part==='moving') moving.localToWorld(point)
      point.project(camera)
      const x=(1+point.x)*960,y=(1-point.y)*540
      const [tx,ty]=at
      const p=smooth(start,start+10,f)
      const alpha=id==='name'?1:1-smooth(end-7,end,f)
      const side=Math.sign(x-tx)
      ctx.save()
      ctx.font='bold '+(id==='name'?60:51)+'px Arial, Helvetica, sans-serif'
      ctx.lineJoin=ctx.lineCap='round'
      ctx.globalAlpha=alpha*smooth(start,start+4,f)
      const edge=tx+side*(ctx.measureText(text).width*.5+19)
      const elbow=edge+side*Math.min(99,Math.abs(x-edge)*.49)
      const k=Math.min(1,p/.76)
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+(elbow-x)*k,y+(ty-y)*k)
      if(p>.76) ctx.lineTo(elbow+(edge-elbow)*(p-.76)/.24,ty)
      ctx.lineWidth=6
      ctx.strokeStyle='rgba(255,255,255,.88)'
      ctx.stroke()
      ctx.lineWidth=2.6
      ctx.strokeStyle='#29292C'
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x,y,8,0,Math.PI*2)
      ctx.fillStyle=color||'#00F2FA'
      ctx.fill()
      ctx.lineWidth=3
      ctx.strokeStyle='#FFFFFF'
      ctx.stroke()
      ctx.globalAlpha=alpha*smooth(start+6,start+13,f)
      ctx.textBaseline='middle'
      ctx.textAlign='center'
      ctx.lineWidth=7
      ctx.strokeStyle='rgba(242,242,242,.97)'
      ctx.fillStyle='#29292C'
      ctx.strokeText(text,tx,ty+2)
      ctx.fillText(text,tx,ty+2)
      ctx.restore()
    }
    ctx.restore()
  }
}
