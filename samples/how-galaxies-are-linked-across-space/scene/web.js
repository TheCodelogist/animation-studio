import * as T from 'three'
import {Field,randomStream,group,tau,ice,blue,frost,violet,indigo,amber,pearl,rose,pink,ease,mix} from './light.js'
import {sites} from './galaxies.js'
const {cos,sin,PI,sqrt}=Math
const V=p=>new T.Vector3(...p)
const spline=points=>new T.CatmullRomCurve3(points.map(V))

// The paired clusters border the same large opening in both map views.
// Additional cells branch away in depth, keeping the centre free of edges.
const nodes=[...sites,
  [-1.25,-3.75,.89],[1.86,-3.01,.48],[-2.83,3.56,-.85],[.92,3.95,.86],
  [-7.8,4.73,1.37],[-9.74,.37,-1.75],[-7.3,-2.46,.07],[-5.48,-6.9,-1.87],
  [.84,-7.55,2.15],[5.63,-5.86,-.43],[8.46,-2.7,1.6],[9.97,2.36,-.87],
  [7.24,4.68,.94],[3.74,7.91,-2.2],[-1.26,7.5,.44],[-6.35,9.1,-2.4],
  [-13.5,7.21,-2],[-12.64,3.46,2.4],[-14.2,-2.43,1.82],[-10.52,-6.85,.9],
  [-8,-9.52,-2],[4.41,-10.12,1],[11.2,-6.22,-.3],[14.94,-3.23,2],
  [13.72,1.23,-2],[11.68,6.25,1.43],[6.71,9.92,-2.31]]
const paths=[
  [1,0,6,7,2,3],[6,8,9,10,1],[0,9],[8,19,18,6],[7,17,16,2],[18,7],[18,17],
  [3,14,15,16],[2,15],[4,11,10],[11,12,5],[12,13,14],[5,13],[19,20,21,8],
  [21,9,22,23,10],[21,22],[23,24,11],[24,12,25,13,26,14],[26,27,28,15],
  [27,14],[28,29,16],[29,30,17],[30,16],[23,11]]
const lower=spline([nodes[1],nodes[4],nodes[5],nodes[3]])
export const bridgePath = spline([[-4.44,-.39,.02],[-3.39,-.36,.06],[-1.81,-.45,.4],
  [-.27,.02,.28],[1.56,.23,.03],[3.01,.58,-.13],[4.45,.575,-.04]])

function thread(field,curve,r,strength,phase,sections=1) {
  const g=r.g
  for(let j=0;j<sections;j++){
    const phase0=tau*r()
    for(let k=0;k<10;k++){
      const s=k<5?.073:.38, dx=s*g(),dy=s*g(),dz=s*g(), a=tau*r()
      for(let i=0;i<137;i++) {
        const u=r(), p=curve.getPoint((j+u)/sections), b=sin(PI*u)
        const q=b*(.82+.22*cos(14*u+a)+.1*sin(29*u-a))
        const d=.014+.13*r()**3
        const x=p.x+dx*q+d*g()+b*(.072*sin(11*u+phase0)+.025*cos(36*u))
        const y=p.y+dy*q+d*g()+b*(.077*cos(14*u-phase0)+.023*sin(37*u))
        const z=p.z+dz*q+d*g(), v=phase(x,y,z)
        const lum=(.81+.31*sin(21*u+a)+.29*cos(45*u+phase0)+.2*sin(78*u))*
          (.82+.32*cos(10*u+phase0))*strength*(k<5?1:.54)
        const tint=r()<.13?amber:k%3===0?violet:r()<.44?ice:indigo
        field.dot(x,y,z,tint,.023+.041*r()**3,lum*(.16+.58*r()**3),0,v)
        if(i%19===0) field.dot(x,y,z,tint,.21+.44*r(),.042*lum,1,v)
        if(r()<.006) field.dot(x,y,z,tint,.27+.45*r(),.83*lum,3,v)
      }
    }
  }
}
function junction(f,r,p,w,phase) {
  const [x,y,z]=p, g=r.g
  for(let j=0;j<660*w;j++){
    const d=(.036+.46*r()**3)*sqrt(w)
    f.dot(x+g()*d,y+g()*d,z+g()*d,r()<.48?amber:frost,.025+.037*r(),
      w*(.16+.49*r()**2),0,phase)
  }
  f.dot(x,y,z,violet,2.1*w,.24,1,phase)
  f.dot(x,y,z,amber,1.17*w,.41,1,phase)
  f.dot(x,y,z,pearl,.92*w,1,3,phase)
}
export function network(scene,height){
  const map=group(scene,'galaxyMap'), r=randomStream(124379)
  const far=new Field(),web=new Field(),focus=new Field(),knots=new Field()
  const phase=(x,y)=>.5+.029*x+.015*y+.057*sin(y*1.37)
  for(const path of paths) {
    const c=spline(path.map(i=>nodes[i]))
    thread(web,c,r,path===paths[0]?1.1:.49+r()*.53,phase,path.length-1)
  }
  thread(focus,lower,r,1.29,phase,3)
  nodes.forEach((p,i)=>{
    if(i>3) junction(knots,r,p,i<8?.94:.49+.7*r(),.33*phase(...p)-.24)
  })
  // Satellite sheets recede away from the bright foreground cells.
  const remote=[]
  for(let i=0;i<118;i++){
    const a=i*2.4,d=8+16*sqrt(r())
    remote.push([cos(a)*d*1.32,sin(a)*d,-4-r()*10])
  }
  for(const [i,p] of remote.entries()){
    const near=remote.map((q,j)=>[j,Math.hypot(q[0]-p[0],q[1]-p[1],.29*(q[2]-p[2]))])
      .sort((a,b)=>a[1]-b[1]).slice(1,4)
    for(const [j] of near) if(j>i) {
      const q=remote[j], mid=p.map((x,k)=>(x+q[k])*.5+.37*r.g())
      thread(far,spline([p,mid,q]),r,.31+.43*r(),phase)
    }
    junction(far,r,p,.4+.47*r(),phase(...p))
  }
  const depth=far.finish(map,'outerCells',height,{wander:.021,order:-6})
  const net=web.finish(map,'strands',height,{wander:.017,order:-5})
  const near=focus.finish(map,'foregroundStrand',height,{wander:.012,order:2})
  const highlights=knots.finish(map,'galaxyKnots',height,{wander:.012,order:1})
  return (t,alpha,front,detail)=>{
    map.visible=alpha>.001
    depth(alpha*.54*(1-detail),t,front-.06)
    net(alpha*(1-.85*detail),t,front)
    near(alpha*(1-.28*detail),t,front)
    highlights(alpha*(1-.55*detail),t,front)
  }
}

// Uneven density shells. The rough inner surface gets a grazing violet
// rim and the outer shells appear only as thin longitudinal contours.
export function matter(scene){
  const root=group(scene,'darkMatter')
  const uniforms={alpha:{value:0},sweep:{value:0},clock:{value:0}}
  function radius(u,a){
    return (.47+.38*Math.pow(Math.abs(cos(PI*3*u)),8)+.073*sin(43*u)+.043*cos(77*u))*
      (1+.081*cos(3*a+32*u)+.044*sin(7*a-48*u)+.024*cos(13*a+120*u))
  }
  const geo=new T.TubeGeometry(lower,264,1,48,false)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const u=geo.attributes.uv.getX(i),a=geo.attributes.uv.getY(i)*tau
    const p=new T.Vector3().fromBufferAttribute(pos,i),c=lower.getPointAt(u)
    p.sub(c).multiplyScalar(radius(u,a)).add(c)
    pos.setXYZ(i,p.x,p.y,p.z)
  }
  geo.computeVertexNormals()
  const surface=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 n,eye; varying vec2 coord;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz; n=normalMatrix*normal; coord=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float alpha,sweep,clock;
      varying vec3 n,eye; varying vec2 coord;
      void main(){
        vec3 N=normalize(n);
        float rim=pow(1.-clamp(dot(N,normalize(eye)),0.,1.),3.8);
        float key=.23+.77*max(0.,dot(N,normalize(vec3(-.35,1.,-.1))));
        float grain=fract(sin(dot(floor(coord*vec2(2100.,420.)),vec2(15.19,61.3)))*8345.82);
        float s=smoothstep(-.1,.07,sweep-coord.x);
        vec3 body=vec3(.014,.019,.059)+vec3(.056,.04,.125)*key*(.5+grain);
        vec3 edge=vec3(.55,.45,.98)*rim*(key+.33);
        gl_FragColor=vec4(body+edge,alpha*s*.91);
      }`
  }))
  surface.name='densityShell'
  surface.renderOrder=-2
  root.add(surface)
  const points=[],params=[]
  for(let k=0;k<26;k++){
    let last
    for(let j=0;j<=210;j++){
      const u=j/210,a=tau*k/26+u*3+.21*sin(16*u+k)
      const n=Math.round(u*264), d=radius(u,a)*(1.04+.36*(k%4)/3)
      const p=lower.getPointAt(u).addScaledVector(geo.normals[n],-cos(a)*d)
        .addScaledVector(geo.binormals[n],sin(a)*d)
      if(last){
        points.push(...last.toArray(),...p.toArray())
        params.push((j-1)/210,k,u,k)
      }
      last=p
    }
  }
  const lines=new T.BufferGeometry()
  lines.setAttribute('position',new T.Float32BufferAttribute(points,3))
  lines.setAttribute('weight',new T.Float32BufferAttribute(params,2))
  const wire=new T.LineSegments(lines,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`attribute vec2 weight; varying vec2 w;
      void main(){w=weight; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 w; uniform float alpha,sweep,clock;
      void main(){
        float a=alpha*smoothstep(-.1,.07,sweep-w.x)*(.33+.21*sin(31.*w.x+3.*w.y-clock));
        gl_FragColor=vec4(.55,.47,1.,a);
      }`
  }))
  wire.renderOrder=-1
  root.add(wire)
  return (t,alpha,sweep)=>{
    root.visible=alpha>.001
    uniforms.alpha.value=alpha
    uniforms.sweep.value=sweep
    uniforms.clock.value=t
  }
}

// Trace equal brightness curves on the integrated X-ray map. March the
// cells once, keeping the time of exposure at each individual vertex.
function isophotes(scene) {
  const rows=165, cols=361, step=.04, field=new Float32Array(rows*cols)
  const src=randomStream(2145)
  function kernel(x,y,w,a) {
    const cx=x/step+180,cy=y/step+82,s=w/step
    for(let j=Math.max(0,Math.floor(cy-3*s));j<=Math.min(rows-1,cy+3*s);j++)
      for(let i=Math.max(0,Math.floor(cx-3*s));i<=Math.min(cols-1,cx+3*s);i++)
        field[i+j*cols]+=a*Math.exp(-((i-cx)**2+(j-cy)**2)/(2*s*s))
  }
  for(const [x,y] of sites){
    kernel(x,y,.64,1.35)
    kernel(x,y,.26,1.46)
    for(let i=0;i<22;i++) kernel(x+.5*src.g(),y+.39*src.g(),.07+.21*src(),.25*src())
  }
  for(let k=0;k<220;k++){
    const p=bridgePath.getPoint(k/219)
    kernel(p.x,p.y+.057*src.g(),.19+.17*src(),.048+.022*sin(k*.17))
    kernel(p.x+.15*src.g(),p.y+.36*src.g(),.05+.13*src(),.096*src())
  }
  const coords=[],weights=[]
  const corners=[[0,0],[1,0],[1,1],[0,1]]
  for(const level of [.19,.43,.78,1.24,1.92,2.7]){
    for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
      const n=i+j*cols
      const c=[field[n],field[n+1],field[n+cols+1],field[n+cols]]
      for(let a=0;a<4;a++){
        const b=(a+1)%4
        if((c[a]<level)===(c[b]<level))continue
        const f=(level-c[a])/(c[b]-c[a])
        const x=(i-180+mix(corners[a][0],corners[b][0],f))*step
        const y=(j-82+mix(corners[a][1],corners[b][1],f))*step
        const depth=bridgePath.getPoint(Math.min(1,Math.max(0,x/8.9+.5))).z
        coords.push(x,y,depth+.065)
        weights.push(Math.max(-.23,1-Math.abs(x)/4.38),level)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geometry.setAttribute('profile',new T.Float32BufferAttribute(weights,2))
  const uniforms={alpha:{value:0},front:{value:0}}
  const curves=new T.LineSegments(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`attribute vec2 profile; varying vec2 q;
      void main(){q=profile;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q; uniform float alpha,front;
      void main(){
        float light=smoothstep(-.07,.09,front-q.x);
        float a=alpha*light*(.28+.09*sin(q.x*24.+q.y*5.)+.23*(1.-light));
        gl_FragColor=vec4(1.,.54,.49,a);
      }`
  }))
  curves.name='xrayContours'
  curves.renderOrder=6
  scene.add(curves)
  return (alpha,front)=>{
    curves.visible=alpha>.001
    uniforms.alpha.value=alpha
    uniforms.front.value=front
  }
}

// Multi-scale hot plasma. Broad turbulent knots sit under narrow streamers.
// The X-ray exposure advances inwards from both pairs along the same curve
// as the vanishing pencil line in the visible-light shot.
function plasma(f,curve,r,hot,density,width,phase){
  const g=r.g
  for(let k=0;k<27;k++){
    const a=tau*r(), dy=g()*.17*width, dz=g()*.19*width
    const tint=hot?(k%4===0?pink:k%5===0?amber:rose):(k%3?ice:indigo)
    for(let i=0;i<density;i++){
      const u=r(), p=curve.getPoint(u), w=(.042+r()**3*.31)*width
      const flow=.68+.36*cos(u*18+a)+.26*sin(u*41+a)
      const x=p.x+g()*w, y=p.y+dy*flow+g()*w+.051*sin(25*u+a),z=p.z+dz*flow+w*g()
      const value=phase(u)+.027*g()
      const lum=(.67+.26*cos(37*u+a)+.16*cos(72*u))*(hot?1:.75)
      f.dot(x,y,z,tint,.012+r()*.026,lum*(.09+.39*r()**2),0,value)
      if(i%8===0) f.dot(x,y,z,tint,.14+.39*r(),.055*lum,1,value)
      if(i%49===0) f.dot(x,y,z,hot?pink:blue,.76+r()*.96,.044*lum,1,value)
    }
  }
}
export function gas(scene,height){
  const r=randomStream(6824), cool=new Field(), hot=new Field(),pulse=new Field()
  const contours=isophotes(scene)
  plasma(cool,lower,r,false,590,1.13,u=>u)
  plasma(hot,bridgePath,r,true,590,1.08,u=>1-Math.abs(2*u-1))
  for(let j=0;j<4;j++){
    const [x,y,z]=sites[j], end=j<2?0:1
    const curve=spline([sites[j],[(x+(end?4.45:-4.44))*.5+.17*sin(j+1),y*.48+(end?.27:-.2),z*.5],
      bridgePath.getPoint(end).toArray()])
    plasma(hot,curve,r,true,93,1.24,u=>-.25+.25*u)
    hot.dot(x,y,z,pink,3.8,.5,1,-.21)
    hot.dot(x,y,z,rose,2.1,.52,1,-.17)
  }
  for(let i=0;i<1700;i++){
    const u=r(),p=bridgePath.getPoint(u)
    pulse.dot(p.x+.05*r.g(),p.y+.09*r.g(),p.z+.11*r.g(),i%2?pearl:rose,.021+r()*.045,.64,0,u)
  }
  const mist=cool.finish(scene,'strandGas',height,{wander:.035,order:3})
  const bridge=hot.finish(scene,'gasBridge',height,{wander:.031,order:3})
  const trace=pulse.finish(scene,'connection',height,{wander:.026,order:4})
  return (t,cold,gas,front,light,progress)=>{
    mist(cold,t,2*ease(14.08,14.65,t))
    contours(gas*(1-ease(21.2,22.3,t)),front)
    bridge(gas*(1-.26*ease(21.4,22.7,t)),t,front)
    trace(light,t,progress)
  }
}
