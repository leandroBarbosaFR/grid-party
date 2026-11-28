import {makeTrack,COLORS,clamp,angleDiff} from './public/shared/tracks.mjs';
export const MAX_PLAYERS=8;
const POINTS=[15,12,10,8,6,4,2,1];
export class RaceGame {
  constructor({onFinish=()=>{}}={}){
    this.players=new Map();this.track=makeTrack();this.laps=3;this.phase='lobby';this.raceId=0;this.clock=0;this.remaining=0;this.paused=false;this.onFinish=onFinish;this.title='Saturday Night Grand Prix';this.finishOrder=[];this.limit=180;this.round=0;this.lastResults=[];
  }
  addPlayer({id,name,bot=false}){
    if(this.players.has(id))return this.players.get(id);
    if(this.phase!=='lobby')throw Error('The race has started. Join the next grid.');
    if(this.players.size>=MAX_PLAYERS)throw Error('The grid is full. The host can remove a bot to make room.');
    const used=new Set([...this.players.values()].map(p=>p.color));
    const player={id,name:String(name||'Driver').trim().slice(0,18)||'Driver',color:COLORS.find(c=>!used.has(c)),bot,connected:true,ready:bot,points:0,wins:0,input:{steer:0,brake:false,boost:false},lastInput:-Infinity,position:0,car:null};
    this.players.set(id,player);return player;
  }
  removePlayer(id){if(this.phase!=='lobby')throw Error('Return to the lobby before removing drivers.');this.players.delete(id);}
  configure({track,laps,title}={}){
    if(this.phase!=='lobby')throw Error('Settings can only change in the lobby.');
    if(track)this.track=makeTrack(track);
    if([1,3,5].includes(laps))this.laps=laps;
    if(typeof title==='string')this.title=title.trim().slice(0,44)||'Grid Party Grand Prix';
  }
  placeCars(){
    [...this.players.values()].forEach((p,i)=>{const back=70+Math.floor(i/2)*62,s=this.track.length-back,lane=(i%2===0?-1:1)*27,t=this.track.at(s);
      p.car={x:t.x-Math.sin(t.angle)*lane,y:t.y+Math.cos(t.angle)*lane,angle:t.angle,speed:0,vx:0,vy:0,s,total:-back,lap:1,boost:100,boosting:false,offroad:false,finished:false,dnf:false,finishTime:0,lapStart:0,lastLap:0,bestLap:0,resetCooldown:0,wrongWay:false,stuck:0,lapCount:0};p.input={steer:0,brake:false,boost:false};p.lastInput=-Infinity;});
  }
  start(){
    if(this.phase!=='lobby')throw Error('A race is already in progress.');
    if(!this.players.size)throw Error('Add a driver or a few bots first.');
    if([...this.players.values()].some(p=>!p.bot&&(!p.connected||!p.ready)))throw Error('Every driver must be connected and ready.');
    this.raceId++;this.round++;this.phase='countdown';this.remaining=3;this.clock=0;this.limit=300;this.paused=false;this.finishOrder=[];this.lastResults=[];this.placeCars();
  }
  lobby(){this.phase='lobby';this.paused=false;this.clock=0;for(const p of this.players.values()){p.car=null;p.ready=p.bot;p.input={steer:0,brake:false,boost:false};}}
  input(id,data){const p=this.players.get(id);if(!p||p.bot)return;p.input={steer:clamp(Number.isFinite(data.steer)?data.steer:0,-1,1),brake:data.brake===true,boost:data.boost===true};p.lastInput=this.clock;}
  reset(id){const p=this.players.get(id),c=p?.car;if(!c||c.finished||c.resetCooldown>0||this.phase!=='racing')return false;
    const t=this.track.at(c.s);c.x=t.x;c.y=t.y;c.angle=t.angle;c.speed=0;c.vx=0;c.vy=0;c.resetCooldown=5;c.boost=Math.max(0,c.boost-25);c.stuck=0;return true;}
  botInput(p){const c=p.car,t=this.track.at(c.s+75+c.speed*.28),error=angleDiff(Math.atan2(t.y-c.y,t.x-c.x),c.angle),future=this.track.at(c.s+200),turn=Math.abs(angleDiff(future.angle,c.angle));
    return {steer:clamp(error*1.65,-1,1),brake:Math.abs(error)>1.1&&c.speed>120,boost:turn<.18&&Math.abs(error)<.15&&c.boost>35};}
  update(dt){
    if(this.paused)return;
    if(this.phase==='countdown'){this.remaining-=dt;if(this.remaining<=0){this.phase='racing';this.clock=0;}return;}
    if(this.phase!=='racing')return;
    this.clock+=dt;
    for(const p of this.players.values()){
      const c=p.car;if(!c||c.finished)continue;
      let input=p.bot?this.botInput(p):p.input;
      if(!p.bot&&(!p.connected||this.clock-p.lastInput>1))input={steer:0,brake:true,boost:false};
      c.resetCooldown=Math.max(0,c.resetCooldown-dt);
      const n=this.track.nearest(c.x,c.y);c.offroad=n.distance>this.track.width*.5-8;c.wrongWay=Math.cos(angleDiff(c.angle,n.angle))<-.3;
      c.boosting=input.boost&&c.boost>0&&!input.brake&&!c.offroad;
      c.boost=clamp(c.boost+(c.boosting?-36:12)*dt,0,100);
      const pad=[.25,.66].some(s=>Math.abs(n.s/this.track.length-s)<.009)&&!c.offroad;
      const max=c.offroad?95:c.boosting||pad?345:235;
      c.speed+=((input.brake?0:max)-c.speed)*Math.min(1,dt*(input.brake?4:1.5));
      c.angle+=input.steer*(1.55+Math.min(1,c.speed/140)*.85)*(input.brake?1.18:1)*dt;
      const traction=1-Math.exp(-dt*(input.brake?4:9));
      c.vx+=(Math.cos(c.angle)*c.speed-c.vx)*traction;c.vy+=(Math.sin(c.angle)*c.speed-c.vy)*traction;
      c.x+=c.vx*dt;c.y+=c.vy*dt;
      c.x=clamp(c.x,50,1550);c.y=clamp(c.y,50,950);
      const now=this.track.nearest(c.x,c.y);let delta=now.s-c.s;
      if(delta>this.track.length/2)delta-=this.track.length;if(delta<-this.track.length/2)delta+=this.track.length;
      // Reject discontinuous projections: a shortcut across a hairpin is not lap progress.
      if(Math.abs(delta)<Math.max(28,c.speed*dt*3))c.total+=delta;
      c.s=now.s;
      const completed=Math.max(0,Math.floor(c.total/this.track.length));
      if(completed>c.lapCount){c.lastLap=this.clock-c.lapStart;c.lapStart=this.clock;c.bestLap=c.bestLap?Math.min(c.bestLap,c.lastLap):c.lastLap;c.lapCount=completed;}
      c.lap=clamp(completed+1,1,this.laps);
      c.stuck=now.distance>this.track.width*.95?c.stuck+dt:0;
      if(c.stuck>2.5)this.reset(p.id);
      if(c.total>=this.laps*this.track.length){c.finished=true;c.finishTime=this.clock;c.boosting=false;this.finishOrder.push(p.id);if(this.finishOrder.length===1)this.limit=this.clock+30;}
    }
    const active=[...this.players.values()].filter(p=>p.car&&!p.car.finished);
    for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
      const a=active[i].car,b=active[j].car,dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
      if(d<30&&d>.01){const push=(30-d)/2,nx=dx/d,ny=dy/d;a.x-=nx*push;a.y-=ny*push;b.x+=nx*push;b.y+=ny*push;a.speed*=.98;b.speed*=.98;}
    }
    this.rank();
    if(!active.length||this.clock>Math.min(this.limit,300))this.finish();
  }
  rank(){const sorted=[...this.players.values()].sort((a,b)=>{
    if(a.car?.finished&&b.car?.finished)return a.car.finishTime-b.car.finishTime;
    if(a.car?.finished)return -1;if(b.car?.finished)return 1;return (b.car?.total||0)-(a.car?.total||0);
  });sorted.forEach((p,i)=>p.position=i+1);return sorted;}
  finish(){
    if(this.phase==='results')return;
    this.phase='results';this.paused=false;
    this.lastResults=this.rank().map((p,i)=>{const pts=p.car.finished?POINTS[i]:0;p.points+=pts;if(i===0&&p.car.finished)p.wins++;p.car.dnf=!p.car.finished;p.car.boosting=false;
      return {id:p.id,name:p.name,color:p.color,bot:p.bot,position:i+1,time:p.car.finishTime,bestLap:p.car.bestLap,dnf:!p.car.finished,earned:pts,points:p.points};});
    this.onFinish(this);
  }
  resetChampionship(){if(this.phase!=='lobby')throw Error('Return to the lobby first.');for(const p of this.players.values()){p.points=0;p.wins=0;}this.round=0;}
  state(){return {phase:this.phase,paused:this.paused,track:this.track.id,laps:this.laps,title:this.title,clock:this.clock,remaining:this.remaining,raceId:this.raceId,round:this.round,results:this.lastResults,
    timeLeft:Math.max(0,Math.min(this.limit,300)-this.clock),players:[...this.players.values()].map(({id,name,color,bot,connected,ready,points,wins,position,car})=>({id,name,color,bot,connected,ready,points,wins,position,car:car?{x:car.x,y:car.y,angle:car.angle,speed:car.speed,lap:car.lap,boost:car.boost,boosting:car.boosting,offroad:car.offroad,finished:car.finished,dnf:car.dnf,finishTime:car.finishTime,lastLap:car.lastLap,bestLap:car.bestLap,wrongWay:car.wrongWay,resetCooldown:car.resetCooldown}:null}))};}
}
