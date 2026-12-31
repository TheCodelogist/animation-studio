import {art,canvas,random,ink,paper,gold,sea,red,blue,mix,compass} from './ink.js'
import {continents,points} from './geography.js'

// Print a lighter shelf, the cast edge, a hairline and then the dry land.
function engraver(g,seed){
  const rng=random(seed)
  const {path,line,glow,oval,wash,place}=art(g)
  // Let each wash continue across the date line on the repeated world chart.
  function blot(x,y,rx,ry,color,wrap){
    glow(x,y,rx,ry,color)
    if(wrap && Math.abs(x)+rx>1800)glow(x-Math.sign(x)*3600,y,rx,ry,color)
  }
  function water(x,y,w,h,detail=1) {
    g.fillStyle=wash(x,y,x+(w===3600?0:w*.65),y+h,'#487F91',sea,'#59949F','#94C5BE')
    g.fillRect(x,y,w,h)
    for(let j=0;j<w*h/13000;j++){
      let r=(75+rng()*260)*detail
      blot(x+rng()*w,y+rng()*h,r*1.3,r,j%2?'#F7F0BC2A':'#203D6223',w===3600)
    }
    for(let i=0;i<w*h/980;i++){
      let X=x+rng()*w,Y=y+rng()*h
      const wave=' '+Y+'q6 -2 12 0t14 0t9 0',color=i%2?'#FFFCDB55':'#19465536'
      line('M'+X+wave,color,1)
      if(w===3600 && X+35>1800)line('M'+(X-3600)+wave,color,1)
    }
    for(let i=0;i<2;i++){
      const X=x+w*(i?.87:.13),Y=y+h*(i?.25:.75)
      for(const dx of w===3600?[-w,0,w]:[0])place(X+dx,Y,1,()=>{
        for(let j=0;j<16;j++){
          if(!dx || j%8)line('M0 0H5000','#213E4434',.95)
          g.rotate(Math.PI/8)
        }
      })
    }
  }
  function coast(coords,k=1,rough=1){
    const p=new Path2D()
    function edge(a,b){
      const dx=b[0]-a[0],dy=b[1]-a[1]
      if(Math.hypot(dx,dy)<7*k){p.lineTo(...b);return}
      let v=(rng()-.5)*.21*rough
      const c=[a[0]+dx*.5+dy*v,a[1]+dy*.5-dx*v]
      edge(a,c);edge(c,b)
    }
    p.moveTo(...coords[0])
    coords.forEach((a,i)=>edge(a,coords[(i+1)%coords.length]))
    p.closePath()
    for(let j of [138,108,82,59,43,29,17])line(p,j>55?'#CDE9CF31':'#FFF5CA51',j*k)
    line(p,'#FFFCDA7A',24*k)
    g.save();g.translate(3*k,5*k)
    path(p,'#39260D67','#20343745',8*k);g.restore()
    let ys=coords.map(a=>a[1]),top=Math.min(...ys),bot=Math.max(...ys)
    path(p,wash(0,top,30,bot,'#C59256',gold,'#F0D29A','#F7DEAD','#DFB678','#C18B4C'),ink,3.3*k)
    g.save();g.clip(p)
    line(p,'#AE7A3638',48*k);line(p,'#FFEFC2B0',13*k)
    g.restore()
    line(p,'#49321C',1.85*k)
    return p
  }
  function mountain(x,y,s){
    place(x,y,s,()=>{
      const h=24+rng()*24
      glow(15,1,42,11,'#623C1A89')
      path('M-35 5L-18 -9L-12 -11L0 -'+h+'L13 -17L18 -14L34 6',wash(0,-h,0,5,'#FFF3BD','#E4B970','#D9AC6000'),'#714526C7',1.6)
      path('M0 -'+h+'L13 -17L30 4L10 -5L7 -2L1 -13L-5 -10Z','#754A2CA3')
      for(let j=0;j<6;j++)line('M'+j*2+' '+(-h+6+j*4)+'l13 19','#4F30128C',1)
      line('M-24 2L-15 -8L-11 -7L-3 -21M-15 3L-9 -4','#713D22B0',1.3)
    })
  }
  function ridge(s,k=1){
    let a=points(s)
    for(let i=1;i<a.length;i++){
      let [x,y]=a[i-1],[X,Y]=a[i],n=Math.hypot(X-x,Y-y)/(27*k)
      for(let j=0;j<n;j++) mountain(mix(x,X,j/n)+rng()*18*k,mix(y,Y,j/n)+rng()*28*k,k*(.48+.7*rng()))
    }
  }
  function river(d){
    line(d,'#FDE5AB',10);line(d,'#364546',6);line(d,sea,4);line(d,'#CFD8C9',1.4)
  }
  function mottle(x,y,w,h){
    for(let i=0;i<w*h/4250;i++){
      const r=18+111*rng()
      blot(x+w*rng(),y+h*rng(),r,r*.78,i%2?'#64270816':'#FFFBDB2E',w===3600)
    }
    for(let i=0;i<w*h/245;i++){
      let a=x+rng()*w,b=y+rng()*h
      oval(a,b,rng()*2+.35,rng()+.2,i%3?'#4E31132D':'#FFFCDB65')
    }
  }
  return {water,coast,ridge,river,mottle,mountain}
}
export function port(g){
  let {water,coast,ridge,river,mottle}=engraver(g,118)
  water(-360,-300,2680,1650)
  coast(points('1160 -400 2250 -400 2450 424 2160 451 2120 488 1980 505 1930 551 1810 558 1710 585 1610 662 1550 632 1514 574 1442 544 1391 481 1330 472 1270 448 1212 461 1152 427 1184 396 1202 333 1182 289 1211 257 1152 254 1134 227 1191 170 1212 44'),1,.68)
  coast(points('1090 1430 1250 1060 1374 986 1441 881 1538 809 1551 740 1590 705 1673 750 1740 766 1812 719 1892 704 2000 754 2210 699 2500 720 2490 1520'),1,.7)
  ridge('1370 175 1530 112 1700 172 1970 80 2160 116',1.35)
  ridge('1548 547 1630 494 1854 438 1954 466',.84)
  ridge('1390 1070 1545 944 1780 852 1900 951',1.53)
  river('M1330 472C1397 473 1364 430 1391 417S1427 403 1437 379Q1454 364 1502 369T1603 340L1662 348L1731 308')
  river('M1207 333Q1270 361 1287 311T1344 243Q1360 188 1432 190')
  river('M1171 245Q1201 218 1221 220T1273 177L1295 182L1320 151')
  mottle(-320,-290,2590,1600)
}
export function channel(g){
  let {water,coast,ridge,mottle}=engraver(g,872)
  water(-900,-470,3500,2000)
  coast(points('330 -500 1730 -480 1700 -30 1590 91 1620 111 1560 180 1600 223 1510 276 1583 302 1472 304 1330 386 1218 384 1063 501 1022 472 1007 367 904 317 809 285 642 317 596 281 567 259 524 298 476 235 532 218 459 194 434 153 530 186 421 73 492 79 356 0'),.85,1.15)
  coast(points('1504 438 1343 517 1260 507 1095 645 983 628 902 552 890 463 808 409 645 434 551 390 449 367 538 469 672 526 699 591 822 677 917 690 921 758 1106 799 1227 888 1320 861 1532 920 1685 866 1543 782 1453 710 1462 615 1426 537'),.85,1.14)
  for(let s of ['376 209 460 267 451 304 409 293','356 69 413 137 416 175 345 143','411 395 527 485 482 483 381 440','524 497 609 506 671 587 589 572','626 600 694 616 740 680 660 649','736 705 870 737 886 792 802 769','916 810 1057 851 1039 878 942 873','1097 864 1187 921 1178 967 1113 921','1412 939 1535 980 1417 986'])coast(points(s),.48,1.6)
  ridge('557 -20 661 139 609 257',1.5)
  ridge('678 244 819 187 984 237 1180 235 1398 145',.89)
  ridge('721 525 829 582 936 663 1124 729 1363 813 1488 811',1.22)
  mottle(-900,-450,3400,1930)
}
export function tidore(g){
  let {water,coast,ridge,mottle,mountain}=engraver(g,142)
  water(-680,-450,3300,2100)
  coast(points('940 -540 1735 -524 1394 -58 1220 79 1138 207 1217 280 1361 248 1669 44 1655 129 1530 261 1422 300 1384 349 1326 364 1234 352 1271 443 1480 546 1517 630 1365 579 1333 541 1221 502 1122 437 1059 446 1127 683 1094 760 1079 909 1020 993 971 1007 997 879 980 718 952 614 959 473 908 359 942 229 992 106 956 13'),.85,1.15)
  for(const s of ['789 261 852 239 887 290 857 331 803 329 769 308','818 380 867 402 862 459 816 478 782 437','828 529 874 512 915 584 907 621 867 580','704 624 802 612 847 682 797 746 767 724 704 740 653 677','1202 788 1330 725 1513 799 1428 862 1306 820','474 972 536 901 659 934 681 1010 541 1069','1648 1109 1714 927 1920 896 2190 780 2490 903 2650 1720 1698 1444'])coast(points(s),.68,1.2)
  ridge('1115 40 1028 259 1068 398 1023 714',1.24)
  ridge('1209 316 1376 276 1537 183',.76)
  mountain(819,302,1.1);mountain(827,441,.99);mountain(761,694,1.64)
  mottle(-630,-415,3180,1970)
}
export const geo=([x,y])=>[10*x,-10*y]
export function earth(g){
  let {water,coast,ridge,mottle}=engraver(g,600)
  water(-1800,-1120,3600,2240)
  let {line,oval}=art(g)
  for(let x=-1800;x<=1800;x+=150)line('M'+x+' -1050V1050','#30515D46',1)
  for(let y=-900;y<=900;y+=150)line('M-1800 '+y+'H1800','#30515D46',y===0?2:1)
  for(let c of continents)coast(c.map(geo),.49,.84)
  for(let s of ['-754 6 -779 83 -699 191 -681 321 -704 478','-1199 -516 -1100 -366 -1036 -244','-60 -306 70 -355','285 240 349 124 353 -30','690 -335 899 -280 1010 -297','1289 246 1446 315','99 -468 189 -468'])ridge(s,.55)
  for(let [x,y] of [[145,-13],[146,-17],[-149,17],[-155,-19],[-170,14],[-17,-28],[-24,-15],[55,21],[121,9],[118,8],[128,-2],[127,-1]])oval(x*10,y*10,3,5,gold,ink,1)
  mottle(-1800,-1100,3600,2200)
}

// North polar projection keeps every leg, including the date-line crossing, in one disc.
export function polar([lon,lat]){
  const a=(lon+7)*Math.PI/180,r=(90-lat)*3.32
  return [Math.sin(a)*r,Math.cos(a)*r]
}
export function globe(g){
  let {water,coast,mottle}=engraver(g,1100)
  let {oval,line,path,place,wash,glow}=art(g)
  oval(6,10,519,519,'#4A251886')
  oval(0,0,520,520,wash(-460,-299,380,470,'#633915','#FFDC7E','#AE6425','#FFDB84'),ink,4)
  oval(0,0,512,512,'#FFEEBD',ink,2)
  for(let j=0;j<360;j++){
    line(j%5?'M0 506V511':'M0 497V512',ink,j%5?1:2)
    if(!(j%10))path('M0 496H8V511H0Z',j%30?ink:'#BD291A')
    g.rotate(Math.PI/180)
  }
  g.save();g.clip(oval(0,0,495,495,paper,ink,3))
  water(-510,-510,1020,1020,.47)
  for(let i=1;i<10;i++)oval(0,0,i*49.8,i*49.8,null,'#28494B73',i===6?2:1)
  for(let j=0;j<24;j++){line('M0 0V500','#28494B66',1);g.rotate(Math.PI/12)}
  for(let c of continents)coast(c.map(polar),.29,.68)
  mottle(-507,-507,1014,1014)
  glow(-169,-200,480,435,'#FFEDAD47')
  let shade=g.createRadialGradient(-40,-42,311,0,0,505)
  shade.addColorStop(0,'#203D6200');shade.addColorStop(.85,'#35231128');shade.addColorStop(1,'#39170786')
  oval(0,0,500,500,shade);g.restore()
}
export function table(g){
  let {line,path,wash,glow,oval,place}=art(g),rng=random(500)
  g.fillStyle=wash(0,-650,0,650,'#512411','#854B26','#361E14')
  g.fillRect(-1450,-900,2900,1800)
  for(let i=0;i<2500;i++){
    let y=rng()*1620-810
    line('M-1440 '+y+'q940 '+(rng()*32-16)+' 1480 0t1420 1',i%3?'#27100846':'#F5B56D2E',rng()*3)
  }
  let d='M-1050 -558'
  for(let i=-1050;i<=1050;i+=10)d+='L'+i+' '+(-563+8*rng())
  for(let i=1050;i>=-1050;i-=10)d+='L'+i+' '+(557+8*rng())
  g.save();g.shadowColor='#2B0D06';g.shadowBlur=19;g.shadowOffsetY=10
  path(d+'Z',wash(-190,-577,100,562,'#B77947','#F0CA87','#FDE8BD','#EDC37E','#A76935'),ink,3)
  g.restore()
  engraver(g,930).mottle(-1045,-550,2090,1100)
  for(let r of [0,8,22])line('M-'+(1027-r)+' -'+(535-r)+'H'+(1027-r)+'V'+(535-r)+'H-'+(1027-r)+'Z',ink,r===8?4:1.8)
  for(let side of [-1,1])place(side*771,-2,1,()=>{
    for(let i=0;i<32;i++){line('M0 0H490','#62311132',1.3);g.rotate(Math.PI/16)}
    glow(0,0,260,435,'#FFECC8D0')
    for(let y of [397,-397])place(0,y,1,()=>{
      line('M-158 0H158M-99 7H99','#6F341B',2)
      path('M-40 0Q-14 0 0 -14Q12 0 40 0Q12 0 0 14Q-12 0 -40 0Z',red,ink,1.6)
      oval(0,0,6,6,gold,ink,2)
    })
  })
}
