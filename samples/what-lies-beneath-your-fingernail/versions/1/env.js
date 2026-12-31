import * as T from 'three';

export const {sin,cos,PI,exp,sqrt,abs,pow}=Math;
export const V=(...p)=>new T.Vector3(...p);
export const mix=(a,b,u)=>a+(b-a)*u;
export const unit=x=>Math.min(1,Math.max(0,x));
export function ease(a,b,t){
  const u=unit((t-a)/(b-a));
  return u*u*(3-2*u);
}
export const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
export const bell=(x,w)=>exp(-(x*x)/(w*w));
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function add(parent,obj,x=0,y=0,z=0){
  obj.position.set(x,y,z);
  parent.add(obj);
  return obj;
}
export function group(parent,name,...p){
  const g=add(parent,new T.Group(),...p);
  g.name=name;
  return g;
}
export const mat=(color,roughness=.52,options={})=>new T.MeshStandardMaterial({color,roughness,...options});
export const ink=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false});
export function mesh(parent,geo,material,...p){
  const m=add(parent,new T.Mesh(geo,material),...p);
  m.receiveShadow=true;
  return m;
}
export function tube(parent,material,r,points,n=36,sides=8){
  const line=new T.CatmullRomCurve3(points.map(p=>V(...p)));
  return mesh(parent,new T.TubeGeometry(line,n,r,sides,false),material);
}

// Grid winding gives an upward normal for (length, width) = (X, Z).
export function grid(parent,material,n,m,fn,reverse=false){
  const geo=new T.BufferGeometry(),ix=[];
  const count=(n+1)*(m+1);
  const pos=new T.BufferAttribute(new Float32Array(count*3),3);
  const uv=new T.BufferAttribute(new Float32Array(count*2),2);
  const rgb=new T.BufferAttribute(new Float32Array(count*3),3);
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const a=j*(n+1)+i, b=a+n+1;
    uv.setXY(a,i/n,j/m);
    if(i<n&&j<m)ix.push(a,b,a+1,a+1,b,b+1);
  }
  geo.setIndex(reverse?ix.reverse():ix);
  geo.setAttribute('position',pos);
  geo.setAttribute('uv',uv);
  if(material.vertexColors)geo.setAttribute('color',rgb);
  const o=mesh(parent,geo,material);
  o.shape=func=>{
    let k=0;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++,k++){
      const [x,y,z,c]=func(i/n,j/m,i,j);
      pos.setXYZ(k,x,y,z);
      if(c)rgb.setXYZ(k,c.r,c.g,c.b);
    }
    pos.needsUpdate=rgb.needsUpdate=true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };
  if(fn)o.shape(fn);
  return o;
}

// Fine dermal relief and long parallel striations in the keratin.
export function texture(nail=false){
  const n=512, data=new Uint8Array(n*n*4), rng=random(nail?752:309);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const grain=rng()-.5, u=2*PI*i/n,v=2*PI*j/n;
    const striae=sin(65*v+.77*sin(2*u+3*v))+sin(119*v+.46*sin(u))+sin(33*v+2*sin(6*v));
    const pores=sin(62*u+2*sin(13*v))*cos(53*v+3*cos(11*u));
    const k=nail?228+grain*6+striae*6:218+grain*43+pores*12+6*sin(7*v+3*cos(5*u))*cos(9*u);
    data.set([k,k,k,255],(j*n+i)*4);
  }
  const tex=new T.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(nail?1:4,nail?1:1.6);
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=tex.needsUpdate=true;
  return tex;
}

export function theatre(scene){
  // A distant, camera-relative pool of light, behind the entire preparation.
  const field=new T.ShaderMaterial({
    side:T.BackSide, uniforms:{spot:{value:new T.Vector2(.64,.58)}},
    vertexShader:`varying vec4 clip;
      void main(){clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}`,
    fragmentShader:`varying vec4 clip;uniform vec2 spot;
      void main(){
        vec2 p=clip.xy/clip.w*.5+.5;
        vec2 d=(p-spot)*vec2(1.25,1.);
        float l=exp(-4.7*dot(d,d));
        vec3 c=mix(vec3(.0021,.0232,.0343),vec3(.006,.133,.147),l*.76);
        c*=.35+.65*smoothstep(.01,.36,p.y);
        c*=1.-.59*exp(-6.*dot(p-vec2(.1,.97),p-vec2(.1,.97)));
        float g=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
        gl_FragColor=vec4(c*(1.+.035*g),1.);
      }`
  });
  mesh(scene,new T.SphereGeometry(45,32,24),field);
  const rim=add(scene,new T.DirectionalLight(0xc4f8ff,1.55),2,3,-6);
  const lamp=add(scene,new T.PointLight(0xffddd0,1,4,1.7),1,2,1);
  lamp.name='examLight';
  return (x,y,power,lift)=>{
    lamp.position.set(x,y+1.25,1.25);
    lamp.intensity=power;
    rim.intensity=1.5+.55*lift;
    field.uniforms.spot.value.set(.54+.067*x,.56+.12*lift);
  };
}
