import {makeTrack,angleDiff,COLORS} from './shared/tracks.mjs';
const palettes={coast:{water:'#163e3e',land:'#315947',road:'#293736',edge:'#45715b',ink:'#88af91'},desert:{water:'#543d38',land:'#8a6048',road:'#393333',edge:'#ba8060',ink:'#dbaf83'},night:{water:'#161c30',land:'#242c40',road:'#303441',edge:'#3e455c',ink:'#787daa'}};
function line(ctx,track){ctx.beginPath();track.samples.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();}
function seeded(seed){return()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};}
function rounded(c,x,y,w,h,r){c.beginPath();if(c.roundRect){c.roundRect(x,y,w,h,r);return;}r=Math.min(r,w/2,h/2);c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
export function drawCar(c,x,y,angle,color,{boost=false,number='',alpha=1,scale=1}={}){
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
  c.fillStyle='#101716';c.fillRect(-23,-15,4,30);
  c.restore();
  if(number){c.save();c.font='700 13px system-ui';c.textAlign='center';c.fillStyle='#fff';c.fillText(number,x,y-24);c.restore();}
}
export class RaceRenderer {
  constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.track=makeTrack();this.buffer=document.createElement('canvas');this.buffer.width=1600;this.buffer.height=1000;this.state=null;this.displayCars=new Map();this.trails=[];this.lastTime=performance.now();this.showNames=true;this.bake();this.resize();this.onResize=()=>this.resize();if(typeof ResizeObserver!=='undefined'){this.resizeObserver=new ResizeObserver(this.onResize);this.resizeObserver.observe(canvas);}else window.addEventListener('resize',this.onResize);this.frame=requestAnimationFrame(t=>this.draw(t));}
  resize(){const r=this.canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.max(1,r.width*dpr);this.canvas.height=Math.max(1,r.height*dpr);}
  setState(state){this.state=state;if(state.track!==this.track.id){this.track=makeTrack(state.track);this.bake();this.displayCars.clear();}if(this.raceId!==state.raceId){this.raceId=state.raceId;this.trails=[];this.displayCars.clear();}}
  bake(){
    const c=this.buffer.getContext('2d'),p=palettes[this.track.theme],rand=seeded(42+this.track.points.length);c.clearRect(0,0,1600,1000);c.fillStyle=p.water;c.fillRect(0,0,1600,1000);
    // An illustrated island, sand plateau or city district surrounds each circuit.
    line(c,this.track);c.fillStyle=p.land;c.fill();c.strokeStyle=p.edge;c.lineWidth=this.track.width+170;c.lineJoin='round';c.stroke();c.strokeStyle=p.land;c.lineWidth=this.track.width+150;c.stroke();
    if(this.track.theme==='coast'){
      c.strokeStyle='#7cbdb01a';c.lineWidth=2;for(let i=0;i<30;i++){let x=rand()*1600,y=rand()*1000;if(this.track.nearest(x,y).distance>180){c.beginPath();c.ellipse(x,y,30+rand()*50,4,0,0,Math.PI*2);c.stroke();}}
      c.fillStyle='#1b4646';c.beginPath();c.ellipse(800,490,210,100,-.13,0,Math.PI*2);c.fill();c.strokeStyle='#6d988055';c.lineWidth=9;c.stroke();
      c.fillStyle='#bfa986';c.fillRect(920,454,115,16);for(let i=0;i<7;i++){c.fillStyle='#94795f';c.fillRect(924+i*15,454,2,16);}c.fillStyle='#c6dcd1';c.beginPath();c.ellipse(870,503,25,8,-.2,0,Math.PI*2);c.fill();
    }else if(this.track.theme==='desert'){
      c.strokeStyle='#dfab6924';c.lineWidth=3;for(let i=0;i<9;i++){c.beginPath();c.ellipse(780,510,110+i*24,35+i*12,-.25,0,Math.PI*2);c.stroke();}
    }else{
      for(let y=410;y<650;y+=75)for(let x=410;x<1100;x+=100){if(this.track.nearest(x,y).distance<130)continue;c.fillStyle='#111829';rounded(c,x,y,75,50,4);c.fill();c.fillStyle='#3d4263';c.fillRect(x+3,y+3,69,6);for(let k=0;k<5;k++){c.fillStyle=k%2?'#ba8d7144':'#6fe6d666';c.fillRect(x+10+k*12,y+19,5,6);}}
    }
    // Texture and trackside scenery are generated once, keeping the TV animation light.
    for(let i=0;i<340;i++){
      const x=65+rand()*1470,y=65+rand()*870,n=this.track.nearest(x,y);if(n.distance<this.track.width*.5+45)continue;
      const outer=x<200||x>1420||y<130||y>880;if(outer)continue;
      if(this.track.theme==='coast'&&((x-800)/240)**2+((y-490)/130)**2<1)continue;
      if(this.track.theme==='night'){if(i%4)continue;c.fillStyle='#596581';c.fillRect(x,y,2,10);c.fillStyle='#bcb7fa';c.shadowColor='#b5a2f2';c.shadowBlur=10;c.beginPath();c.arc(x+1,y,3,0,7);c.fill();c.shadowBlur=0;continue;}
      const size=6+rand()*13;c.fillStyle='#0002';c.beginPath();c.ellipse(x+5,y+6,size,size*.7,0,0,7);c.fill();
      c.fillStyle=this.track.theme==='coast'?(i%3?'#244d37':'#4b7152'):(i%3?'#b3815a':'#9b704b');c.beginPath();c.arc(x,y,size,0,7);c.fill();c.fillStyle='#ffffff0c';c.beginPath();c.arc(x-2,y-3,size*.6,0,7);c.fill();
    }
    line(c,this.track);c.strokeStyle='#0002';c.lineWidth=this.track.width+38;c.stroke();c.strokeStyle='#c7ccc0';c.lineWidth=this.track.width+13;c.stroke();c.strokeStyle=this.track.theme==='night'?'#bc88cf':'#c77667';c.setLineDash([18,18]);c.stroke();c.setLineDash([]);
    c.strokeStyle=p.road;c.lineWidth=this.track.width;c.stroke();
    c.strokeStyle='#dce7de16';c.lineWidth=2;c.setLineDash([13,17]);c.stroke();c.setLineDash([]);
    // Boost strips.
    for(const frac of [.25,.66]){const t=this.track.at(this.track.length*frac);c.save();c.translate(t.x,t.y);c.rotate(t.angle);c.fillStyle='#63eed126';c.fillRect(-27,-this.track.width*.36,54,this.track.width*.72);c.strokeStyle='#63eed1';c.lineWidth=5;for(let x=-20;x<=10;x+=15){c.beginPath();c.moveTo(x,-30);c.lineTo(x+12,0);c.lineTo(x,30);c.stroke();}c.restore();}
    const start=this.track.at(0);c.save();c.translate(start.x,start.y);c.rotate(start.angle);for(let row=0;row<2;row++)for(let i=0;i<12;i++){c.fillStyle=(i+row)%2?'#e9ede5':'#142324';c.fillRect(-8+row*8,-this.track.width/2+i*this.track.width/12,8,this.track.width/12);}c.fillStyle='#e4e9db66';c.font='bold 15px system-ui';c.textAlign='center';c.translate(-36,0);c.rotate(-Math.PI/2);c.fillText('START / FINISH',0,-6);c.restore();
    for(let i=0;i<8;i++){const t=this.track.at(this.track.length-70-Math.floor(i/2)*62),lane=i%2?-27:27;c.save();c.translate(t.x-Math.sin(t.angle)*lane,t.y+Math.cos(t.angle)*lane);c.rotate(t.angle);c.strokeStyle='#d7e6de33';c.lineWidth=2;c.strokeRect(-25,-17,50,34);c.restore();}
    c.save();c.translate(790,657);c.fillStyle=p.ink+'55';c.textAlign='center';c.font='italic 900 47px system-ui';c.fillText('GRID PARTY',0,0);c.font='600 13px system-ui';c.letterSpacing='4px';c.fillText('RACING CLUB',0,27);c.restore();
  }
  draw(time){
    const dt=Math.min(.1,(time-this.lastTime)/1000);this.lastTime=time;const c=this.ctx,w=this.canvas.width,h=this.canvas.height,scale=Math.min(w/1600,h/1000),ox=(w-1600*scale)/2,oy=(h-1000*scale)/2;
    c.fillStyle=palettes[this.track.theme].water;c.fillRect(0,0,w,h);c.save();c.translate(ox,oy);c.scale(scale,scale);c.drawImage(this.buffer,0,0);
    if(this.state&&['countdown','racing','results'].includes(this.state.phase)){
      for(const trail of this.trails){c.globalAlpha=trail.life*.25;c.strokeStyle='#0a1414';c.lineWidth=3;c.beginPath();c.moveTo(trail.x,trail.y);c.lineTo(trail.x+Math.cos(trail.angle)*10,trail.y+Math.sin(trail.angle)*10);c.stroke();trail.life-=dt*.16;}this.trails=this.trails.filter(t=>t.life>0).slice(-900);c.globalAlpha=1;
      for(const p of this.state.players){if(!p.car)continue;const target=p.car;let car=this.displayCars.get(p.id);if(!car||Math.hypot(car.x-target.x,car.y-target.y)>140){car={...target};this.displayCars.set(p.id,car);}const k=1-Math.exp(-dt*24);car.x+=(target.x-car.x)*k;car.y+=(target.y-car.y)*k;car.angle+=angleDiff(target.angle,car.angle)*k;
        if(Math.abs(angleDiff(Math.atan2(target.y-car.y,target.x-car.x),car.angle))>.25&&target.speed>80&&this.state.phase==='racing'&&!this.state.paused&&Math.random()>.5)this.trails.push({x:car.x,y:car.y,angle:car.angle,life:1});
        drawCar(c,car.x,car.y,car.angle,p.color,{boost:target.boosting,alpha:p.connected||p.bot?1:.5});
        if(this.showNames){c.font='700 15px system-ui';c.textAlign='center';const name=p.name+(target.finished?' ✓':''),ww=c.measureText(name).width+18;c.fillStyle='#101716dc';rounded(c,car.x-ww/2,car.y-42,ww,23,6);c.fill();c.fillStyle=p.color;c.fillText(name,car.x,car.y-25);}
      }
    }else{
      const players=this.state?.players||[];for(let i=0;i<Math.max(4,players.length);i++){const t=this.track.at(this.track.length-70-Math.floor(i/2)*62),lane=i%2?-27:27;drawCar(c,t.x-Math.sin(t.angle)*lane,t.y+Math.cos(t.angle)*lane,t.angle,players[i]?.color||COLORS[i],{alpha:players[i]?1:.35});}
    }
    c.restore();this.frame=requestAnimationFrame(t=>this.draw(t));
  }
  destroy(){cancelAnimationFrame(this.frame);this.resizeObserver?.disconnect();window.removeEventListener('resize',this.onResize);}
}
