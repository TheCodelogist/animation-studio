import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const PI = Math.PI, TAU = 2 * PI
const V = (x,y,z) => new T.Vector3(x,y,z)
export const small = .3, large = .54, pin = .078
export const near = -.95, far = 1.05, cupX = 1.68
export const rail = x => 2.88 - .12*x
export const gap = x => Math.max(.13, small + .12*(x-near))
export function onTrack(x,r) {
  const h = Math.sqrt(Math.max(0,(r+pin)**2 - (gap(x)+pin)**2))
  return rail(x) + h * 1.007
}

function limestone() {
  const c = document.createElement('canvas')
  c.width = 1536
  c.height = 512
  const g = c.getContext('2d'), im = g.createImageData(c.width,c.height)
  let seed = 23871
  const rand = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296
  const beds = Array.from({length:600},()=>rand()-.5)
  for(let y=0; y<c.height; ++y) for(let x=0; x<c.width; ++x) {
    const n = y+27+9*Math.sin(x/305+y/109)+3*Math.sin(x/72+y/44)
    const grain = 7*(rand()-.5)+5*beds[Math.floor(n)]+9*beds[Math.floor(n/11)]
    const i = (y*c.width+x)*4
    im.data[i]=235+grain
    im.data[i+1]=228+grain
    im.data[i+2]=215+grain
    im.data[i+3]=255
  }
  g.putImageData(im,0,0)
  g.fillStyle = 'rgba(98,74,40,.16)'
  for(let i=0;i<2700;i++) {
    g.beginPath()
    g.ellipse(1536*rand(),512*rand(),.3+3*rand()**4,.24+.5*rand(),0,0,TAU)
    g.fill()
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function workshop({scene,renderer}) {
  const studio = new RoomEnvironment(), pmrem = new T.PMREMGenerator(renderer)
  const envMap = pmrem.fromScene(studio,.022).texture
  pmrem.dispose()
  studio.dispose()
  const mat = (color,metalness=0,roughness=.55,options={}) =>
    new T.MeshStandardMaterial({color,metalness,roughness,...(metalness ? {envMap,envMapIntensity:.86} : {}),...options})
  const brass = mat('#D4AF37',.84,.235), gold = mat('#FFDA88',.9,.18)
  const bronze = mat('#A06323',.82,.29), iron = mat('#1C2433',.64,.32)
  const black = mat('#18181B',.4,.3), blue = mat('#2563EB',.16,.22)
  const ivory = mat('#F2EFE9'), porcelain = mat('#FFF6E3',0,.19)
  const group = (name,x=0,y=0,z=0,parent=scene) => {
    const o = new T.Group()
    o.name = name
    parent.add(o)
    o.position.set(x,y,z)
    return o
  }
  function part(geo,material,x,y,z,parent=scene) {
    const o = new T.Mesh(geo,material)
    o.position.set(x,y,z)
    o.castShadow = o.receiveShadow = true
    parent.add(o)
    return o
  }
  const box = (w,h,d,r,m,...args) => part(new RoundedBoxGeometry(w,h,d,3,r),m,...args)
  function rod(a,b,r,m,parent=scene) {
    const d = b.clone().sub(a), p = a.clone().lerp(b,.5)
    const o = part(new T.CylinderGeometry(r,r,d.length(),32),m,p.x,p.y,p.z,parent)
    o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())
    return o
  }
  const ring = (r,w,m,x,y,z,parent=scene,arc=TAU) =>
    part(new T.TorusGeometry(r,w,16,96,arc),m,x,y,z,parent)
  function casting(shape,depth,bevel,m,x,y,z,parent) {
    const geo = new T.ExtrudeGeometry(shape,{depth,curveSegments:30,bevelSegments:4,bevelSize:bevel,bevelThickness:bevel})
    geo.translate(0,0,-depth/2)
    return part(geo,m,x,y,z,parent)
  }
  const shadeCanvas = document.createElement('canvas')
  shadeCanvas.width = shadeCanvas.height = 128
  const g = shadeCanvas.getContext('2d'), fade = g.createRadialGradient(64,64,0,64,64,64)
  fade.addColorStop(0,'#35210C')
  fade.addColorStop(.52,'rgba(57,36,10,.68)')
  fade.addColorStop(1,'rgba(57,36,10,0)')
  g.fillStyle=fade
  g.fillRect(0,0,128,128)
  const shadowMap = new T.CanvasTexture(shadeCanvas)
  function shadow(x,y,z,w,d,opacity,parent) {
    const m = new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,opacity})
    const o = part(new T.PlaneGeometry(w,d),m,x,y,z,parent)
    o.rotation.x=-PI/2
    o.castShadow=o.receiveShadow=false
    return o
  }

  // The stepped stone base sits on a continuous ivory work surface.
  box(85,.2,70,.06,ivory,0,-.61,0)
  const plaster = mat('#DDD7CC',0,.95,{emissive:'#F2EFE9',emissiveIntensity:.27})
  box(82,36,.35,.12,plaster,0,16,-7.3)
  const map = limestone()
  box(11.34,.23,3.02,.08,mat('#C6BCAE'),-1.42,-.39,0)
  box(11.98,.32,3.58,.075,mat('#ffffff',0,.73,{map,bumpMap:map,bumpScale:.01}),-1.42,-.16,0)
  shadow(-1.36,-.505,0,16.8,5.6,.4)
  function screw(x,y,z,r,parent) {
    rod(V(x,y,z),V(x,y,z+.035),r,gold,parent)
    box(r*1.37,r*.17,.009,.003,bronze,x,y,z+.037,parent).rotation.z=.54
  }
  function trestle(x,h,z) {
    const web = new T.Shape()
    web.moveTo(-.32,.09)
    web.lineTo(.32,.09)
    web.quadraticCurveTo(.14,h*.54,.105,h)
    web.lineTo(-.105,h)
    web.quadraticCurveTo(-.14,h*.54,-.32,.09)
    const slot = new T.Path()
    slot.absellipse(0,h*.46,.071,h*.31,0,TAU,true)
    web.holes.push(slot)
    casting(web,.17,.022,iron,x,0,z)
    box(.78,.107,.52,.03,black,x,.055,z)
    box(.69,.043,.4,.014,brass,x,.12,z)
    screw(x,h-.11,z+.11,.077)
    shadow(x,.004,z,1.32,.92,.52)
  }
  for(const x of [-6.48,-5.01,-3.53,3.86]) {
    const h = rail(x)-.16, z = gap(x)+pin
    trestle(x,h,-.23)
    rod(V(x,h,-Math.max(.44,z+.1)),V(x,h,z+.1),.1,iron)
    for(const side of [-1,1]) rod(V(x,h,side*z-.06),V(x,h,side*z+.06),.111,brass)
  }
  // Both rails use the same sampled centreline as the sphere contact calculation.
  const point = (x,side) => V(x,rail(x),side*(pin+gap(x)))
  for(const side of [-1,1]) {
    const path = new T.Curve()
    path.getPoint = u => point(-6.76+10.74*u,side)
    part(new T.TubeGeometry(path,144,pin,32,false),brass,0,0,0)
    for(const x of [-6.72,near,far,3.93]) {
      rod(point(x-.064,side),point(x+.064,side),pin+.007,x===near?blue:iron)
      for(const offset of [-.073,.073])
        rod(point(x+offset-.009,side),point(x+offset+.009,side),pin+.009,gold)
    }
  }

  // A swinging stop pivots on the back journal of each brass hoop.
  function gate(x,name) {
    const y = rail(x)
    const support = group(name+'Arch',x,y+.56,0)
    support.rotation.z = -Math.atan(.12)
    box(.57,.13,.19,.035,iron,x+.072,y-.24,0)
    // Leave the near side of the arch open across the rolling path.
    const start=4.25, finish=1.98
    const arc=(radius,tube,metal,x,angle,length) => {
      const band=ring(radius,tube,metal,x,0,0,support,length)
      band.rotation.set(0,PI/2,angle,'YXZ')
    }
    arc(.804,.091,brass,0,start,TAU-start+finish)
    arc(.804,.028,gold,-.084,start,TAU-start+finish)
    arc(.805,.096,blue,0,1.32,.48)
    for(const angle of [start,finish])
      part(new T.SphereGeometry(.098,32,20),gold,0,.804*Math.sin(angle),-.804*Math.cos(angle),support)
    rod(V(x-.17,y+.41,-.79),V(x+.3,y+.41,-.79),.123,bronze)
    const hinge = group(name,x+.21,y+.41,-.79)
    rod(V(-.12,0,0),V(.14,0,0),.082,gold,hinge)
    box(.142,.24,1.36,.045,brass,0,0,.61,hinge)
    box(.153,.249,.17,.032,blue,0,0,1.17,hinge)
    box(.11,.098,.51,.032,iron,0,0,-.18,hinge)
    part(new T.SphereGeometry(.108,32,24),blue,0,0,-.41,hinge)
    return hinge
  }
  const front=gate(-3.74,'frontGate'), back=gate(-5.22,'backGate')

  // Enamel-lined spun brass cups, with a rolled lip and a recessed foot.
  function cup(side) {
    const node = group(side<0?'smallCup':'largeCup',side*cupX)
    const enamel = side<0 ? blue : iron
    const turn = (points,m) => part(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),112),m,0,0,0,node)
    shadow(0,.006,0,2.55,2.48,.44,node)
    turn([[0,0],[.64,0],[.685,.032],[.685,.092],[.62,.134],[0,.134]],bronze)
    turn([[.51,.08],[.685,.115],[.766,.17],[.84,.265],[.96,.51],[.978,.565],[.96,.59],[.894,.59],[.88,.55],[.78,.34],[.66,.23],[.45,.17],[0,.17]],brass)
    turn([[.715,.134],[.772,.17],[.843,.261],[.88,.336]],enamel)
    turn([[.889,.55],[.785,.332],[.67,.219],[.46,.169],[0,.169]],porcelain)
    for(const [r,y,w,m] of [[.66,.077,.025,gold],[.875,.337,.016,gold],[.93,.573,.048,gold],[.951,.49,.014,bronze]])
      ring(r,w,m,0,y,0,node).rotation.x=PI/2
    return node
  }
  const left=cup(-1),right=cup(1)
  // The bevels follow the two deflecting faces. A recessed maker's medallion
  // identifies the rig in the opening and closing views.
  const prism=group('prism')
  trestle(0,.57,-.15)
  // The central foot fits between the bowls. Only the thin flange overhangs their lips.
  box(1.32,.104,1.08,.027,blue,0,.593,0,prism)
  box(2.15,.05,1.18,.015,blue,0,.655,0,prism)
  box(2.1,.022,1.14,.008,gold,0,.684,0,prism)
  function triangle(w,base,tip) {
    const s=new T.Shape()
    s.moveTo(-w,base)
    s.lineTo(w,base)
    s.lineTo(0,tip)
    s.closePath()
    return s
  }
  casting(triangle(1.04,.69,1.94),.97,.029,brass,0,0,0,prism)
  casting(triangle(.87,.768,1.814),.022,.014,gold,0,0,.521,prism)
  casting(triangle(.804,.801,1.763),.023,.011,iron,0,0,.548,prism)
  for(const x of [-.604,.604]) screw(x,.883,.57,.042,prism)
  screw(0,1.525,.57,.04,prism)
  const badge=document.createElement('canvas')
  badge.width=512
  badge.height=192
  const ink=badge.getContext('2d')
  ink.fillStyle='#FFE6AC'
  ink.textAlign='center'
  ink.textBaseline='middle'
  ink.font='bold 180px Arial, sans-serif'
  ink.fillText('Mia',256,102)
  const signature=new T.CanvasTexture(badge)
  signature.colorSpace=T.SRGBColorSpace
  part(new T.PlaneGeometry(.847,.318),new T.MeshBasicMaterial({map:signature,alphaTest:.42}),0,1.088,.575,prism).castShadow=false

  function bead(name,r,isBlue) {
    const node=group(name)
    const glass = new T.MeshPhysicalMaterial({
      color:isBlue?'#2563EB':'#DAF1FF',roughness:.055,metalness:0,
      clearcoat:1,clearcoatRoughness:.04,transmission:isBlue?.58:.955,
      ior:1.51,thickness:(isBlue?1.86:1.45)*r,attenuationDistance:2.7*r,
      attenuationColor:isBlue?'#164EDA':'#ABD6EE',envMap,envMapIntensity:1.14,
      specularIntensity:1
    })
    // Increase optical density at grazing angles, leaving the centre clear.
    glass.onBeforeCompile = shader => {
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge = 1.0 - max(0.,dot(normalize(vViewPosition),normal));
        // Keep a neutral core when the transmitted background is solid brass.
        if (diffuse.r > .5) {
          float luma = dot(outgoingLight,vec3(.2126,.7152,.0722));
          outgoingLight = mix(outgoingLight,vec3(.88,.98,1.04)*luma,.55);
        }
        outgoingLight *= 1.0 - .69 * smoothstep(.18,.83,edge);
        outgoingLight += vec3(.28,.54,.83)*pow(edge,7.);
        #include <opaque_fragment>
      `)
    }
    part(new T.SphereGeometry(r,80,56),glass,0,0,0,node)
    const fleck=mat(isBlue?'#83CBFF':'#FAFEFF',.36,.11)
    for(const [x,y,z,s] of [[.44,.35,.45,.037],[.33,.27,.5,.017],[-.54,-.26,-.35,.024]]) {
      part(new T.SphereGeometry(r*s,16,12),fleck,r*x,r*y,r*z,node).castShadow=false
    }
    const contact=shadow(0,.177,0,r*3,r*2.85,.45)
    return {node,contact}
  }
  const lead=bead('blueBead',small,true), follower=bead('clearBead',large,false)
  const softbox=new T.PointLight('#FFF0D5',1,5,2)
  softbox.name='followLight'
  scene.add(softbox)
  return {front,back,lead,follower,left,right,softbox}
}
