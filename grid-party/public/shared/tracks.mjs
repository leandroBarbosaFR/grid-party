export const COLORS = ['#63eed1','#ff785e','#b89aff','#ffd166','#67bbff','#ff8bc7','#cdf268','#f4f0e9'];
export const TRACKS = [
  { id: 'marina', name: 'Marina Loop', tag: 'COASTAL CIRCUIT', difficulty: 'Easy', description: 'Wide corners. Sea breeze. Full throttle.', width: 144, theme: 'coast',
    points: [[1020,790],[620,790],[270,695],[235,400],[425,205],[810,185],[1170,240],[1350,440],[1300,690]] },
  { id: 'dunes', name: 'Sunset Dunes', tag: 'DESERT CIRCUIT', difficulty: 'Medium', description: 'Sweeping turns through the golden hour.', width: 132, theme: 'desert',
    points: [[1060,800],[650,805],[260,700],[240,440],[430,220],[735,240],[870,450],[1090,230],[1340,350],[1350,635]] },
  { id: 'neon', name: 'Neon Harbor', tag: 'NIGHT CIRCUIT', difficulty: 'Technical', description: 'Tight bends. City lights. Find your line.', width: 124, theme: 'night',
    points: [[1080,810],[660,810],[265,700],[225,420],[445,235],[630,340],[715,545],[920,490],[1050,225],[1320,340],[1370,625]] }
];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angleDiff = (a, b) => Math.atan2(Math.sin(a-b), Math.cos(a-b));
export function makeTrack(id='marina') {
  const spec = TRACKS.find(t=>t.id===id) || TRACKS[0];
  const nodes = spec.points, samples = [];
  for(let i=0;i<nodes.length;i++) {
    const p0=nodes[(i-1+nodes.length)%nodes.length], p1=nodes[i], p2=nodes[(i+1)%nodes.length], p3=nodes[(i+2)%nodes.length];
    for(let j=0;j<30;j++) {
      const t=j/30,t2=t*t,t3=t2*t;
      const axis=k=>0.5*((2*p1[k])+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t2+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t3);
      samples.push({x:axis(0),y:axis(1)});
    }
  }
  let length=0;
  samples.forEach((p,i)=>{const n=samples[(i+1)%samples.length];p.s=length;p.dx=n.x-p.x;p.dy=n.y-p.y;p.len=Math.hypot(p.dx,p.dy);p.angle=Math.atan2(p.dy,p.dx);length+=p.len;});
  function at(s) {
    s=((s%length)+length)%length;
    let lo=0,hi=samples.length-1;
    while(lo<hi){const m=Math.ceil((lo+hi)/2);if(samples[m].s<=s)lo=m;else hi=m-1;}
    const p=samples[lo],t=(s-p.s)/p.len;
    return {x:p.x+p.dx*t,y:p.y+p.dy*t,angle:p.angle,s};
  }
  function nearest(x,y) {
    let best=null,d2=Infinity;
    for(const p of samples){const t=clamp(((x-p.x)*p.dx+(y-p.y)*p.dy)/(p.len*p.len),0,1),px=p.x+p.dx*t,py=p.y+p.dy*t,d=(x-px)**2+(y-py)**2;
      if(d<d2){d2=d;best={x:px,y:py,angle:p.angle,s:p.s+p.len*t,distance:Math.sqrt(d),side:Math.sign((x-px)*-Math.sin(p.angle)+(y-py)*Math.cos(p.angle))};}}
    return best;
  }
  return {...spec,samples,length,at,nearest};
}
