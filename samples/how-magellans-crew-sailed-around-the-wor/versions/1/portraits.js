import {art,canvas,random,ink,blue,paper,gold,red} from './ink.js'

// Copperplate busts, cut on a field of parallel lines. The profile faces left.
export function likeness(elcano){
  const g=canvas(700,820),rng=random(elcano?515:1519)
  const {place,path,line,wash,oval,glow,label}=art(g)
  g.translate(350,371)
  const cloth=elcano?'#8B2D1B':blue,hair=elcano?'#6D3921':'#30221D'
  const skin=wash(-175,-47,75,77,'#B26D44','#F4C690','#D79A61','#834528')
  for(let j=0;j<3;j++)glow(0,-4,345,366,'#FFF3CCED')
  glow(0,325,350,110,'#FFF2C9F2')
  glow(0,325,350,110,'#FFF2C9F2')
  g.save()
  g.clip(oval(0,-4,264,302))
  for(let i=-300;i<300;i+=6){
    line('M-280 '+i+'l600 -50','#8353255B',1.35)
  }
  g.restore()
  function hatch(shape,x,y,w,h,step,color,tilt){
    g.save();g.clip(shape)
    for(let i=-.55*w;i<w*1.6;i+=step)line('M'+(x+i)+' '+y+'q'+(tilt*.28)+' '+(h*.62)+' '+tilt+' '+h,color,1+rng())
    g.restore()
  }
  place(0,0,elcano?-1:1,()=>{
    g.scale(1,elcano?-1:1)
    const coat=path('M-59 116Q-144 151 -213 191L-239 255Q-65 343 208 245L241 218Q221 139 98 100L70 35Z',
      wash(-170,110,214,249,ink,cloth,'#2C211E',cloth,ink),ink,5)
    hatch(coat,-251,97,500,210,6,'#0E100F9A',-103)
    path('M-88 136L-19 276L72 145L105 67L-15 96Z',wash(-47,104,19,208,'#9D6742',paper,'#CC9860'),ink,4)
    for(let i=0;i<10;i++)line('M'+(-78+i*13)+' 134l'+(50-i*11)+' 94','#563822BD',1.7)
    let collar=path('M90 47Q119 33 139 90L-5 269L-17 215Z',elcano?'#F5E3BF':'#745039',ink,4)
    hatch(collar,-55,38,205,231,6,'#342119A9',110)
    line('M147 108L25 276M158 116L42 274',gold,4)
    for(let j=0;j<15;j++)oval(158-j*8.5,126+j*10,4.5,5.9,gold,ink,2)
    const neck=path('M-91 -147L99 -124L79 24L93 89L-35 173L-62 84L-112 74Z',skin,ink,4)
    hatch(neck,-79,7,162,167,5,'#39241096',79)
    const face=path(elcano?
      'M-112 -162Q-147 -100 -127 -72L-123 -57L-165 -8Q-170 1 -134 4L-142 23L-132 31L-138 43L-127 57Q-132 99 -87 95L-43 92L12 38L99 11L128 -147Z':
      'M-103 -161Q-137 -103 -127 -86L-131 -70L-120 -56L-156 -4Q-168 12 -126 11L-134 28L-123 35L-130 48L-118 55Q-122 103 -74 93L-38 84L18 29L103 4L113 -147Z',skin,ink,4)
    g.save();g.clip(face)
    glow(-81,-23,76,62,'#FFE3A8F2');glow(-72,32,61,62,'#8B392C92')
    glow(-102,-62,100,29,'#4C2215CD');glow(-104,-105,51,26,'#FFDB9FDC')
    for(let j=0;j<24;j++){
      let x=-83+j*4
      line('M'+x+' '+(38-j*2.9)+'l-19 '+(21+rng()*18),'#662A199E',1.25)
      line('M'+x+' -127l-13 '+(24+rng()*26),'#47201064',1.13)
    }
    for(let j=0;j<185;j++)oval(-99+rng()*97,-42+84*rng(),.75,.81,'#63230D80')
    g.restore()
    path('M-127 -70Q-106 -96 -56 -65Q-71 -67 -99 -66L-120 -60Z',hair,ink,2.3)
    path('M-116 -46Q-105 -66 -76 -50Q-94 -39 -116 -46Z',paper,ink,3)
    oval(-105,-50,6.7,8.2,ink);oval(-107,-53,2,2,paper)
    line('M-118 -40Q-104 -32 -74 -46M-117 -54Q-103 -72 -76 -56M-74 -50L-54 -55M-72 -46L-59 -43M-124 -93Q-104 -104 -69 -90M-124 -99Q-99 -111 -80 -101','#5C321E',1.85)
    line('M-141 3L-126 6Q-101 -10 -105 5L-115 10M-132 32Q-114 28 -92 35L-117 37M-122 47L-106 48',ink,2.6)
    line('M-147 -6L-120 -43M-92 -30L-65 -40','#FFDFA7',3)
    let locks=path('M-59 -146Q-27 -91 -4 -69L-10 -17L19 8Q18 53 60 28Q69 65 98 33Q134 62 125 11Q162 25 140 -35Q168 -57 136 -105L102 -171Z',hair,ink,4)
    hatch(locks,-44,-160,211,210,4,'#100E0AC5',58)
    for(let i=0;i<33;i++){
      let x=12+112*rng(),y=-119+rng()*105
      line('M'+x+' '+y+'q-11 47 13 44q11 0 3 -12',i%2?'#D8A26D9E':ink,1.75)
    }
    path('M-19 -43Q9 -94 31 -58Q45 -38 9 -8Q-17 7 -14 -23',skin,ink,3)
    line('M-10 -44Q13 -78 22 -55Q27 -39 5 -24L-6 -24L2 -42L12 -47',ink,2.5)
    let beard=path(elcano?
      'M-125 57Q-103 45 -89 52Q-53 38 -14 -35L-6 -5Q-16 100 -98 123L-124 109Z':
      'M-122 54Q-112 42 -90 54Q-51 56 -20 -37L-6 -17Q-5 83 -62 145L-117 193L-116 170L-143 185L-134 142Q-149 157 -139 118Z',hair,ink,4)
    g.save();g.clip(beard)
    for(let j=0;j<490;j++){
      let x=-157+rng()*166,y=-27+rng()*198
      let bend=-rng()*24
      line('M'+x+' '+y+'q6 17 '+bend+' '+(27+rng()*26),[ink,'#C58957B9','#140C0C','#F4D7A863'][j%4],1+rng())
    }
    g.restore()
    path('M-132 21Q-113 9 -93 15Q-77 30 -54 29Q-69 51 -99 33Q-112 24 -135 29Z',hair,ink,2.4)
    line('M-117 20Q-101 16 -85 29L-73 32','#D6A679',2)
    const hat=path(elcano?'M-154 -148Q-217 -198 -116 -212Q-44 -266 74 -237Q149 -249 185 -192Q219 -148 140 -116L-60 -131Z':
      'M-147 -140Q-187 -162 -133 -193L-109 -253Q-58 -300 50 -257L119 -220L151 -161L184 -129Q164 -91 100 -97Z',
      wash(-48,-255,6,-88,ink,cloth,'#140F0D'),ink,5)
    hatch(hat,-200,-287,419,205,5,'#120C09AC',-91)
    path('M-158 -147Q-103 -178 152 -139L149 -96Q-79 -150 -125 -122Z','#241B17',ink,4)
    line('M-148 -145Q-72 -171 151 -132M-124 -128Q-45 -152 140 -103','#BC8948',3)
    for(let j=0;j<21;j++)oval(-119+j*12.5,-140+Math.pow(j-5,2)*.116,2.7,3.1,gold)
    oval(84,-127,19,23,gold,ink,3);oval(84,-127,12,15,red,ink,2);oval(80,-132,4,5,paper)
  })
  label(elcano?'ELCANO':'MAGELLAN',0,346,60,'land',535)
  return g.canvas
}
