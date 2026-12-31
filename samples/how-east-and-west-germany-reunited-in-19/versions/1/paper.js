import * as T from 'three'
import {atlas} from './atlas.js'

export const C={sea:'#1585AB',paper:'#F2F2F2',east:'#F55464',west:'#8EA2F9',pink:'#F690F6',gold:'#FFDE14',ink:'#251f31',white:'#fffbec',blue:'#184365',skin:'#ffbf8a'}
export const lerp=(a,b,f)=>a+(b-a)*f
export function ramp(t,a,b){
  const x=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return x*x*(3-2*x)
}
export function pop(t,a,d=.34){
  const u=Math.min(1,Math.max(0,(t-a)/d))-1
  return 1+2.4*u*u*u+1.4*u*u
}
export function size(g,s){
  g.visible=s>.002
  g.scale.setScalar(Math.max(.001,s))
}
export function put(parent,g,x=0,y=0,z=0,name=''){
  parent.add(g)
  g.position.set(x,-y,z)
  g.name=name
  return g
}
export const group=(p,...args)=>put(p,new T.Group(),...args)
export function sheet(w,h,d=5){
  const canvas=document.createElement('canvas')
  canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d)
  const c=canvas.getContext('2d')
  c.scale(canvas.width/w,canvas.height/h)
  c.translate(w/2,h/2)
  c.lineCap=c.lineJoin='round'
  return c
}
function texture(c){
  const m=new T.CanvasTexture(c.canvas)
  m.colorSpace=T.SRGBColorSpace
  m.anisotropy=4
  return m
}
export function stroke(c,path,fill,line=C.ink,width=1.5){
  const p=typeof path==='string'?new Path2D(path):path
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(line&&width){c.strokeStyle=line;c.lineWidth=width;c.stroke(p)}
}
export function rect(c,x,y,w,h,col,l=null,b=1,r=0){
  const p=new Path2D()
  p.roundRect(x,y,w,h,r)
  stroke(c,p,col,l,b)
}
export function dot(c,x,y,r,col,l=null,b=1){
  const p=new Path2D()
  p.arc(x,y,r,0,Math.PI*2)
  stroke(c,p,col,l,b)
}
export function type(c,str,x,y,sz,col=C.ink,weight='bold',font='Georgia, "Times New Roman", serif'){
  c.fillStyle=col;c.font=weight+' '+sz+'px '+font
  c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y)
}
// The printed pieces have a fine ivory cut edge and a raking contact shadow.
export function print(p,x,y,z,w,h,draw,shadow=1,d=5,name=''){
  const face=sheet(w,h,d)
  draw(face)
  let c=face
  const pad=shadow*8
  if(shadow){
    c=sheet(w+pad*2,h+pad*2,d)
    c.shadowColor='rgba(42,23,26,.38)'
    c.shadowOffsetX=d*shadow*2;c.shadowOffsetY=d*shadow*3.1;c.shadowBlur=d*shadow*3
    c.drawImage(face.canvas,-w/2,-h/2,w,h)
    c.shadowColor='transparent'
    c.drawImage(face.canvas,-w/2,-h/2-.65*shadow,w,h)
  }
  const mat=new T.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  const m=put(p,new T.Mesh(new T.PlaneGeometry(w+2*pad,h+2*pad),mat),x,y,z,name)
  m.renderOrder=z
  return m
}
export function fade(g,f){
  g.visible=f>.001
  g.traverse(o=>{if(o.material)o.material.opacity=f})
}
export function layer(g,order){
  g.traverse(o=>{if(o.material)o.renderOrder=order+o.position.z*.01})
}
export function block(p,x,y,z,w,h,depth,color){
  return put(p,new T.Mesh(new T.BoxGeometry(w,h,depth),new T.MeshLambertMaterial({color})),x,y,z)
}

function grain(){
  let s=10987
  const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
  const b=new Uint8Array(512*512)
  for(let i=0;i<b.length;i++) b[i]=255*(rand()+rand())/2
  const t=new T.DataTexture(b,512,512,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.generateMipmaps=t.needsUpdate=true
  return t
}
export function makeMap(scene){
  const desk=sheet(1600,1160,2)
  rect(desk,-800,-580,1600,1160,C.sea)
  stroke(desk,atlas.land,C.paper,'#347f97',.6)
  stroke(desk,atlas.borders,null,'#847887',.84)
  stroke(desk,atlas.rivers,null,'#1585ab50',1)
  desk.shadowColor='#41203968';desk.shadowBlur=14;desk.shadowOffsetY=9;desk.shadowOffsetX=5
  stroke(desk,atlas.de,'#826269',null)
  const west=sheet(800,920,4), united=sheet(800,920,4)
  for(const c of [west,united]){
    stroke(c,atlas.de,c===west?C.west:C.gold,null)
    c.save();c.clip(atlas.de)
    if(c===west){
      stroke(c,atlas.east,C.east,null)
      stroke(c,atlas.berlin,C.paper,'#92344e',1.2)
    }
    stroke(c,atlas.rivers,null,'#28559850',1.1)
    c.restore()
    stroke(c,atlas.de,null,'#863a50',1.55)
  }
  const seam=sheet(800,920,3)
  seam.shadowBlur=6;seam.shadowOffsetX=3;seam.shadowOffsetY=4;seam.shadowColor='#3c103977'
  stroke(seam,atlas.divide,null,'#f2ceac',4.2)
  seam.shadowColor='transparent'
  stroke(seam,atlas.divide,null,'#62263d',3.05)
  const uniforms={
    desk:{value:texture(desk)},before:{value:texture(west)},after:{value:texture(united)},
    ink:{value:texture(seam)},fibres:{value:grain()},merge:{value:0},lightAt:{value:new T.Vector2()},
    warmth:{value:0}
  }
  const map=new T.Mesh(new T.PlaneGeometry(1600,1160),new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D desk, before, after, ink, fibres;
      uniform vec2 lightAt;
      uniform float merge,warmth;
      void main(){
        vec2 p=(v-.5)*vec2(1600.,-1160.);
        vec2 uv=(v-.5)*vec2(2.,1160./920.)+.5;
        vec3 base=texture2D(desk,v).rgb;
        // Fronts travel from both ends of the frontier toward the family road.
        float north=(-p.y-63.)/238.;
        float south=(p.y+63.)/142.;
        float distanceToRoad=clamp(max(north,south),0.,1.);
        float phase=1.-distanceToRoad;
        float paper=texture2D(fibres,p/118.).r-.5;
        float gate=clamp(phase*.78+.13+.00024*abs(p.x-40.),.1,.93);
        float dye=smoothstep(gate-.10,gate+.07,merge+.024*paper);
        vec4 country=mix(texture2D(before,uv),texture2D(after,uv),dye);
        vec4 border=texture2D(ink,uv);
        float section=floor(phase*17.)/17.;
        border.a*=1.-smoothstep(.06+section*.80,.19+section*.80,merge);
        base=mix(base,country.rgb,country.a);
        base=mix(base,border.rgb,border.a);
        vec2 r=(p-lightAt)/vec2(234.,166.);
        float focus=exp(-dot(r,r));
        float slope=dot(p,vec2(-.00016,-.00023));
        float grain=paper*.136+(texture2D(fibres,p/260.).r-.5)*.038;
        base*=.936+slope+focus*.112+grain;
        base+=vec3(.08,.046,.014)*warmth*focus;
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
      }`
  }))
  map.name='frontier';scene.add(map)
  const sun=new T.DirectionalLight(0xfff1db,2.05)
  scene.add(new T.AmbientLight(0xffffff,1.65),sun)
  return (t)=>{
    const u=ramp(t,2.8,3.65),v=ramp(t,23.98,26.03)
    uniforms.merge.value=1-u+v
    const x=lerp(lerp(152,-85,ramp(t,0,1.9)),136,ramp(t,2.65,4.1))
      -104*ramp(t,6.1,7.7)+158*ramp(t,11.25,12.4)-150*ramp(t,18.45,19.15)
      +119*ramp(t,22.5,24.6)-226*ramp(t,25.3,27.1)
    const y=-71-67*ramp(t,3,4)+67*ramp(t,6,7)-60*ramp(t,11,12)+60*ramp(t,21.9,23.6)
    uniforms.lightAt.value.set(x,y)
    uniforms.warmth.value=Math.sin(Math.PI*v)+.36*Math.sin(Math.PI*ramp(t,7.2,8.6))
    sun.position.set(-340+x,430,465)
  }
}
