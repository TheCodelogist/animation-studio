// North is up. The origin of the survey is the middle of the east opening.
// Use the reference street plan's units throughout, including the ink pass.
export const X = 649, Y = 370
export const red = '#D00D30', ink = '#050507', blue = '#0D304E'
export const olive = '#768445', sand = '#DFCB96', white = '#FFFFFF'
export const tau = Math.PI * 2
export function random(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
}
export function paper(w,h=w) {
  const c = document.createElement('canvas')
  c.width=w; c.height=h
  return c.getContext('2d')
}
export const walls = [[461,493],[455,505],[372,489],[369,499],[322,497],[281,485],
  [269,479],[271,465],[170,456],[169,468],[131,475],[121,465],[126,457],
  [65,407],[57,415],[16,395],[61,366],[71,375],[119,323],[112,316],
  [121,301],[146,278],[159,281],[181,216],[172,211],[173,190],[191,182],
  [198,188],[247,134],[238,127],[249,93],[293,87],[295,100],[324,90],[324,85],
  [409,62],[410,53],[494,18],[514,94],[615,121],[617,300]]
export function arc(cx,cy,a,b,start,end,n) {
  return Array.from({length:n+1},(_,i)=>{
    const t=(start+(end-start)*i/n)*Math.PI/180
    return [cx+a*Math.cos(t),cy+b*Math.sin(t)]
  })
}
export const gap = [walls[walls.length-1],...arc(579,370,76,78,-56,-23,14),
  [649,341],[649,399],...arc(579,370,76,78,23,92,24),
  [551,435],[553,495],walls[0]]
export const country = [...walls,...gap.slice(1)]
export const colonnades = [-1,1].map(side=>arc(579,370,68,70,side*149,side*25,56))
export function polygon(pts,closed=true) {
  const p=new Path2D()
  pts.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
  if(closed) p.closePath()
  return p
}

// Overprint a deterministic, multiscale fibrous grain into the albedo.
export function grain(g,amount,seed) {
  const rng=random(seed), {width:w,height:h}=g.canvas
  const dust=paper(384), pixels=dust.createImageData(384,384)
  for(let i=0;i<pixels.data.length;i+=4) {
    const v=rng()*255
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v
    pixels.data[i+3]=255
  }
  dust.putImageData(pixels,0,0)
  g.save(); g.resetTransform()
  g.globalCompositeOperation='overlay'
  for(const [scale,alpha] of [[18,.17],[5,.13],[1,.31]]) {
    g.globalAlpha=alpha*amount
    const pattern=g.createPattern(dust.canvas,'repeat')
    pattern.setTransform(new DOMMatrix().scale(scale))
    g.fillStyle=pattern; g.fillRect(0,0,w,h)
  }
  g.restore()
}

export function survey() {
  const g=paper(4096,2560), rng=random(1929)
  const pick=a=>a[Math.floor(rng()*a.length)]
  g.translate(2048,1280); g.scale(1.6,1.6); g.translate(-X,-Y)
  g.lineCap='round'; g.lineJoin='round'
  function fill(p,c) {
    g.fillStyle=c; g.fill(typeof p==='string'?new Path2D(p):p)
  }
  function stroke(p,c,w) {
    g.strokeStyle=c; g.lineWidth=w; g.stroke(typeof p==='string'?new Path2D(p):p)
  }
  function avenue(p,w,c='#f6e5bf') {
    stroke(p,'#645137aa',w+2); stroke(p,c,w)
    if(w>10) stroke(p,'#b3a17a',.75)
  }
  function disc(x,y,r,c) {
    const p=new Path2D(); p.arc(x,y,r,0,tau); fill(p,c)
  }
  g.fillStyle=sand; g.fillRect(-700,-500,2700,1750)
  // Cut blocks into different street grids either side of the Tiber.
  function district(path,angle,step) {
    const region=new Path2D(path)
    g.save(); g.clip(region); g.rotate(angle)
    for(let y=-1000;y<1700;y+=step) {
      let x=-1120+90*rng()
      while(x<2300) {
        const w=step*(.65+rng()*1.16),h=step-6-rng()*2
        if(g.isPointInPath(region,2048+1.6*((x+w/2)*Math.cos(angle)-(y+h/2)*Math.sin(angle)-X),
          1280+1.6*((x+w/2)*Math.sin(angle)+(y+h/2)*Math.cos(angle)-Y))) {
          g.fillStyle='#796747'; g.fillRect(x+1.5,y+3,w+1,h)
          g.fillStyle=pick(['#af9266','#c3a278','#c1ab7a','#b2875d','#b7a478','#9a9468'])
          g.fillRect(x,y,w,h)
          const d=5+3*rng()
          g.fillStyle='#f1d69b'; g.fillRect(x,y,w,1.6); g.fillRect(x,y,1.3,h)
          g.fillStyle=rng()<.22?olive:'#e2ce9f'; g.fillRect(x+d,y+d,w-2*d,h-2*d)
          g.fillStyle='#6c523799'; g.fillRect(x+d,y+d,w-2*d,2)
          for(let u=x+9;u<x+w-7;u+=10+rng()*13) {
            g.fillRect(u,y,1,d); g.fillRect(u,y+h-d,1,d)
          }
        }
        x+=w+5+rng()*6
      }
    }
    g.restore()
  }
  district('M-700 -500H2000V1250H-700Z',-.29,47)
  district('M565 135L1120 23 1160 410 570 455Z',.033,35)
  district('M1140 -460L1980 -460V1200H1250L1070 504Z',.43,36)
  function park(p,count,bounds) {
    const path=typeof p==='string'?new Path2D(p):p
    fill(path,olive)
    g.save(); g.clip(path)
    const [x,y,w,h]=bounds
    for(let i=0;i<count;i++) {
      const a=x+rng()*w,b=y+rng()*h,r=2+rng()*7
      disc(a+2,b+2,r,'#24362988')
      disc(a,b,r,pick(['#879851','#677c42','#425d3b','#536c3e','#95a061']))
      disc(a-1,b-2,r*.57,'#d7d89136')
    }
    g.restore()
  }
  park('M-640 136L-235 83 34 372 -123 493 -489 392Z',1450,[-640,82,700,420])
  park('M-10 10L109 -24 213 107 77 283 -103 203Z',770,[-110,-25,330,314])
  park('M-185 781Q-50 540 80 573T304 692L486 1130H-454Z',2600,[-450,530,940,610])
  park('M290 538L523 533 678 594 789 955 571 880Z',1100,[290,530,510,450])
  park('M1415 -450H1960V60L1707 126 1542 -137Z',1750,[1415,-450,580,620])
  for(const p of [
    'M-655 184L-112 114 95 237 222 110 160 -500',
    'M-600 694L43 418 113 495 264 483 322 697 638 1065',
    'M-154 260L112 355 285 85 145 -210','M-5 -100L127 41 239 80 499 5 1156 -182',
    'M471 -407L501 4 525 80 630 110 1200 94','M630 110L634 298 699 364 904 362',
    'M630 111L792 -153M650 220L1121 227M631 277L990 285',
    'M704 105L705 363M771 102L772 364M874 103L874 360',
    'M634 304L706 365 655 452 592 472 624 727 788 1100',
    'M270 482L338 514 478 516 599 513 978 448','M485 518L520 605 981 484',
    'M-19 653L126 553Q254 527 317 597L626 1142',
    'M1149 -446L1160 56 980 291 1153 428 1494 970',
    'M1101 402L1588 300 2050 321M1020 599L1277 444 1625 153 1821 -160',
    'M1089 990L1315 724 1497 576 1855 508M1400 -400L1554 167 1561 1090',
    'M-113 378L7 393 58 351 100 308 155 210 235 126 240 79 493 7'
  ]) avenue(p,10)
  avenue('M640 370L977 375',30)
  for(let i=0;i<11;i++) for(const s of [-1,1]) disc(695+24*i,371+13*s+i*.25,2.4,blue)
  const river='M1185 -470C939 -120 1416 69 1132 279S920 454 980 660 785 835 979 1250'
  stroke(river,'#493b2b',91); stroke(river,'#eed9b0',87)
  stroke(river,'#5f693f',71); stroke(river,white,63); stroke(river,blue,60)
  stroke(river,'#20506c',48); stroke(river,'#19435e',41)
  g.setLineDash([13,8,3,33]); stroke(river,'#83abb8',1.5); g.setLineDash([])
  for(const p of ['M1102 -47L1241 -87','M1144 170L1264 194','M1020 313L1081 405',
    'M947 375L1029 452','M872 573L1007 548','M893 775L1005 816']) {
    stroke(p,ink,17); avenue(p,13)
  }
  // Castel Sant'Angelo and the bastions above the river.
  const fort=Array.from({length:10},(_,i)=>{
    const a=i*tau/10-.8,r=i%2?53:86
    return [982+r*Math.cos(a),278+r*Math.sin(a)]
  })
  fill(polygon(fort),olive); stroke(polygon(fort),'#52482d',5)
  stroke(polygon(fort),sand,2)
  for(const [r,c] of [[42,'#665339'],[37,sand],[29,'#8b6746'],[20,'#fbe4b6']]) disc(982,278,r,c)

  const edge=polygon(country)
  g.save(); g.shadowColor='#201409bb'; g.shadowOffsetX=7; g.shadowOffsetY=10; g.shadowBlur=11
  fill(edge,'#d5c59a'); g.restore()
  g.save(); g.clip(edge)
  park('M-8 413L251 52 481 -10 450 152 362 273 318 456 179 485Z',1750,[10,24,460,470])
  for(const p of ['M52 396Q202 317 260 201T407 148','M120 450Q160 355 272 319T381 188',
    'M231 186L380 328 294 445','M53 382Q228 447 372 417','M314 104L422 305 529 254',
    'M133 341Q259 379 320 202L406 123','M188 264Q257 297 321 217']) avenue(p,4)
  for(let i=0;i<4;i++) {
    const p=new Path2D(); p.ellipse(294,204,46-i*9,26-i*5,-.8,0,tau); stroke(p,sand,2)
  }
  g.restore()
  stroke(polygon(walls,false),'#443728',10)
  // Radial travertine seams, wind rose and the two fountains.
  fill('M469 316 L538 310L538 430 469 425Z','#d5c298')
  const oval=new Path2D(); oval.ellipse(579,370,73,76,0,0,tau)
  fill(oval,'#c2b08a')
  g.save(); g.clip(oval)
  for(let i=0;i<32;i++){
    const a=tau*i/32
    stroke(polygon([[579,370],[579+92*Math.cos(a),370+92*Math.sin(a)]],false),'#fff0cb',i%4?.75:2)
  }
  for(let r=7;r<72;r+=9) {
    const p=new Path2D(); p.ellipse(579,370,r*.94,r,0,0,tau)
    stroke(p,'#8c7857',.7)
  }
  g.restore()
  for(const side of colonnades) {
    stroke(polygon(side,false),'#4c391ecc',20)
    stroke(polygon(side,false),'#e4cf99',17)
  }
  grain(g,.79,1694)
  return g.canvas
}
