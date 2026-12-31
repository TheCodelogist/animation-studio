import {group,oval,metal,pipe,span,v} from './studio.js'

// Small sculpted listener on the far side of the demonstration table.
export function listener(scene,contact) {
  const seat=group(scene,'seatPivot',6.26,0,-1.95)
  const girl=group(seat,'listener',0,0,1.01)
  const torso=group(girl,'torso',0,-2.42,0)
  const upper=group(torso,'upperBody',0,2.42,0)
  const skin=metal('#BF7750',0,.57), blush=metal('#AC593F',0,.67)
  const hair=metal('#302329',.04,.52), curl=metal('#412C2A',.04,.5)
  const dark=metal('#221A20',0,.36), ivory=metal('#F2F2F2',0,.5)
  const knit=metal('#24787D',.02,.69), rib=metal('#175961',.02,.76)
  const trim=metal('#F4AC19',.3,.34)
  oval(upper,knit,.19,-1.99,-.27,1.14,1.47,.93)
  oval(upper,skin,0,-.54,0,.39,.64,.39)
  oval(upper,rib,.03,-.75,-.08,.62,.2,.65)
  const head=group(upper,'head',0,.43,0)
  oval(head,skin,0,0,0,1.09,1.19,1.035)
  oval(head,hair,0,.25,-.355,1.175,1.255,1.04)
  oval(head,trim,.4,1.32,-.76,.5,.25,.49)
  oval(head,hair,.47,1.59,-.85,.668,.632,.644)
  for(let i=0;i<7;i++) {
    const a=i*Math.PI*2/7
    oval(head,i%3?hair:curl,.47+.37*Math.sin(a),1.63+.36*Math.cos(a),-.84,.329,.312,.55)
  }
  oval(head,hair,-.39,.897,.55,.864,.41,.474).rotation.z=.37
  oval(head,hair,.722,.782,.422,.63,.345,.467).rotation.z=-.83
  oval(head,hair,.997,.337,.036,.195,.473,.36).rotation.z=.17
  const eyes=[]
  for (const s of [-1,1]) {
    oval(head,skin,1.043*s,-.125,.05,.24,.328,.215)
    oval(head,blush,1.142*s,-.115,.183,.092,.17,.06)
    oval(head,trim,1.15*s,-.36,.16,.074,.074,.074)
    const eye=group(head,'eye'+s,.414*s,.045,.936)
    eye.rotation.y=s*.37
    oval(eye,ivory,0,0,0,.217,.246,.103)
    oval(eye,dark,-.057,-.026,.082,.128,.166,.059)
    oval(eye,ivory,-.099,.046,.139,.033,.033,.018)
    eyes.push(eye)
    pipe(head,hair,.041,[[s*.233,.396,.946],[s*.41,.466,.878],[s*.616,.39,.803]])
    for(let i=0;i<3;i++) {
      const x=.478+i*.084, y=-.284+.042*(i%2)
      oval(head,blush,s*x,y,1.033*Math.sqrt(1-x*x/1.19-y*y/1.42),.021,.021,.023)
    }
  }
  oval(head,skin,0,-.177,1.01,.138,.114,.143)
  pipe(head,dark,.023,[[-.252,-.462,.921],[-.122,-.546,.912],[.04,-.562,.908],[.195,-.506,.923],[.263,-.433,.932]])
  // Elbow on the table, forearm leads to a hinged palm.
  oval(girl,knit,.8,-1.651,.617,.56,.866,.695).rotation.x=-.61
  const forearm=oval(girl,knit,.383,-1.995,1.615,.422,.412,.93)
  forearm.rotation.y=-.614
  oval(girl,rib,-.022,-2.051,2.134,.39,.344,.198).rotation.y=-.614
  const palm=group(girl,'tappingHand',-.132,-2.132,2.189)
  oval(palm,skin,-.283,-.053,.075,.515,.21,.371)
  for(let i=0;i<4;i++) {
    const a=oval(palm,skin,-.764+.051*Math.abs(i-1),-.171,.413-i*.175,
      .32-.04*Math.abs(i-1),.103,.102)
    a.rotation.z=.053
    a.rotation.y=.18
  }
  oval(palm,skin,-.337,-.115,.414,.316,.134,.146).rotation.y=.44
  const underPalm=v()
  return f=>{
    const away=span(f,66,111,574,611)
    seat.rotation.y=.76*away
    torso.rotation.z=-.179*away
    const beat=f<300? f : f-596
    const phase=beat*2*Math.PI/23
    const tap=Math.pow(.5+.5*Math.cos(phase),.62)
    palm.rotation.z=-.46*tap
    palm.localToWorld(underPalm.set(-.627,-.12,.177))
    contact.position.x=underPalm.x
    contact.position.z=underPalm.z
    contact.rotation.z=seat.rotation.y
    contact.material.opacity=.93-.58*tap
    head.rotation.set(-.032+.057*Math.sin(phase-.62),-.805+.046*Math.sin(f*.04)-.68*away,.058+.036*tap,'YXZ')
    head.position.y=.433+.066*tap
    const blink=span(f,35,38,39,42)+span(f,623,626,627,630)+span(f,702,705,706,709)
    for (const e of eyes) e.scale.y=1-.968*blink
  }
}
