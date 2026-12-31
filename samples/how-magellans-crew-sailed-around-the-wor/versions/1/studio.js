import * as T from 'three'
import {canvas,art} from './ink.js'
import {port,channel,tidore,earth,globe,table} from './env.js'
import {likeness} from './portraits.js'
import {sailor,carrack,scout} from './fleet.js'

// Chart coordinates are hundredths of a world unit, measured east and down.
const quad=new T.PlaneGeometry(1,1)
function texture(c,live=false){
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  if(live){tex.generateMipmaps=false;tex.minFilter=T.LinearFilter}
  return tex
}
function print(scene,name,c,layer,live=false){
  const m=new T.MeshBasicMaterial({map:texture(c,live),transparent:true,depthWrite:false,depthTest:false})
  let o=new T.Mesh(quad,m)
  o.name=name;o.renderOrder=layer;scene.add(o)
  return o
}
export function studio({scene,sets}){
  const under=canvas(1920,1080)
  const marks=print(scene,'route',under.canvas,3,true)
  let view
  function move(o,x,y,w,h,alpha=1,rot=0){
    let z=o.renderOrder*.002
    let k=1-z/view.z
    o.position.set((view.x+(x-view.x)*k)*.01,-(view.y+(y-view.y)*k)*.01,z)
    o.scale.set(w*.01*k,h*.01*k,1);o.rotation.z=-rot
    o.visible=alpha>.001
    if(o.material.isMeshBasicMaterial)o.material.opacity=alpha
  }
  const light=new T.Vector2()
  function plate(draw,x,y,w,h,scale=1){
    const g=canvas(Math.round(w*scale),Math.round(h*scale))
    g.scale(scale,scale);g.translate(-x,-y);draw(g)
    let map=texture(g.canvas)
    map.colorSpace=T.NoColorSpace
    const m=new T.ShaderMaterial({
      uniforms:{chart:{value:map},lamp:{value:light},delta:{value:new T.Vector2(1/g.canvas.width,1/g.canvas.height)}},
      vertexShader:`
        varying vec2 coord;
        varying vec2 screen;
        void main(){
          coord=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          screen=gl_Position.xy/gl_Position.w;
        }`,
      fragmentShader:`
        varying vec2 coord;
        varying vec2 screen;
        uniform vec2 lamp,delta;
        uniform sampler2D chart;
        void main(){
          vec3 c=texture2D(chart,coord).rgb;
          vec2 ray=delta*vec2(-1.25,1.8);
          float edge=texture2D(chart,coord+ray).r-texture2D(chart,coord-ray).r;
          vec2 p=(screen-lamp)*vec2(1.15,.82);
          float sun=exp(-dot(p,p)*1.48);
          c+=vec3(.052,.041,.021)*sun-vec3(.030,.035,.038)*dot(screen,screen);
          c+=clamp(edge*.31,-.105,.105);
          gl_FragColor=vec4(c,1.);
        }`
    })
    const o=new T.Mesh(quad,m)
    o.scale.set(w*.01,h*.01,1);o.position.set((x+w/2)*.01,-(y+h/2)*.01,0)
    return o
  }
  const atlas=plate(earth,-1800,-1080,3600,2160)
  const spain=plate(port,-320,-270,2580,1570,1.24)
  for(let set of ['port','atlantic','strait','pacific','spice','cape','arrival','loop']){
    const group=sets[set]=new T.Group()
    if(set==='port'||set==='arrival')group.add(spain.clone())
    else if(set==='strait')group.add(plate(channel,-865,-420,3370,1840,1.15))
    else if(set==='spice')group.add(plate(tidore,-615,-395,3090,1880,1.12))
    else if(set==='loop')group.add(plate(table,-1400,-805,2800,1610))
    else for(let i=-1;i<=1;i++){
      let o=atlas.clone();o.position.x+=36*i;group.add(o)
    }
  }
  const ball=canvas(1650,1650)
  ball.translate(825,825);ball.scale(1.5,1.5);globe(ball)
  const sphere=print(scene,'planisphere',ball.canvas,2)
  const portraits=[print(scene,'Magellan',likeness(false),13),print(scene,'Elcano',likeness(true),13)]
  // Let the pale paper lift first. The hat, eyes and engraved lines leave last.
  for(const bust of portraits){
    bust.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float pigment=1.0-dot(diffuseColor.rgb,vec3(.30,.59,.11));
        float hatch=.06*sin(vMapUv.y*590.+vMapUv.x*54.);
        float wet=smoothstep(.0,.69,opacity-.36+.4*pigment+hatch);
        diffuseColor.a*=mix(.3+.7*wet,1.,smoothstep(.84,1.,opacity));
      `)
    }
  }
  const fleet=['Victoria','Trinidad','Santiago','Concepcion','SanAntonio'].map((n,i)=>{
    let g=canvas(744,608)
    return {g,o:print(scene,n,g.canvas,i===0?10:7+i*.1,true)}
  })
  const dinghy=canvas(660,322),boat=print(scene,'scout',dinghy.canvas,11,true)
  const men=Array.from({length:18},(_,i)=>{
    let g=canvas(120,288)
    g.translate(60,277);g.scale(2,2);sailor(g,i)
    return print(scene,'sailor'+(i+1),g.canvas,12)
  })
  // A fine grain screen, fixed to the printed sheet even when the lens travels.
  const fleck=new T.ShaderMaterial({
    uniforms:{scale:{value:new T.Vector2()},shift:{value:new T.Vector2()}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform vec2 scale,shift;
      float speck(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec2 p=(v-.5)*scale+shift;
        float a=speck(floor(p*.82))-.5;
        float b=speck(floor(p*vec2(.22,.66)))-.5;
        float f=a*.085+b*.034;
        gl_FragColor=vec4(vec3(step(0.,f)),abs(f));
      }`,
    transparent:true,depthTest:false,depthWrite:false
  })
  let fibers=new T.Mesh(quad,fleck)
  fibers.renderOrder=20;scene.add(fibers)
  function begin(cam,t){
    const z=cam.position.z,h=z*200*Math.tan(cam.fov*Math.PI/360),w=h*16/9
    const x=cam.position.x*100,y=-cam.position.y*100
    const k=w/1920
    view={x,y,w,h,z,k}
    for(let o of [...portraits,...fleet.map(p=>p.o),boat,sphere,...men])o.visible=false
    move(marks,x,y,w,h)
    move(fibers,x,y,w,h)
    fleck.uniforms.scale.value.set(w,h);fleck.uniforms.shift.value.set(x,-y)
    marks.material.map.needsUpdate=true
    under.resetTransform();under.clearRect(0,0,1920,1080)
    under.translate(960,540);under.scale(1/k,1/k);under.translate(-x,-y)
    function screen(fn,a=1){
      under.save();under.resetTransform();under.globalAlpha*=a;fn();under.restore()
    }
    function beam(X,Y){light.set((X-x)*2/w,(y-Y)*2/h)}
    beam(x-350*k,y-140*k)
    function ship(i,X,Y,s,a=1,options={}){
      if(a<=.001)return
      const {g,o}=fleet[i]
      g.resetTransform();g.clearRect(0,0,744,608);g.translate(372,497)
      if(options.east)g.scale(-1,1)
      carrack(g,t+i*.65,{victoria:!i,...options})
      o.material.map.needsUpdate=true
      move(o,X,Y-193*s,744*s,608*s,a)
    }
    function scoutBoat(X,Y,s,back,a){
      dinghy.resetTransform();dinghy.clearRect(0,0,660,322);dinghy.translate(330,176)
      if(back)dinghy.scale(-1,1)
      scout(dinghy,t)
      boat.material.map.needsUpdate=true;move(boat,X,Y-15*s,660*s,322*s,a)
    }
    function face(i,X,Y,s,a){
      move(portraits[i],X,Y,700*s,820*s,a)
    }
    function man(i,X,Y,s,a){move(men[i],X,Y-66*s,60*s,144*s,a)}
    function disc(angle){move(sphere,0,0,1100,1100,1,angle)}
    return {...view,g:under,...art(under,true),screen,beam,ship,scoutBoat,face,man,disc}
  }
  return begin
}
