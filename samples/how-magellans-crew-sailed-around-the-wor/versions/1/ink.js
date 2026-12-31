export const paper='#FCF8EE',ink='#211711',red='#E61710',gold='#E4BD78',sea='#87B9BB',blue='#203D62'
export const mix=(a,b,u)=>a+(b-a)*u
export function ease(a,b,f){let u=Math.min(1,Math.max(0,(f-a)/(b-a)));return u*u*(3-2*u)}
export const span=(a,b,c,d,f)=>ease(a,b,f)*(1-ease(c,d,f))
export function random(seed){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}
export function canvas(w,h){
  let c=document.createElement('canvas')
  c.width=w;c.height=h
  let g=c.getContext('2d')
  g.lineJoin=g.lineCap='round'
  return g
}
export function art(g,frameLabels=false){
  function place(x,y,s,fn,alpha=1,angle=0){
    if(alpha<=0||!s)return
    g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s);g.globalAlpha*=alpha;fn();g.restore()
  }
  function path(d,fill,stroke,w=1){
    const p=typeof d==='string'?new Path2D(d):d
    if(fill){g.fillStyle=fill;g.fill(p)}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p)}
    return p
  }
  function line(d,color=ink,w=1){return path(d,null,color,w)}
  function oval(x,y,a,b,...args){
    const p=new Path2D();p.ellipse(x,y,a,b,0,0,Math.PI*2);return path(p,...args)
  }
  function wash(x,y,X,Y,...colors){
    const grad=g.createLinearGradient(x,y,X,Y)
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));return grad
  }
  function glow(x,y,w,h,c){
    g.save();g.translate(x,y);g.scale(w,h)
    let q=g.createRadialGradient(0,0,0,0,0,1)
    q.addColorStop(0,c);q.addColorStop(1,c.slice(0,7)+'00')
    g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore()
  }
  function label(str,x,y,size,type='land',max=1600){
    const water=type==='water', italic=water||type==='script'
    g.save()
    g.font=(italic?'italic ':'bold ')+size+'px Georgia, "Times New Roman", serif'
    g.textAlign='center';g.textBaseline='middle'
    if(!italic) g.letterSpacing=size*.066+'px'
    if(frameLabels){
      // Fade a whole place name before the moving edge cuts through its type.
      const m=g.getTransform(),cx=m.a*x+m.c*y+m.e,cy=m.b*x+m.d*y+m.f
      const rx=Math.min(max,g.measureText(str).width)/2,ry=size*.55
      const dx=Math.min(cx,g.canvas.width-cx)-Math.abs(m.a)*rx-Math.abs(m.c)*ry
      const dy=Math.min(cy,g.canvas.height-cy)-Math.abs(m.b)*rx-Math.abs(m.d)*ry
      g.globalAlpha*=ease(4,38,Math.min(dx,dy))
    }
    g.lineWidth=size*.105;g.strokeStyle=water?'#D2E8D4C0':'#FCE9BEC9'
    g.strokeText(str,x,y,max);g.fillStyle=water?'#123949':ink;g.fillText(str,x,y,max);g.restore()
  }
  return {place,path,line,oval,wash,glow,label}
}
export function compass(g,x,y,s){
  let {place,glow,oval,wash,line,path}=art(g)
  place(x,y,s,()=>{
    glow(5,9,90,85,'#46251084')
    oval(0,0,73,73,wash(-60,-55,50,60,'#875125','#FFF1B2','#CC8731','#FFECC2'),ink,2)
    oval(0,0,60,60,'#FCEBC5',ink,2)
    for(let j=0;j<64;j++){line('M0 63V71',ink,j%4?1:2.8);g.rotate(Math.PI/32)}
    for(let j=0;j<8;j++){
      let l=j%2?67:104
      path('M0 0L-13 -14L0 -'+l+'L13 -14Z',paper,ink,2)
      path('M0 0L0 -'+l+'L13 -14Z',j===0?red:ink)
      g.rotate(Math.PI/4)
    }
    oval(0,0,13,13,gold,ink,2);oval(0,0,6,6,ink)
  })
}
export function dateRule(g,year,progress){
  let {place,line,glow,oval,label}=art(g)
  place(226,90,1,()=>{
    for(let i=0;i<3;i++) glow(0,0,310,133,'#FFF2CFC0')
    line('M-151 24H151',ink,2)
    for(let i=-12;i<=12;i++)line('M'+i*12.5+' 19v'+(i%4?10:17),ink,1.8)
    let x=-150+progress*300
    line('M-150 24H'+x,'#A52213',5)
    oval(x,24,8,8,'#BE2C14',paper,2)
    label(year,0,-10,47)
  })
}
export function pin(g,x,y,r,ring=0){
  const {oval,glow}=art(g)
  glow(x,y,5*r,5*r,'#FFE389C8')
  if(ring>0&&ring<1)oval(x,y,(2+ring*4)*r,(2+ring*4)*r,null,'rgba(164,26,10,'+(1-ring)+')',r*.24)
  oval(x+1,y+3,r*1.38,r*1.38,'#62331788')
  oval(x,y,r*1.32,r*1.32,paper,ink,1.8);oval(x,y,r,r,red,ink,1.5);oval(x,y,r*.38,r*.38,paper)
}
