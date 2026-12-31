import {cameraPath} from 'kit/camera.js'
import {captionsFromWords} from 'kit/captions.js'
import {WORDS} from './words.js'
import {studio} from './studio.js'
import {animate} from './voyage.js'

const captions=captionsFromWords(WORDS,{tail:1})
const frames=captions.frames
function view(x,y,width,set){
  const fov=44
  const z=width*.005*9/16/Math.tan(fov*Math.PI/360)
  const key={pos:[x*.01,-y*.01,z],look:[x*.01,-y*.01,0],fov}
  if(set) key.set=set
  return key
}
const camera=cameraPath(view(1090,555,1460,'port'))
  .key(34,view(969,563,1500))
  .key(47,view(927,554,1460))
  .key(64,view(875,499,1980))
  .key(86,view(946,493,2260))
  .key(104,view(928,504,2290))
  .dissolve(10,view(-404,19,2140,'atlantic'))
  .key(126,view(-501,240,2070))
  .key(135,view(-570,427,1970))
  .key(140,view(-606,466,1910))
  .dissolve(10,view(1090,458,2210,'strait'))
  .key(167,view(1275,437,1680))
  .key(189,view(1238,423,1540))
  .key(203,view(1202,449,1520))
  .key(212,view(1098,569,1730))
  .key(216,view(1032,549,1690))
  .key(227,view(772,459,1640))
  .key(244,view(624,412,1590))
  .key(255,view(651,412,1660))
  .key(269,view(935,425,1920))
  .dissolve(9,view(-1110,200,2030,'pacific'))
  .key(281,view(-1210,193,2150))
  .key(305,view(-1804,83,2050))
  .key(323,view(-2036,-15,1760))
  .key(358,view(-2044,-41,1530))
  .dissolve(10,view(1005,449,2260,'spice'))
  .key(384,view(994,484,2180))
  .key(420,view(1003,540,2000))
  .key(429,view(1020,544,2020))
  .key(449,view(1236,572,1860))
  .key(464,view(1252,587,1830))
  .key(489,view(840,467,1940))
  .key(514,view(706,477,1990))
  .dissolve(10,view(776,201,2010,'cape'))
  .key(527,view(681,241,1950))
  .key(541,view(394,385,1810))
  .key(548,view(261,350,1720))
  .key(561,view(116,137,1630))
  .dissolve(10,view(918,724,1990,'arrival'))
  .key(581,view(940,700,1930))
  .key(624,view(977,537,1770))
  .key(649,view(988,541,1740))
  .dissolve(13,view(0,154,1320,'loop'))
  .key(664,view(0,119,1480))
  .key(685,view(0,0,2020))
  .key(699,view(0,0,2290))
  .key(712,view(0,0,2340))
  .key(frames-1,view(0,0,2360))

function action(id,subject,from,to,contact,name,seconds,offset=.04){
  const cue={id,subject,from,to}
  if(contact!==undefined)cue.contact=contact
  if(name)cue.sound={at:contact===from?'start':'contact',name,seconds,syncOffset:offset}
  return cue
}
const events=[
  action('cast-off','Victoria',0,51,0,'wood ship creak and waves',1.65,0),
  action('captain-appears','Magellan',47,94),
  action('fleet-spreads','SanAntonio',55,98,81,'canvas sails snap in wind',1.23),
  action('southbound','Victoria',104,145,106,'quill scratching paper',1.08),
  action('reach-channel','Victoria',145,190,167,'low surf on rocks',1.7),
  action('boat-launch','scout',192,245,200,'oars dip and splash',1.45),
  action('find-ocean','scout',232,247,245,'open ocean swell',1.27),
  action('row-back','scout',247,268),
  action('sail-through','Victoria',255,280),
  action('cross-pacific','Victoria',269,325,288,'brisk wind in rigging',1.53),
  action('magellan-fades','Magellan',337,365,354,'deep single bell toll',2.1),
  action('reach-tidore','Trinidad',360,425,408,'water lapping at hull',1.25),
  action('hull-breach','Trinidad',433,467,442,'wood crack and water gush',1.25),
  action('new-captain','Elcano',469,516),
  action('fill-sails','Victoria',491,526,498,'sails billow',1.15),
  action('round-cape','Victoria',517,566,553,'crashing sea spray',1.13),
  action('crew-assembles','sailor18',570,585,580,'soft printing press thump',.62),
  action('homecoming','Victoria',567,647,623,'harbor bell',1.52),
  action('world-reveal','planisphere',649,frames-1,705,'soft resonant chime',1.16)
]
export const plan={
  world:'painted',fps:30,frames,camera,captions,
  direction:{events,silences:[{from:346,to:354,recovery:23}]},
  async build(ctx){return [animate(studio(ctx))]}
}
