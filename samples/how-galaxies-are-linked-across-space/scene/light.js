import * as T from 'three'

export const tau = Math.PI * 2
export function randomStream(seed) {
  let n = seed >>> 0
  const random = () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
  random.g = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(tau * random())
  return random
}
export function ease(a, b, x) {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
export const span = (f,a,b,c,d) => ease(a,b,f)*(1-ease(c,d,f))
export const mix = (a,b,u) => a+(b-a)*u
export const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255)
export const ink = rgb('#02040C'), blue = rgb('#235796'), ice = rgb('#91DFFF')
export const violet = rgb('#856ACD'), rose = rgb('#FE948E'), pearl = rgb('#FFF6E9')
export const frost = [.75,.84,1], amber = [1,.62,.32], indigo = [.31,.47,1]
export const pink = [1,.21,.41]
export function group(parent,name) {
  const g = new T.Group()
  g.name = name
  parent.add(g)
  return g
}

// Each point carries a physical diameter, surface brightness, optical profile
// and position in the light sweep. Colours are specified in display space.
const vertex = `
  attribute vec3 tint;
  attribute vec4 light;
  attribute vec2 shape;
  uniform float gain, heightPx, clock, front, wander, floorPx;
  varying vec4 flux;
  varying vec3 lens;
  void main(){
    vec3 p=position;
    float seed=dot(p,vec3(12.34,31.3,68.1));
    p+=wander*vec3(sin(clock*.54+seed),cos(clock*.37+seed),sin(clock*.4-seed));
    vec4 view=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*view;
    float scale=length(modelViewMatrix[0].xyz);
    float px=light.x*scale*projectionMatrix[1][1]*.5*heightPx/max(.1,-view.z);
    float base=floorPx*heightPx/1080.;
    float size=max(base,px);
    gl_PointSize=clamp(size,1.,720.);
    float reveal=smoothstep(-.09,.055,front-light.w);
    float pulse=1.+.55*exp(-pow(abs((front-light.w-.046)*10.),2.));
    float exposure=gain*reveal*pulse*light.y*smoothstep(.4,2.,-view.z);
    exposure*=mix(.10,1.,min(1.,px/max(.1,base)));
    if(light.z>1.5) exposure*=.92+.08*sin(seed*21.+clock*2.);
    flux=vec4(tint,exposure);
    lens=vec3(light.z,shape);
  }
`
const fragment = `
  varying vec4 flux;
  varying vec3 lens;
  void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float d=dot(q,q);
    if(d>1.) discard;
    vec3 col=flux.rgb;
    float a;
    if(lens.x<.5){
      a=exp(-4.8*d);
    } else if(lens.x<1.5){
      a=exp(-5.*d)*(1.-d);
    } else {
      float c=cos(lens.y), s=sin(lens.y);
      vec2 b=vec2(q.x*c+q.y*s,q.y*c-q.x*s);
      if(lens.x<2.5){
        float e=dot(b*vec2(1.,lens.z),b*vec2(1.,lens.z));
        a=.17*exp(-5.*e)+.57*exp(-30.*e)+.78*exp(-165.*e);
        col=mix(col,vec3(1.,.96,.9),.65*exp(-64.*e));
      }else{
        vec2 u=abs(b);
        float ray=exp(-125.*min(u.x,u.y))*(1.-sqrt(d));
        a=.19*exp(-8.*d)+.45*exp(-85.*d)+1.3*exp(-630.*d)+.53*ray;
        col=mix(col,vec3(1.),.75*exp(-220.*d)+.12*ray);
      }
    }
    gl_FragColor=vec4(col,min(1.,flux.w*a));
  }
`
export class Field {
  constructor() {
    this.positions=[]; this.tints=[]; this.optics=[]; this.shapes=[]
  }
  dot(x,y,z,tint,size,power,profile=0,phase=0,angle=.15,ratio=1) {
    this.positions.push(x,y,z)
    this.tints.push(...tint)
    this.optics.push(size,power,profile,phase)
    this.shapes.push(angle,ratio)
  }
  finish(parent,name,heightPx,{floor=1.8,wander=0,order=2,dust=false}={}) {
    const g=new T.BufferGeometry()
    for(const [name,data,n] of [['position',this.positions,3],['tint',this.tints,3],
      ['light',this.optics,4],['shape',this.shapes,2]]) g.setAttribute(name,new T.Float32BufferAttribute(data,n))
    this.positions=this.tints=this.optics=this.shapes=null
    const uniforms={}
    for(const [k,v] of Object.entries({heightPx,clock:0,front:2,gain:1,wander,floorPx:floor})) uniforms[k]={value:v}
    const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,
      blending:dust?T.NormalBlending:T.AdditiveBlending,transparent:true,depthWrite:false,depthTest:false})
    const obj=new T.Points(g,m)
    obj.name=name
    obj.renderOrder=order
    parent.add(obj)
    return (gain,t,front=2)=>{
      obj.visible=gain>.001
      uniforms.gain.value=gain
      uniforms.clock.value=t
      uniforms.front.value=front
    }
  }
}

// Faint folded clouds behind the map, baked once. Sparse foreground
// diffraction spikes move separately from the much more distant stars.
export function sky(scene,height) {
  const r=randomStream(3724), table=Float32Array.from({length:65536},()=>r()-.5)
  const at=(x,y)=>table[(x&255)+256*(y&255)]
  function noise(x,y) {
    const a=Math.floor(x), b=Math.floor(y), u=ease(0,1,x-a), v=ease(0,1,y-b)
    return mix(mix(at(a,b),at(a+1,b),u),mix(at(a,b+1),at(a+1,b+1),u),v)
  }
  const w=1920,h=1080, data=new Uint8Array(w*h*4)
  for(let j=0,i=0;j<h;j++) for(let k=0;k<w;k++,i+=4) {
    const x=k/w-.5,y=j/h-.5,u=x*6+.66*noise(x*5,7+y*3),v=y*4+.47*noise(x*8,y*5)
    let f=0
    for(let a=1;a<129;a*=2) f+=noise(u*a+13,v*a+36)*a**(-.6)
    const ridge=Math.exp(-2.1*Math.abs(v-.61*u+.14+f*.58))*(.48+Math.abs(f))
    const haze=Math.exp(-.94*Math.abs(v-.74*u-.19+f))*(.6+.32*f)
    const warmth=ease(-.22,.51,x+y+.35*f)
    const speck=(r()-.5)*3+(r()<.005?100*r()**3:0)
    const n=.76-.65*(x*x+y*y)
    data[i]=Math.max(0,2+speck+n*((9+31*warmth)*ridge+7*haze))
    data[i+1]=Math.max(0,4+speck+n*((23-14*warmth)*ridge+10*haze))
    data[i+2]=Math.max(0,12+speck+n*((47-13*warmth)*ridge+21*haze))
    data[i+3]=255
  }
  const tex=new T.DataTexture(data,w,h)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  const uniforms={map:{value:tex},shift:{value:new T.Vector2()},dim:{value:1}}
  const backdrop=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,.999,1.);}`,
    fragmentShader:`uniform sampler2D map; uniform vec2 shift; uniform float dim; varying vec2 v;
      void main(){vec3 c=texture2D(map,.94*v+.03+shift).rgb;
        gl_FragColor=vec4(mix(vec3(.008,.016,.047),c,dim),1.);}`
  }))
  backdrop.frustumCulled=false
  backdrop.renderOrder=-15
  scene.add(backdrop)
  const stars=new Field()
  for(let i=0;i<7200;i++){
    const x=(r()-.5)*130,y=(r()-.5)*86,z=-9-48*r(), a=r()
    const tint=r()<.15?amber:r()<.35?ice:frost
    stars.dot(x,y,z,tint,.03+.085*a**6,.14+.76*a**3)
    if(a>.92) stars.dot(x,y,z,tint,.33+1.44*r()**3,.6+.55*r(),3)
  }
  const paint=stars.finish(scene,'deepField',height,{wander:.024,order:-9})
  return (t,dim,phase)=>{
    uniforms.shift.value.set(.018*Math.sin(phase),-.016*Math.sin(2*phase))
    uniforms.dim.value=dim
    paint(dim,3.2*Math.sin(phase))
  }
}
