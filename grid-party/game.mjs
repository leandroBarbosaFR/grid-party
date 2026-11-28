import {makeTrack,COLORS,clamp,SEGMENT,MAX_SPEED,ELIMINATION_GAP,seeded} from './public/shared/tracks.mjs';
export const MAX_PLAYERS=8;
export const DISTANCES=[1,2,3];   // race length in km (1 km = one run of the course)
const POINTS=[15,12,10,8,6,4,2,1];
const BOOST_SPEED=MAX_SPEED*1.2,OFFROAD_SPEED=MAX_SPEED*.42,HIT_SPEED=MAX_SPEED*.5;
const STEER=2.4,CENTRIFUGAL=.3,CAR_W=.13,EDGE=1.6;

// Race format
// HEAT: everyone races to the finish line. The camera follows the leader; fall too far behind and you drop off the screen: OUT.
//       When the leader crosses the line, every car still on screen qualifies.
// FINAL: if 2+ drivers qualified (and somebody was knocked out), they race again. First across the line wins.
export class RaceGame {
  constructor({onFinish=()=>{}}={}){
    this.players=new Map();this.track=makeTrack();this.laps=1;this.phase='lobby';this.raceId=0;this.clock=0;this.remaining=0;this.paused=false;this.onFinish=onFinish;
    this.title='Saturday Night Grand Prix';this.limit=300;this.round=0;this.lastResults=[];this.stage='heat';this.finalists=[];this.heatOrder=[];this.decided=false;this.outOrder=[];this.rand=seeded(1);
  }
  addPlayer({id,name,bot=false}){
    if(this.players.has(id))return this.players.get(id);
    if(this.phase!=='lobby')throw Error('The race has started. Join the next grid.');
    if(this.players.size>=MAX_PLAYERS)throw Error('The grid is full. The host can remove a bot to make room.');
    const used=new Set([...this.players.values()].map(p=>p.color));
    let h=0;for(const ch of String(id))h=(h*31+ch.charCodeAt(0))>>>0;
    const player={id,name:String(name||'Driver').trim().slice(0,18)||'Driver',color:COLORS.find(c=>!used.has(c)),bot,connected:true,ready:bot,points:0,wins:0,
      input:{steer:0,brake:false,boost:false},lastInput:-Infinity,position:0,car:null,skill:.55+(h%1000)/1000*.4,lane:((h>>10)%100)/100*1.2-.6};
    this.players.set(id,player);return player;
  }
  removePlayer(id){if(this.phase!=='lobby')throw Error('Return to the lobby before removing drivers.');this.players.delete(id);this.finalists=this.finalists.filter(f=>f!==id);}
  configure({track,laps,title}={}){
    if(this.phase!=='lobby')throw Error('Settings can only change in the lobby.');
    if(track){this.track=makeTrack(track);this.finalists=[];}
    if(DISTANCES.includes(laps)){this.laps=laps;this.finalists=[];}
    if(typeof title==='string')this.title=title.trim().slice(0,44)||'Grid Party Grand Prix';
  }
  get distance(){return this.laps*this.track.length;}
  participants(){return [...this.players.values()].filter(p=>p.car);}
  placeCars(list){
    for(const p of this.players.values()){p.car=null;p.input={steer:0,brake:false,boost:false};p.lastInput=-Infinity;}
    list.forEach((p,i)=>{const row=Math.floor(i/2),total=-150-row*260;
      p.car={total,x:i%2?.38:-.38,speed:0,boost:100,boosting:false,padTimer:0,hitTimer:0,hitType:null,hitDir:1,hits:0,offroad:false,finished:false,out:false,outAt:0,finishTime:0,lap:1,danger:0,botTarget:p.lane,botTimer:0};});
  }
  start(){
    if(this.phase==='results'&&this.finalists.length)this.phase='lobby';
    if(this.phase!=='lobby')throw Error('A race is already in progress.');
    let list;
    if(this.finalists.length){
      list=this.finalists.map(id=>this.players.get(id)).filter(Boolean);
      if(list.length<2){this.finalists=[];return this.start();}
      if(list.some(p=>!p.bot&&!p.connected))throw Error('Every finalist must be connected.');
      this.stage='final';
    }else{
      if(!this.players.size)throw Error('Add a driver or a few bots first.');
      if([...this.players.values()].some(p=>!p.bot&&(!p.connected||!p.ready)))throw Error('Every driver must be connected and ready.');
      list=[...this.players.values()];this.stage='heat';this.heatOrder=[];
    }
    this.raceId++;if(this.stage==='heat')this.round++;this.rand=seeded(this.raceId*7919+11);
    this.phase='countdown';this.remaining=3;this.clock=0;this.limit=300;this.paused=false;this.lastResults=[];this.outOrder=[];this.decided=false;this.placeCars(list);
  }
  lobby(){this.phase='lobby';this.paused=false;this.clock=0;this.finalists=[];for(const p of this.players.values()){p.car=null;p.ready=p.bot;p.input={steer:0,brake:false,boost:false};}}
  input(id,data){const p=this.players.get(id);if(!p||p.bot)return;p.input={steer:clamp(Number.isFinite(data.steer)?data.steer:0,-1,1),brake:data.brake===true,boost:data.boost===true};p.lastInput=this.clock;}
  reset(){return false;}
  // Obstacles between two positions along the road (handles the loop wrapping back to 0).
  crossing(list,from,to){const L=this.track.length,a=this.track.wrap(from),b=a+(to-from);return list.filter(o=>(o.z>a&&o.z<=b)||(o.z+L>a&&o.z+L<=b));}
  ahead(list,from,dist){return this.crossing(list,from,from+dist);}
  botInput(p){
    const c=p.car,seg=this.track.segmentAt(c.total),pct=c.speed/MAX_SPEED,look=450+c.speed*(.45+.6*p.skill);
    c.botTimer-=1/60;
    if(c.botTimer<=0){
      c.botTimer=.12+(1-p.skill)*.35;
      // Sometimes a weaker bot simply doesn't see the obstacle coming.
      const blind=this.rand()>.55+p.skill*.45;
      const threats=blind?[]:this.ahead(this.track.obstacles,c.total,look);
      let best=null,bestCost=Infinity;
      for(let cand=-.85;cand<=.851;cand+=.05){
        if(threats.some(o=>Math.abs(o.x-cand)<o.w/2+CAR_W+.07))continue;
        const cost=Math.abs(cand-c.x)+.25*Math.abs(cand-p.lane);
        if(cost<bestCost){bestCost=cost;best=cand;}
      }
      c.botBlocked=best===null;c.botTarget=best??c.x;
    }
    const rate=STEER*Math.min(1,.35+pct),comp=pct*pct*seg.curve*CENTRIFUGAL/rate;
    const clearAhead=!this.ahead(this.track.obstacles,c.total,look*1.6).some(o=>Math.abs(o.x-c.x)<o.w/2+CAR_W+.1);
    return {steer:clamp((c.botTarget-c.x)*5+comp,-1,1),brake:c.botBlocked||(Math.abs(seg.curve)>4.5&&pct>.95&&p.skill<.7),boost:c.boost>40&&Math.abs(seg.curve)<2.5&&clearAhead&&c.hitTimer<=0};
  }
  leaderTotal(){let m=-Infinity;for(const p of this.participants())if(!p.car.out)m=Math.max(m,p.car.total);return m;}
  update(dt){
    if(this.paused)return;
    if(this.phase==='countdown'){this.remaining-=dt;if(this.remaining<=0){this.phase='racing';this.clock=0;}return;}
    if(this.phase!=='racing')return;
    this.clock+=dt;
    const racers=this.participants(),active=racers.filter(p=>!p.car.out&&!p.car.finished);
    let crossed=false;
    for(const p of active){
      const c=p.car,seg=this.track.segmentAt(c.total);
      let input=p.bot?this.botInput(p):p.input;
      if(!p.bot&&(!p.connected||this.clock-p.lastInput>1))input={steer:0,brake:true,boost:false,stop:true};
      c.hitTimer=Math.max(0,c.hitTimer-dt);c.padTimer=Math.max(0,c.padTimer-dt);
      const hit=c.hitTimer>0;
      c.offroad=Math.abs(c.x)>1;
      c.boosting=input.boost&&c.boost>0&&!input.brake&&!c.offroad&&!hit;
      c.boost=clamp(c.boost+(c.boosting?-38:11)*dt,0,100);
      let max=c.offroad?OFFROAD_SPEED:(c.boosting||c.padTimer>0)?BOOST_SPEED:MAX_SPEED;
      if(hit)max=Math.min(max,HIT_SPEED);else max*=1+.1*c.danger; // a little catch-up help for drivers near the bottom of the screen
      const target=input.stop?0:input.brake?max*.35:max,rate=input.brake?3:c.speed<target?1.25:2.2;
      c.speed+=(target-c.speed)*Math.min(1,dt*rate);
      const pct=c.speed/MAX_SPEED;
      c.x+=input.steer*STEER*Math.min(1,.35+pct)*dt*(hit?.15:1);
      c.x-=pct*pct*seg.curve*CENTRIFUGAL*dt;
      if(hit)c.x+=c.hitDir*.35*dt;
      if(Math.abs(c.x)>EDGE){c.x=Math.sign(c.x)*EDGE;c.speed*=.97;}
      const prev=c.total;c.total+=c.speed*dt;
      for(const o of this.crossing(this.track.obstacles,prev,c.total)){
        if(Math.abs(o.x-c.x)<o.w/2+CAR_W){
          c.speed=Math.min(c.speed,o.type==='barrier'?MAX_SPEED*.35:MAX_SPEED*.45);c.hitTimer=o.type==='barrier'?.8:.6;c.hitType=o.type;c.hitDir=Math.sign(c.x-o.x)||1;c.x+=c.hitDir*.06;c.hits++;c.boosting=false;
        }
      }
      for(const pad of this.crossing(this.track.pads,prev,c.total))if(Math.abs(pad.x-c.x)<pad.w/2+CAR_W*.5)c.padTimer=1.3;
      c.lap=clamp(Math.floor(Math.max(0,c.total)/this.track.length)+1,1,this.laps);
      if(c.total>=this.distance){c.finished=true;c.finishTime=this.clock;c.boosting=false;crossed=true;}
    }
    // Cars bump into each other instead of driving through.
    for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
      const a=active[i].car,b=active[j].car,dz=b.total-a.total,dx=b.x-a.x;
      if(Math.abs(dz)<300&&Math.abs(dx)<CAR_W*2){const push=(CAR_W*2-Math.abs(dx))/2,s=Math.sign(dx)||1;a.x-=s*push;b.x+=s*push;const rear=dz>0?a:b;rear.speed*=.995;}
    }
    // The camera follows the leader. Anyone too far behind falls off the bottom of the screen.
    const leader=this.leaderTotal();
    for(const p of active){const c=p.car;if(c.finished)continue;const gap=leader-c.total;
      c.danger=clamp((gap-ELIMINATION_GAP*.55)/(ELIMINATION_GAP*.45),0,1);
      if(gap>ELIMINATION_GAP&&racers.filter(r=>!r.car.out).length>1){c.out=true;c.outAt=this.clock;c.speed=0;c.boosting=false;c.danger=1;this.outOrder.push(p.id);}
    }
    this.rank();
    const alive=racers.filter(p=>!p.car.out);
    if(crossed||(racers.length>1&&alive.length<=1)||this.clock>this.limit)this.finish();
  }
  rank(){
    const racers=this.participants();
    const sorted=racers.sort((a,b)=>{
      const A=a.car,B=b.car;
      if(A.finished!==B.finished)return A.finished?-1:1;
      if(A.finished&&B.finished)return A.finishTime-B.finishTime;
      if(A.out!==B.out)return A.out?1:-1;
      if(A.out&&B.out)return B.outAt-A.outAt;
      return B.total-A.total;
    });
    // Drivers knocked out in the heat watch the final; they keep their heat order after the finalists.
    const watching=this.heatOrder.filter(id=>!sorted.some(p=>p.id===id)).map(id=>this.players.get(id)).filter(Boolean);
    const all=[...sorted,...watching];all.forEach((p,i)=>p.position=i+1);return all;
  }
  finish(){
    if(this.phase==='results')return;
    this.phase='results';this.paused=false;
    const order=this.rank(),racers=this.participants(),survivors=racers.filter(p=>!p.car.out);
    let qualifiers=[];
    if(this.stage==='heat'){
      this.heatOrder=order.map(p=>p.id);
      if(survivors.length>=2&&survivors.length<racers.length)qualifiers=survivors.map(p=>p.id);
    }
    this.finalists=qualifiers;this.decided=!qualifiers.length;
    this.lastResults=order.map((p,i)=>{
      const raced=Boolean(p.car),earned=this.decided?POINTS[i]||0:0;
      p.points+=earned;if(this.decided&&i===0)p.wins++;
      if(p.car){p.car.dnf=p.car.out;p.car.boosting=false;}
      return {id:p.id,name:p.name,color:p.color,bot:p.bot,position:i+1,time:p.car?.finished?p.car.finishTime:0,hits:p.car?.hits||0,dnf:raced?p.car.out:true,out:raced?p.car.out:true,
        qualified:qualifiers.includes(p.id),raced,earned,points:p.points,bestLap:0};
    });
    this.onFinish(this);
  }
  resetChampionship(){if(this.phase!=='lobby')throw Error('Return to the lobby first.');for(const p of this.players.values()){p.points=0;p.wins=0;}this.round=0;}
  state(){
    return {phase:this.phase,paused:this.paused,track:this.track.id,laps:this.laps,title:this.title,clock:this.clock,remaining:this.remaining,raceId:this.raceId,round:this.round,results:this.lastResults,
      stage:this.stage,finalists:this.finalists,decided:this.decided,distance:this.distance,leader:this.phase==='lobby'?0:this.leaderTotal(),
      timeLeft:Math.max(0,this.limit-this.clock),
      players:[...this.players.values()].map(({id,name,color,bot,connected,ready,points,wins,position,car})=>({id,name,color,bot,connected,ready,points,wins,position,
        car:car?{total:car.total,x:car.x,speed:car.speed,lap:car.lap,boost:car.boost,boosting:car.boosting,offroad:car.offroad,finished:car.finished,dnf:car.dnf,out:car.out,finishTime:car.finishTime,
          hit:car.hitTimer>0,hitType:car.hitType,hitDir:car.hitDir,hits:car.hits,danger:car.danger,pad:car.padTimer>0,progress:clamp(car.total/this.distance,0,1)}:null}))};
  }
}
