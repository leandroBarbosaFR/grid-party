import {makeTrack,COLORS,SEGMENT,ROAD_WIDTH,CAMERA_BACK,ELIMINATION_GAP,seeded,clamp} from './shared/tracks.mjs';

// ---------------------------------------------------------------------------
// Top-down car, used on the phone lobby card.
// ---------------------------------------------------------------------------
function rounded(c,x,y,w,h,r){c.beginPath();if(c.roundRect){c.roundRect(x,y,w,h,r);return;}r=Math.min(r,w/2,h/2);c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
export function drawCar(c,x,y,angle,color,{boost=false,alpha=1,scale=1}={}){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);c.globalAlpha=alpha;
  if(boost){c.fillStyle='#71f8ec';c.shadowColor='#63eed1';c.shadowBlur=16;c.beginPath();c.moveTo(-22,-8);c.lineTo(-47-Math.random()*19,0);c.lineTo(-22,8);c.fill();c.shadowBlur=0;}
  c.fillStyle='#0006';rounded(c,-20,-12,49,29,9);c.fill();
  c.fillStyle='#101716';for(const xx of [-15,11])for(const yy of [-16,10]){rounded(c,xx,yy,11,6,2);c.fill();}
  c.fillStyle=color;rounded(c,-24,-13,48,26,8);c.fill();
  c.fillStyle='#fff3';rounded(c,-19,-10,38,20,5);c.fill();
  c.fillStyle='#152a2d';rounded(c,-6,-10,20,20,4);c.fill();
  c.fillStyle=color;rounded(c,-4,-8,10,16,2);c.fill();
  c.fillStyle='#fff9';c.fillRect(18,-10,4,5);c.fillRect(18,5,4,5);
  c.fillStyle='#ee665a';c.fillRect(-24,-9,3,5);c.fillRect(-24,4,3,5);
  c.restore();
}

// ---------------------------------------------------------------------------
// The TV view: a road coming toward the screen, camera behind the leader.
// ---------------------------------------------------------------------------
const THEMES={
  coast:{sky:['#4aa7d6','#cdeef3'],fog:'#cdeef3',grass:['#4b9a58','#448f51'],rumble:['#f4f4ef','#d6493c'],road:['#596064','#5e6569'],lane:'#f2f2e8',far:'#5c9bb8',mid:'#3f7a5a',sun:'#fff6cf',sea:'#2f8fb5',kinds:['palm','palm','bush','house']},
  desert:{sky:['#e9784a','#ffd59c'],fog:'#f6c690',grass:['#d8a46b','#cf9a61'],rumble:['#fff2d8','#b54b2e'],road:['#5e504b','#64554f'],lane:'#ffe6bd',far:'#c07552',mid:'#b9764e',sun:'#fff0b5',kinds:['cactus','cactus','rock','cactus']},
  night:{sky:['#070a1d','#2b2156'],fog:'#211b45',grass:['#151b31','#11172b'],rumble:['#ecebff','#c64fd8'],road:['#2b2d3d','#303242'],lane:'#8ff2ff',far:'#1a1e3d',mid:'#24294c',sun:'#efeaff',kinds:['lamp','building','lamp','building']}
};
const DRAW=230,CAM_H=1500,DEPTH=1/Math.tan(50*Math.PI/180),CAR_WORLD_W=ROAD_WIDTH*.3;

function rearCar(c,x,y,w,color,{boost=false,brake=false,hit=0,alpha=1,time=0,out=false}={}){
  const h=w*.56;
  c.save();c.globalAlpha=alpha;c.translate(x,y);
  if(hit)c.rotate(Math.sin(time*26)*.35*hit);
  c.fillStyle='#0005';c.beginPath();c.ellipse(0,0,w*.56,h*.12,0,0,7);c.fill();
  if(boost){c.fillStyle='#7ff9ef';c.shadowColor='#63eed1';c.shadowBlur=w*.25;for(const s of [-1,1]){c.beginPath();c.moveTo(s*w*.22-w*.05,-h*.16);c.lineTo(s*w*.22,h*.05+Math.random()*h*.55);c.lineTo(s*w*.22+w*.05,-h*.16);c.fill();}c.shadowBlur=0;}
  c.fillStyle='#111';rounded(c,-w*.5,-h*.36,w*.18,h*.36,w*.03);c.fill();rounded(c,w*.32,-h*.36,w*.18,h*.36,w*.03);c.fill();
  c.fillStyle=color;c.beginPath();c.moveTo(-w*.47,-h*.12);c.lineTo(-w*.42,-h*.62);c.lineTo(w*.42,-h*.62);c.lineTo(w*.47,-h*.12);c.quadraticCurveTo(w*.47,0,w*.4,0);c.lineTo(-w*.4,0);c.quadraticCurveTo(-w*.47,0,-w*.47,-h*.12);c.fill();
  c.fillStyle='#0002';c.fillRect(-w*.47,-h*.2,w*.94,h*.2);
  c.fillStyle=color;c.beginPath();c.moveTo(-w*.3,-h*.6);c.lineTo(-w*.22,-h);c.lineTo(w*.22,-h);c.lineTo(w*.3,-h*.6);c.fill();
  c.fillStyle='#14232a';c.beginPath();c.moveTo(-w*.26,-h*.64);c.lineTo(-w*.2,-h*.94);c.lineTo(w*.2,-h*.94);c.lineTo(w*.26,-h*.64);c.fill();
  c.fillStyle='#ffffff22';c.beginPath();c.moveTo(-w*.18,-h*.9);c.lineTo(-w*.04,-h*.9);c.lineTo(-w*.12,-h*.68);c.lineTo(-w*.22,-h*.68);c.fill();
  c.fillStyle='#101716';c.fillRect(-w*.46,-h*.74,w*.92,h*.07);
  const tail=brake?'#ff3b2f':'#c9372f';c.fillStyle=tail;if(brake){c.shadowColor='#ff3b2f';c.shadowBlur=w*.18;}
  c.fillRect(-w*.43,-h*.46,w*.17,h*.1);c.fillRect(w*.26,-h*.46,w*.17,h*.1);c.shadowBlur=0;
  c.fillStyle='#1c1c1c';c.fillRect(-w*.12,-h*.3,w*.24,h*.12);
  if(out){c.fillStyle='#000a';c.fillRect(-w*.5,-h,w,h);}
  c.restore();
}
function sprite(c,kind,x,y,s,theme,rand){
  // s = pixels per world unit at this distance. Shapes are drawn bottom-centred at (x,y).
  const u=v=>v*s;
  switch(kind){
    case 'palm':{c.strokeStyle='#7a5a3a';c.lineWidth=u(90);c.lineCap='round';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+u(260),y-u(1500),x+u(120),y-u(3000));c.stroke();
      c.fillStyle='#2f7d45';for(let k=0;k<6;k++){const a=k/6*Math.PI*2;c.beginPath();c.ellipse(x+u(120)+Math.cos(a)*u(420),y-u(3000)+Math.sin(a)*u(140),u(520),u(110),a*.6,0,7);c.fill();}break;}
    case 'bush':c.fillStyle='#2f6e3f';c.beginPath();c.ellipse(x,y-u(300),u(600),u(320),0,0,7);c.fill();c.fillStyle='#ffffff14';c.beginPath();c.ellipse(x-u(150),y-u(420),u(280),u(140),0,0,7);c.fill();break;
    case 'house':c.fillStyle='#f1e6d2';c.fillRect(x-u(900),y-u(1300),u(1800),u(1300));c.fillStyle='#c4573f';c.beginPath();c.moveTo(x-u(1050),y-u(1300));c.lineTo(x,y-u(2000));c.lineTo(x+u(1050),y-u(1300));c.fill();c.fillStyle='#4aa7d6';c.fillRect(x-u(550),y-u(950),u(380),u(380));c.fillRect(x+u(170),y-u(950),u(380),u(380));break;
    case 'cactus':c.fillStyle='#4c8a45';rounded(c,x-u(130),y-u(1900),u(260),u(1900),u(120));c.fill();rounded(c,x-u(520),y-u(1350),u(200),u(650),u(100));c.fill();rounded(c,x-u(520),y-u(900),u(450),u(180),u(90));c.fill();rounded(c,x+u(320),y-u(1600),u(200),u(700),u(100));c.fill();rounded(c,x+u(90),y-u(1100),u(430),u(180),u(90));c.fill();break;
    case 'rock':c.fillStyle='#9a7b62';c.beginPath();c.moveTo(x-u(800),y);c.lineTo(x-u(500),y-u(700));c.lineTo(x+u(100),y-u(950));c.lineTo(x+u(700),y-u(450));c.lineTo(x+u(850),y);c.fill();c.fillStyle='#ffffff1c';c.beginPath();c.moveTo(x-u(500),y-u(700));c.lineTo(x+u(100),y-u(950));c.lineTo(x,y-u(500));c.fill();break;
    case 'sign':c.fillStyle='#444';c.fillRect(x-u(60),y-u(1500),u(120),u(1500));c.fillStyle=theme==='night'?'#c64fd8':'#ffd166';rounded(c,x-u(900),y-u(2300),u(1800),u(850),u(80));c.fill();c.fillStyle='#101716';c.font=`italic 900 ${Math.max(1,u(330))}px system-ui`;c.textAlign='center';c.textBaseline='middle';c.fillText('GRID PARTY',x,y-u(1870));break;
    case 'lamp':c.fillStyle='#555a74';c.fillRect(x-u(50),y-u(2600),u(100),u(2600));c.fillRect(x-u(50),y-u(2600),u(520)*(x<c.canvas.width/2?1:-1),u(80));c.fillStyle='#e6f6ff';c.shadowColor='#8ff2ff';c.shadowBlur=u(600);c.beginPath();c.arc(x+u(470)*(x<c.canvas.width/2?1:-1),y-u(2520),u(120),0,7);c.fill();c.shadowBlur=0;break;
    case 'building':{const bw=u(1600),bh=u(2600+(rand()*2400|0));c.fillStyle='#1b2142';c.fillRect(x-bw/2,y-bh,bw,bh);for(let r=0;r<8;r++)for(let k=0;k<4;k++){if((r*7+k*3)%5===0)continue;c.fillStyle=(r+k)%3?'#8ff2ff55':'#ffd16677';c.fillRect(x-bw/2+bw*(.1+k*.22),y-bh+bh*(.08+r*.11),bw*.12,bh*.05);}break;}
  }
}
function obstacle(c,o,x,y,s,time){
  const w=o.w*ROAD_WIDTH*s;
  if(o.type==='rock'){const h=w*.62;c.fillStyle='#0004';c.beginPath();c.ellipse(x,y,w*.55,w*.1,0,0,7);c.fill();
    c.fillStyle='#7c7f86';c.beginPath();c.moveTo(x-w*.5,y);c.lineTo(x-w*.42,y-h*.6);c.lineTo(x-w*.1,y-h);c.lineTo(x+w*.3,y-h*.85);c.lineTo(x+w*.5,y-h*.3);c.lineTo(x+w*.48,y);c.closePath();c.fill();
    c.fillStyle='#a4a8ae';c.beginPath();c.moveTo(x-w*.42,y-h*.6);c.lineTo(x-w*.1,y-h);c.lineTo(x+w*.05,y-h*.55);c.lineTo(x-w*.2,y-h*.35);c.fill();
    c.fillStyle='#5b5e64';c.beginPath();c.moveTo(x+w*.05,y-h*.55);c.lineTo(x+w*.3,y-h*.85);c.lineTo(x+w*.5,y-h*.3);c.lineTo(x+w*.48,y);c.lineTo(x+w*.1,y);c.fill();}
  else{const h=w*.32;c.fillStyle='#0004';c.fillRect(x-w*.5,y-h*.08,w,h*.16);
    c.fillStyle='#3a3a3a';c.fillRect(x-w*.44,y-h*.55,w*.06,h*.55);c.fillRect(x+w*.38,y-h*.55,w*.06,h*.55);
    c.save();c.beginPath();c.rect(x-w*.5,y-h,w,h*.5);c.clip();c.fillStyle='#f4f1e8';c.fillRect(x-w*.5,y-h,w,h*.5);c.fillStyle='#e0452f';const step=w/7;for(let k=-1;k<8;k++){c.beginPath();c.moveTo(x-w*.5+k*step,y-h);c.lineTo(x-w*.5+k*step+step*.5,y-h);c.lineTo(x-w*.5+k*step,y-h*.5);c.lineTo(x-w*.5+k*step-step*.5,y-h*.5);c.fill();}c.restore();
    c.strokeStyle='#0006';c.lineWidth=Math.max(1,w*.01);c.strokeRect(x-w*.5,y-h,w,h*.5);
    if(Math.sin(time*6)>0){c.fillStyle='#ffb21e';c.shadowColor='#ffb21e';c.shadowBlur=w*.08;c.beginPath();c.arc(x-w*.41,y-h*1.08,w*.03,0,7);c.arc(x+w*.41,y-h*1.08,w*.03,0,7);c.fill();c.shadowBlur=0;}}
}
function quad(c,x1,y1,w1,x2,y2,w2,color){c.fillStyle=color;c.beginPath();c.moveTo(x1-w1,y1+1);c.lineTo(x2-w2,y2-.5);c.lineTo(x2+w2,y2-.5);c.lineTo(x1+w1,y1+1);c.closePath();c.fill();}

export class RaceRenderer {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.state=null;this.cars=new Map();this.camera=null;this.sky=0;this.lastTime=performance.now();this.stateTime=performance.now();this.banners=[];this.wasOut=new Set();
    this.setTrack(makeTrack());this.resize();this.onResize=()=>this.resize();
    if(typeof ResizeObserver!=='undefined'){this.resizeObserver=new ResizeObserver(this.onResize);this.resizeObserver.observe(canvas);}else window.addEventListener('resize',this.onResize);
    this.frame=requestAnimationFrame(t=>this.draw(t));
  }
  setTrack(track){
    this.track=track;this.theme=THEMES[track.theme]||THEMES.coast;const rand=seeded(77+track.count);
    // Roadside scenery is generated once per track.
    this.scenery=track.segments.map((s,i)=>{const list=[];if(i%90===60)list.push({kind:'sign',offset:(i%180<90?-1:1)*2.6,seed:i});if(i%4===0||rand()<.12){const side=rand()<.5?-1:1,kind=this.theme.kinds[(rand()*this.theme.kinds.length)|0],big=kind==='house'||kind==='building';list.push({kind,offset:side*((big?2.9:1.5)+rand()*(big?2.5:2)),seed:(rand()*1e6)|0});}return list;});
    this.obstaclesBySeg=new Map();for(const o of track.obstacles){if(!this.obstaclesBySeg.has(o.index))this.obstaclesBySeg.set(o.index,[]);this.obstaclesBySeg.get(o.index).push(o);}
    const hr=seeded(5+track.count);this.ridge=Array.from({length:48},()=>hr());this.ridge2=Array.from({length:64},()=>hr());
  }
  resize(){const r=this.canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.max(1,r.width*dpr);this.canvas.height=Math.max(1,r.height*dpr);}
  setState(state){
    const now=performance.now();this.state=state;this.stateTime=now;
    if(state.track!==this.track.id){this.setTrack(makeTrack(state.track));this.cars.clear();this.camera=null;}
    if(this.raceId!==state.raceId){this.raceId=state.raceId;this.cars.clear();this.camera=null;this.banners=[];this.wasOut.clear();}
    for(const p of state.players){if(p.car?.out&&!this.wasOut.has(p.id)){this.wasOut.add(p.id);if(state.phase==='racing')this.banners.push({text:`${p.name} is out!`,color:p.color,life:2.6});}}
  }
  gridPositions(players){
    // Lobby preview: the same starting grid the server uses.
    const list=players.length?players:COLORS.slice(0,4).map((color,i)=>({id:'ghost'+i,color,name:'',ghost:true}));
    return list.map((p,i)=>({p,total:-150-Math.floor(i/2)*260,x:i%2?.38:-.38}));
  }
  draw(time){
    const dt=Math.min(.1,(time-this.lastTime)/1000);this.lastTime=time;
    const c=this.ctx,w=this.canvas.width,h=this.canvas.height,t=this.theme,track=this.track,N=track.count,L=track.length,horizon=h*.42,secs=time/1000;
    const st=this.state,live=st&&['countdown','racing','results'].includes(st.phase);
    // --- car positions (predicted between server snapshots for smooth motion)
    let entries=[];
    if(live){
      const ahead=st.phase==='racing'&&!st.paused?Math.min(.25,(performance.now()-this.stateTime)/1000):0;
      for(const p of st.players){if(!p.car)continue;const target=p.car,pred=target.total+(target.out||target.finished?0:target.speed*ahead);let d=this.cars.get(p.id);
        if(!d||Math.abs(d.total-pred)>2500){d={total:pred,x:target.x};this.cars.set(p.id,d);}
        const k=1-Math.exp(-dt*14);d.total+=(pred-d.total)*k;d.x+=(target.x-d.x)*k;entries.push({p,total:d.total,x:d.x,car:target});}
    }else entries=this.gridPositions(st?.players||[]).map(e=>({...e,car:{}}));
    const lead=entries.filter(e=>!e.car.out).reduce((m,e)=>Math.max(m,e.total),entries.length?-Infinity:0);
    const camTarget=(Number.isFinite(lead)?lead:0)-CAMERA_BACK;
    this.camera=this.camera===null?camTarget:this.camera+(camTarget-this.camera)*(1-Math.exp(-dt*10));
    const camZ=this.camera,camWrapped=track.wrap(camZ),base=Math.floor(camWrapped/SEGMENT),basePct=(camWrapped%SEGMENT)/SEGMENT,camY=track.heightAt(camZ)+CAM_H;
    // --- sky & parallax background
    const leaderSpeed=live?Math.max(0,...entries.map(e=>e.car.speed||0)):0;
    this.sky+=(track.segments[base].curve*leaderSpeed/3000)*dt*.0025;
    const g=c.createLinearGradient(0,0,0,horizon);g.addColorStop(0,t.sky[0]);g.addColorStop(1,t.sky[1]);c.fillStyle=g;c.fillRect(0,0,w,horizon+2);
    c.fillStyle=t.sun;c.shadowColor=t.sun;c.shadowBlur=h*.08;c.beginPath();c.arc(w*(.72-this.sky*.3%1),horizon*.42,h*.07,0,7);c.fill();c.shadowBlur=0;
    const ridge=(arr,color,amp,base,speed)=>{c.fillStyle=color;c.beginPath();c.moveTo(0,horizon+2);const n=arr.length,off=((this.sky*speed)%1+1)%1;for(let i=0;i<=40;i++){const fx=i/40,v=arr[Math.floor((fx+off)*n)%n],v2=arr[Math.floor((fx+off)*n+1)%n];c.lineTo(fx*w,horizon-base-amp*(v*.7+v2*.3));}c.lineTo(w,horizon+2);c.fill();};
    if(track.theme==='night'){c.fillStyle='#ffffff';for(let i=0;i<60;i++){const sx=((i*137.5+this.sky*200)%w+w)%w,sy=(i*61)%(horizon*.8);c.globalAlpha=.25+.5*((i*7)%10)/10;c.fillRect(sx,sy,2,2);}c.globalAlpha=1;
      c.fillStyle=t.far;const n=this.ridge2.length,off=((this.sky*3)%1+1)%1;for(let i=0;i<n;i++){const bx=((i/n-off+1)%1)*w*1.2-w*.1,bh=horizon*(.12+this.ridge2[i]*.3);c.fillRect(bx,horizon-bh,w/n*1.1,bh+2);}}
    else{ridge(this.ridge,t.far,horizon*.32,horizon*.04,2);ridge(this.ridge2,t.mid,horizon*.14,0,4);}
    if(t.sea){c.fillStyle=t.sea;c.fillRect(0,horizon-h*.012,w,h*.014);}
    c.fillStyle=t.grass[0];c.fillRect(0,horizon,w,h-horizon);
    // --- road segments, near to far
    const proj=[];let x=0,dx=-(track.segments[base].curve*basePct),maxy=h;
    for(let n=0;n<DRAW;n++){
      const seg=track.segments[(base+n)%N],z1=(n-basePct)*SEGMENT,z2=z1+SEGMENT;
      const s1=DEPTH/Math.max(z1,1),s2=DEPTH/Math.max(z2,1);
      const X1=w/2+s1*x*w/2,Y1=horizon-s1*(seg.y1-camY)*h/2,W1=s1*ROAD_WIDTH*w/2;
      const X2=w/2+s2*(x+dx)*w/2,Y2=horizon-s2*(seg.y2-camY)*h/2,W2=s2*ROAD_WIDTH*w/2;
      proj[n]={seg,X1,Y1,W1,X2,Y2,W2,s1,s2,clip:maxy,z1};
      x+=dx;dx+=seg.curve;
      if(z1<=DEPTH*50||Y2>=Y1||Y2>=maxy)continue;
      const alt=Math.floor((base+n)/3)%2,fog=clamp(Math.pow(n/DRAW,1.6),0,1);
      c.fillStyle=t.grass[alt];c.fillRect(0,Y2-.5,w,Y1-Y2+1.5);
      quad(c,X1,Y1,W1*1.14,X2,Y2,W2*1.14,t.rumble[alt]);
      quad(c,X1,Y1,W1,X2,Y2,W2,t.road[alt]);
      if(!alt){const lw1=W1*.025,lw2=W2*.025;for(const lane of [-1/3,1/3])quad(c,X1+W1*lane,Y1,lw1,X2+W2*lane,Y2,lw2,t.lane);}
      const idx=(base+n)%N;
      if(idx<2){const cells=12;for(let k=0;k<cells;k++){for(let r=0;r<2;r++){const f1=-1+2*k/cells,f2=-1+2*(k+1)/cells,yA=Y1+(Y2-Y1)*r/2,yB=Y1+(Y2-Y1)*(r+1)/2,xa=X1+(X2-X1)*r/2,wa=W1+(W2-W1)*r/2,xb=X1+(X2-X1)*(r+1)/2,wb=W1+(W2-W1)*(r+1)/2;
        c.fillStyle=(k+r+idx)%2?'#f4f4ef':'#141a1a';c.beginPath();c.moveTo(xa+wa*f1,yA);c.lineTo(xa+wa*f2,yA);c.lineTo(xb+wb*f2,yB);c.lineTo(xb+wb*f1,yB);c.fill();}}}
      for(const pad of track.pads)if(idx>=pad.index&&idx<pad.index+4){const a1=X1+W1*(pad.x-pad.w/2),b1=X1+W1*(pad.x+pad.w/2),a2=X2+W2*(pad.x-pad.w/2),b2=X2+W2*(pad.x+pad.w/2);
        c.fillStyle=(idx-pad.index)%2?'#63eed1aa':'#63eed166';c.beginPath();c.moveTo(a1,Y1);c.lineTo(a2,Y2);c.lineTo(b2,Y2);c.lineTo(b1,Y1);c.fill();}
      if(fog>.02){c.globalAlpha=fog*.85;c.fillStyle=t.fog;c.fillRect(0,Y2-.5,w,Y1-Y2+1);c.globalAlpha=1;}
      maxy=Y2;
    }
    // --- sprites, far to near: scenery, obstacles, cars
    const bySeg=new Map();for(const e of entries){const rel=e.total-camZ;if(rel<=DEPTH*50)continue;const n=Math.floor(rel/SEGMENT+basePct);if(n<0||n>=DRAW)continue;if(!bySeg.has(n))bySeg.set(n,[]);bySeg.get(n).push({...e,pct:(rel/SEGMENT+basePct)-n});}
    for(let n=DRAW-1;n>=1;n--){
      const P=proj[n];if(!P||P.z1<=DEPTH*50)continue;const idx=(base+n)%N,fogA=1-clamp(Math.pow(n/DRAW,1.6),0,1)*.8;
      c.save();c.beginPath();c.rect(0,0,w,P.clip);c.clip();
      const pxPerUnit=P.s1*w/2;
      c.globalAlpha=fogA;
      for(const sc of this.scenery[idx]){const sx=P.X1+P.W1*sc.offset;if(sx<-w*.5||sx>w*1.5)continue;sprite(c,sc.kind,sx,P.Y1,pxPerUnit,track.theme,seeded(sc.seed));}
      if(idx===0&&P.W1>4){const pw=Math.max(2,P.W1*.05),top=P.Y1-P.W1*1.15;c.fillStyle='#e9ece4';c.fillRect(P.X1-P.W1*1.12-pw,top,pw,P.Y1-top);c.fillRect(P.X1+P.W1*1.12,top,pw,P.Y1-top);
        c.fillStyle='#101716';c.fillRect(P.X1-P.W1*1.12,top,P.W1*2.24,P.W1*.22);for(let k=0;k<20;k++){c.fillStyle=k%2?'#f4f4ef':'#101716';c.fillRect(P.X1-P.W1*1.12+k*P.W1*2.24/20,top+P.W1*.22,P.W1*2.24/20,P.W1*.06);}
        c.fillStyle='#63eed1';c.font=`italic 900 ${Math.max(1,P.W1*.15)}px system-ui`;c.textAlign='center';c.textBaseline='middle';c.fillText(st?.phase==='lobby'||st?.phase==='countdown'?'START':'FINISH',P.X1,top+P.W1*.11);}
      for(const o of this.obstaclesBySeg.get(idx)||[]){const ox=P.X1+P.W1*o.x;obstacle(c,o,ox,P.Y1,pxPerUnit,secs);}
      c.globalAlpha=1;
      const cars=(bySeg.get(n)||[]).sort((a,b)=>a.pct-b.pct).reverse();
      for(const e of cars){
        const X=P.X1+(P.X2-P.X1)*e.pct,Y=P.Y1+(P.Y2-P.Y1)*e.pct,W=P.W1+(P.W2-P.W1)*e.pct,s=P.s1+(P.s2-P.s1)*e.pct,cw=CAR_WORLD_W*s*w/2,cx=X+W*e.x;
        const car=e.car,danger=car.danger||0;
        rearCar(c,cx,Y,cw,e.p.color,{boost:car.boosting||car.pad,brake:car.hit,hit:car.hit?1:0,alpha:e.p.ghost?.35:(e.p.connected===false&&!e.p.bot)?.55:1,time:secs,out:car.out});
        if(car.hit){c.fillStyle='#ffd166';c.font=`900 ${Math.max(12,cw*.28)}px system-ui`;c.textAlign='center';c.fillText(car.hitType==='barrier'?'CRASH!':'BONK!',cx,Y-cw*.85-Math.max(16,cw*.2));}
        if(e.p.name){const fs=clamp(cw*.2,13*(devicePixelRatio||1),30*(devicePixelRatio||1));c.font=`800 ${fs}px system-ui`;c.textAlign='center';c.textBaseline='middle';
          const label=e.p.name+(car.finished?' 🏁':''),tw=c.measureText(label).width+fs*.9,ty=Y-cw*.56-fs*1.1;
          c.fillStyle=danger>0?`rgba(${Math.round(120+135*danger)},40,40,.92)`:'#101716e0';rounded(c,cx-tw/2,ty-fs*.7,tw,fs*1.4,fs*.35);c.fill();
          c.fillStyle=danger>.5&&Math.sin(secs*14)>0?'#fff':e.p.color;c.fillText(label,cx,ty);}
      }
      c.restore();
    }
    // --- danger zone at the bottom: the edge you fall off
    if(live&&st.phase==='racing'){const dz=c.createLinearGradient(0,h*.88,0,h);dz.addColorStop(0,'#ff3b2f00');dz.addColorStop(1,'#ff3b2f40');c.fillStyle=dz;c.fillRect(0,h*.88,w,h*.12);}
    // --- progress bar to the finish line
    if(live&&st.distance){const bx=w*.25,bw=w*.5,by=h*.035,bh=Math.max(4,h*.008),fs=Math.max(11,h*.022);
      c.fillStyle='#10171699';rounded(c,bx-fs,by-fs*.9,bw+fs*2.6,bh+fs*1.8,fs*.6);c.fill();
      c.fillStyle='#ffffff33';c.fillRect(bx,by,bw,bh);
      for(const e of entries){if(e.car.out)continue;const f=clamp(e.total/st.distance,0,1);c.fillStyle=e.p.color;c.beginPath();c.arc(bx+bw*f,by+bh/2,Math.max(4,h*.009),0,7);c.fill();}
      c.font=`900 ${fs}px system-ui`;c.textAlign='left';c.textBaseline='middle';c.fillStyle='#fff';c.fillText('🏁',bx+bw+fs*.3,by+bh/2);
      const left=Math.max(0,st.distance-lead);if(st.phase==='racing'){c.textAlign='center';c.font=`800 ${fs*.8}px system-ui`;c.fillStyle='#ffffffcc';c.fillText(`${Math.ceil(left/100)} m to the line`,bx+bw/2,by+bh+fs*.9);}}
    // --- knock-out banners
    this.banners=this.banners.filter(b=>(b.life-=dt)>0);
    this.banners.forEach((b,i)=>{const fs=Math.max(18,h*.055);c.globalAlpha=clamp(b.life,0,1);c.font=`italic 900 ${fs}px system-ui`;c.textAlign='center';c.textBaseline='middle';const tw=c.measureText(b.text).width+fs;
      c.fillStyle='#101716e6';rounded(c,w/2-tw/2,h*.2+i*fs*1.5-fs*.7,tw,fs*1.4,fs*.3);c.fill();c.fillStyle=b.color;c.fillText(b.text,w/2,h*.2+i*fs*1.5);c.globalAlpha=1;});
    this.frame=requestAnimationFrame(tt=>this.draw(tt));
  }
  destroy(){cancelAnimationFrame(this.frame);this.resizeObserver?.disconnect();window.removeEventListener('resize',this.onResize);}
}
