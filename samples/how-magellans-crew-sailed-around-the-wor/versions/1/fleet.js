import {art,random,ink,paper,red,gold,blue,span,ease} from './ink.js'

export function sailor(g,i){
  const {path,line,oval,wash}=art(g)
  const shirt=[blue,'#9F3523','#EBD9AB','#48818B','#B56B29'][i%5]
  const skin=['#DE995D','#E1AF7F','#B4794E','#C08657'][i%4]
  const hat=[red,blue,'#8E482A'][i%3]
  line('M-10 -35L-11 -6M9 -35L10 -6',ink,11)
  line('M-11 -32L-12 -9M8 -32L9 -9','#F7DBA4',6)
  path('M-6 -10V-1H-22Q-24 -6 -15 -7L-15 -10ZM5 -10V-1H20Q22 -5 15 -7V-10Z','#4A2920',ink,2)
  path('M-15 -61Q-27 -42 -17 -31L-4 -30L0 -45L3 -31L16 -30Q25 -47 14 -60Z','#453534',ink,2)
  for(let j of [-14,-8,7,13])line('M'+j+' -55q-3 14 0 20',gold,1.3)
  path('M-15 -95Q-25 -93 -25 -67L-17 -66L-15 -80L-16 -55H16L15 -81L19 -67L26 -70Q22 -94 15 -95L7 -98H-8Z',shirt,ink,2.7)
  path('M-17 -95L0 -80L17 -95L7 -100H-7Z',paper,ink,2)
  line('M0 -80V-62M-16 -59H16',ink,3)
  line('M-13 -84L-12 -65M-7 -79V-63M10 -80L9 -64','#FEDFAD92',1.5)
  if(i%2){
    path('M-25 -68Q-26 -53 10 -66L9 -72L-16 -70ZM26 -70Q23 -57 -10 -77L-7 -82L18 -73Z',skin,ink,2)
  }else{
    path('M-25 -67Q-23 -47 -16 -49L-17 -66ZM19 -67L16 -50Q25 -47 26 -69Z',skin,ink,2)
  }
  oval(0,-108,13,16,skin,ink,2.6)
  path('M-13 -111L-6 -102L3 -104L10 -103L13 -113Q16 -94 3 -90Q-10 -91 -13 -111',i%2?'#673921':ink,ink,1)
  line('M-6 -111h3m6 0h4M1 -110l-2 5h3M-2 -101h6',ink,2)
  path('M-16 -115Q-16 -130 -4 -130L13 -127L17 -115Q3 -119 -16 -115Z',hat,ink,2.3)
  line('M-15 -117Q-3 -121 15 -117',gold,1.8)
}

function wake(g,t,width){
  const {glow,line,place}=art(g)
  glow(8,26,width,34,'#123849D5')
  for(let i=0;i<10;i++){
    const u=(t*.75+i*.127)%1
    place(-width*.73+u*width*.49,18+(i%6)*6,1,()=>{
      line('M0 0q39 6 84 0t80 0t92 0t83 0',i%3?paper:'#17373B',i%3?3:1.8)
    },Math.sin(u*Math.PI)*.85)
  }
}

export function carrack(g,t,{victoria=true,leak=0,wind=0,crew=true}={}){
  const {place,line,path,oval,glow,wash}=art(g)
  wake(g,t,319)
  const trim=victoria?'#FFD365':'#C69256',accent=victoria?'#AB2718':blue
  const rng=random(355)
  place(0,1+3*Math.sin(t*4),1,()=>{
    const wood=wash(-14,-80,1,35,'#5E2A13','#CF803A','#91411C','#412115')
    line('M-245 -50L-317 -147M-150 -50L-155 -341M-9 -60L-9 -454M153 -65L173 -327',ink,10)
    line('M-245 -50L-317 -147M-150 -50L-155 -341M-9 -60L-9 -454M153 -65L173 -327','#D49044',4)
    line('M-317 -147L-155 -338L-9 -439L173 -320L268 -123M-297 -117L-9 -420L259 -64M-268 -70L-10 -410L200 -77M-228 -41L-148 -300L-81 -59M67 -51L173 -308L243 -109',ink,2.4)
    for(let [x,y,s] of [[-9,-450,1],[-155,-339,.62],[173,-324,.68]])place(x,y,s,()=>{
      let w=7*Math.sin(5*t+x)
      path('M0 0C45 -15 72 '+w+' 130 -9L102 8L140 '+(20+w)+'Q96 '+(31+w)+' 52 21Q20 14 0 24Z',wash(0,0,120,0,accent,red,'#912716',red),ink,2)
      line('M4 4Q25 -4 52 4',gold,2)
    })
    function sail(x,y,s,h,badge){
      place(x,y,s,()=>{
        g.scale(1,h)
        const v=7*Math.sin(t*3.6+x)-wind*13
        line('M-118 0L117 -8',ink,8);line('M-118 0L117 -8','#D79947',3)
        let p=path('M-109 1L102 -7Q'+(68+v)+' 76 110 169Q9 143 -111 180Q'+(-166+v)+' 113 -109 1Z',
          wash(-6,-7,1,179,'#99663B','#FDE6B8','#FFFCED','#FFF4CF','#DCB475','#885125'),ink,3.4)
        g.save();g.clip(p)
        for(let i=-6;i<8;i++){
          let a=i*18
          line('M'+a+' -6q'+(-50+v)+' 120 -6 190','#89573288',1.55)
          line('M'+(a+3)+' -6q'+(-50+v)+' 120 -6 190','#FFFEE5C4',2)
        }
        for(let j=0;j<90;j++){
          let x=rng()*260-137
          line('M'+x+' '+(rng()*16+144)+'l-7 -12','#74411346',1)
        }
        if(badge)place(-24+v*.34,80,1,()=>{
          path('M-23 -51H23L12 -13L53 -24V19L11 10L23 57H-23L-11 10L-52 20V-21L-11 -12Z',wash(-52,0,43,0,'#922712',red,'#B32A14'),'#6D1B0F',2)
          line('M0 -37V41M-39 0H39','#FFF1CF',6)
        })
        g.restore();line(p,ink,3.5)
        line('M-110 180L-133 209M110 169L135 197',ink,2.5)
      })
    }
    path('M104 -289Q204 -238 283 -171L153 -143Z',wash(230,-242,148,-166,'#BA792D',paper,'#E9C485'),ink,3)
    line('M91 -303L282 -171',ink,6)
    for(let i=0;i<7;i++)line('M'+(121+i*13)+' '+(-275+i*9)+'l'+(24+i*5)+' '+(80-i*7),'#77432697',1.6)
    sail(-186,-272,.71,1.22,false)
    sail(-9,-390,.68,.78,false)
    path('M-41 -307H21L13 -284H-35Z',wood,ink,3)
    line('M-39 -301H20',trim,4)
    sail(3,-271,1.07,.99,true)
    for(let m of [-1,1]){
      for(let j=0;j<5;j++)line('M-8 -285L'+(m*(78+10*j))+' -49',ink,1.5)
      for(let j=0;j<12;j++)line('M'+(-8+m*(34+3.9*j))+' '+(-188+j*11)+'l'+(m*(16+j*1.8))+' -1',ink,1.4)
    }
    oval(-9,-52,219,28,'#472216',ink,3)
    path('M136 -134L260 -144L266 -79L147 -64Z',wood,ink,4)
    for(let i=0;i<5;i++)path('M'+(151+i*22)+' '+(-121-i*2)+'h14v22h-14Z',blue,trim,2)
    line('M137 -135L263 -145M140 -88L262 -102',trim,4)
    if(crew)for(let i=0;i<7;i++)place(-160+46*i,-47+8*Math.cos(i-3),.354,()=>sailor(g,i))
    const hull='M-283 -114L-184 -93L-174 -62Q-28 -38 138 -67L146 -89L269 -103L246 -33Q219 23 149 30L-157 28Q-242 17 -283 -114Z'
    if(victoria)line(hull,'#FFE29A',11)
    const cut=path(hull,wood,ink,5)
    g.save();g.clip(cut)
    for(let j=-9;j<5;j++) {
      let y=j*12
      line('M-275 '+(y-46)+'Q-64 '+(y+32)+' 270 '+(y-26),'#3C1C11',2.8)
      line('M-275 '+(y-42)+'Q-64 '+(y+36)+' 270 '+(y-22),'#F5AE5E',1.4)
    }
    for(let i=-209;i<=220;i+=37){
      line('M'+i+' -82l'+(-i*.102)+' 104','#361910',6)
      line('M'+(i+2)+' -82l'+(-i*.102)+' 104','#D07B30',2)
    }
    line('M-266 -68Q-96 -2 263 -58',ink,20)
    line('M-266 -68Q-96 -2 263 -58',accent,12)
    for(let i=-6;i<=6;i++)oval(i*33,-30-i*i*.47,6.5,6.5,ink,trim,2.5)
    line('M-266 -48Q-65 23 263 -41',trim,4)
    g.restore()
    line('M-277 -109L-187 -91L-176 -60Q-15 -36 140 -65L149 -86L265 -100',trim,4)
    if(leak>0)place(0,0,1,()=>{
      const bilge=path('M-195 -58Q-6 -31 168 -59L145 17H-143Z','#432519',gold,4)
      g.save();g.clip(bilge)
      for(let x=-170;x<170;x+=38)line('M'+x+' -65l'+(-x*.1)+' 91','#854B2E',8)
      let h=20-leak*52
      path('M-184 '+h+'q14 -9 29 0t29 0t29 0t29 0t29 0t29 0t29 0t29 0t29 0t29 0t29 0t29 0t29 0v75h-400Z',wash(0,h,0,23,'#AAEAF2','#3091A6','#21456A'),paper,3)
      g.restore()
      glow(65,11,100,53,'#FFE4AB99')
      line('M82 37L63 16L76 8L51 -13',ink,10)
      let H=72+10*Math.sin(t*17)
      path('M69 29Q20 -'+H+' -59 -32Q20 -'+(H+38)+' 83 25Z','#51BDD3',blue,2.4)
      line('M75 25Q23 -'+(H+22)+' -56 -35',paper,6)
      for(let j=0;j<20;j++){
        let u=(t*1.8+j*.169)%1
        oval(69-u*(104+68*rng()),15-4*u*(1-u)*(75+rng()*55),2+rng()*4,3+rng()*5,'#92EBF4',paper,1.8)
      }
    },ease(0,.27,leak))
  },1,.016*Math.sin(t*2.55)+leak*.119)
}

export function scout(g,t){
  const {path,line,oval,wash,place}=art(g)
  wake(g,t,231)
  place(0,0,1,()=>{
    for(let i=0;i<4;i++)place(-128+i*78,-14,.79,()=>sailor(g,i+1),1,.1*Math.cos(t*9))
    path('M-222 -61Q-135 -17 180 -39L215 -62Q190 17 135 19L-123 21Q-191 12 -222 -61Z',wash(0,-55,0,26,'#FFBB65','#AC562C','#46200F'),ink,5)
    line('M-204 -39Q-35 -2 194 -31M-182 -14Q-54 13 172 -6',ink,3)
    line('M-213 -54Q-93 -10 185 -35',gold,5)
    for(let i=0;i<4;i++)place(-128+i*78,-35,1,()=>{
      line('M0 -29V98',ink,8);line('M0 -29V98',gold,3)
      path('M0 61L8 83V109H-8V83Z','#B6602C',ink,3)
      oval(0,0,7,7,gold,ink,2)
    },1,-.54+.42*Math.sin(t*9))
  },1,.03*Math.sin(t*5))
}
