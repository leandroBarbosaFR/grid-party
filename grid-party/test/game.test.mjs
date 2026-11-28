import test from 'node:test';
import assert from 'node:assert/strict';
import {RaceGame} from '../game.mjs';
import {makeTrack,TRACKS,SEGMENT,MAX_SPEED,ELIMINATION_GAP} from '../public/shared/tracks.mjs';
const advance=(g,seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++)g.update(1/60);};
const runToEnd=g=>{for(let i=0;i<60*320&&g.phase!=='results';i++)g.update(1/60);};
const human=(g,id)=>{const p=g.addPlayer({id,name:id});p.ready=true;return p;};
// Keep a human driving: no steering, no boost, never stale.
const drive=(g,ids,seconds,input={steer:0})=>{for(let i=0;i<Math.ceil(seconds*60);i++){for(const id of ids)g.input(id,input);g.update(1/60);}};

test('tracks are closed loops with obstacles that never block the whole road',()=>{
  for(const spec of TRACKS){
    const t=makeTrack(spec.id);
    assert.ok(t.count>400,'a course is long enough for ~40 seconds of racing');
    assert.equal(t.length,t.count*SEGMENT);
    assert.ok(Math.abs(t.segments.at(-1).y2)<1,'the road returns to its starting height');
    assert.ok(t.obstacles.length>=20,spec.id);
    assert.ok(t.obstacles.every(o=>o.index>=45),'the start straight is clear');
    const rows=new Map();for(const o of t.obstacles){if(!rows.has(o.index))rows.set(o.index,[]);rows.get(o.index).push(o);}
    for(const row of rows.values()){
      // Find the widest gap across the road; a car (0.26 wide) must always fit.
      const spans=row.map(o=>[o.x-o.w/2,o.x+o.w/2]).sort((a,b)=>a[0]-b[0]);let edge=-1,widest=0;
      for(const [a,b] of spans){widest=Math.max(widest,a-edge);edge=Math.max(edge,b);}widest=Math.max(widest,1-edge);
      assert.ok(widest>=.6,`${spec.id} row ${row[0].index} leaves a gap`);
    }
    assert.equal(t.map.length>20,true);assert.deepEqual(makeTrack(spec.id).obstacles,t.obstacles,'tracks are deterministic');
  }
});

test('a heat ends at the line; survivors qualify for a final; points come after the final',()=>{
  let sawFinal=false;
  for(const track of TRACKS){
    const g=new RaceGame();g.configure({track:track.id,laps:1});
    for(let i=0;i<8;i++)g.addPlayer({id:`${track.id}-bot${i}`,name:`Bot ${i}`,bot:true});
    g.start();assert.equal(g.stage,'heat');runToEnd(g);
    assert.equal(g.phase,'results',track.id);
    assert.ok(g.clock>20&&g.clock<90,`${track.id} heat lasted ${g.clock}`);
    const out=g.lastResults.filter(r=>r.out),alive=g.lastResults.filter(r=>!r.out);
    assert.ok(alive.length>=1);
    if(g.finalists.length){
      sawFinal=true;
      assert.deepEqual([...g.finalists].sort(),alive.map(r=>r.id).sort(),'every car still on screen qualifies');
      assert.ok(out.length>=1);assert.equal(g.decided,false);assert.ok(g.lastResults.every(r=>r.earned===0),'no points for a heat that leads to a final');
      g.start();assert.equal(g.stage,'final');assert.equal(g.participants().length,g.finalists.length);
      runToEnd(g);assert.equal(g.phase,'results');assert.equal(g.decided,true);
      const ids=g.lastResults.map(r=>r.id);assert.equal(new Set(ids).size,8,'everyone is ranked');
      const finalistsFirst=g.lastResults.slice(0,alive.length).every(r=>r.raced);assert.ok(finalistsFirst,'finalists rank above knocked-out drivers');
      assert.deepEqual(g.lastResults.map(r=>r.earned),[15,12,10,8,6,4,2,1]);
      assert.equal(g.finalists.length,0);
    }else{
      assert.equal(g.decided,true);assert.deepEqual(g.lastResults.map(r=>r.earned),[15,12,10,8,6,4,2,1]);
    }
    const points=[...g.players.values()].map(p=>p.points);g.finish();assert.deepEqual([...g.players.values()].map(p=>p.points),points,'scoring happens once');
  }
  assert.ok(sawFinal,'at least one track produced a final');
});

test('hitting an obstacle slows the car down',()=>{
  const g=new RaceGame(),p=human(g,'p');g.start();advance(g,3.1);
  const c=p.car,o=g.track.obstacles[0];
  // Put the car just before the first obstacle, right in its path, at full speed.
  c.total=o.z-30;c.x=o.x;c.speed=MAX_SPEED;g.input('p',{steer:0});g.update(1/60);
  assert.equal(c.hits,1);assert.ok(c.hitTimer>0);assert.ok(c.speed<MAX_SPEED*.5);
  // Same spot, but dodging to the side: no hit.
  c.total=o.z-30;c.x=o.x+o.w/2+.4;c.speed=MAX_SPEED;c.hitTimer=0;g.input('p',{steer:0});g.update(1/60);
  assert.equal(c.hits,1);
});

test('a driver who falls too far behind the leader drops off the screen and is out',()=>{
  const g=new RaceGame(),a=human(g,'a'),b=human(g,'b'),c=human(g,'c');g.start();advance(g,3.1);
  drive(g,['a','b','c'],1);
  b.car.total=a.car.total-ELIMINATION_GAP-50;drive(g,['a','b','c'],1/60);
  assert.equal(b.car.out,true);assert.equal(a.car.out,false);
  assert.equal(g.phase,'racing','two drivers are still on screen');
  c.car.total=a.car.total-ELIMINATION_GAP-50;drive(g,['a','b','c'],1/60);
  assert.equal(g.phase,'results','the last driver on screen ends the heat');
  assert.equal(g.lastResults[0].id,'a');assert.deepEqual(g.lastResults.map(r=>r.id),['a','c','b'],'later knock-outs rank higher');
  assert.equal(g.decided,true,'one survivor: no final needed');
});

test('ready, capacity, settings and lobby transitions are enforced',()=>{
  const g=new RaceGame(),p=g.addPlayer({id:'human',name:'Human'});assert.throws(()=>g.start(),/ready/);p.ready=true;g.start();
  assert.throws(()=>g.addPlayer({id:'late',name:'Late'}),/started/);assert.throws(()=>g.configure({laps:2}),/lobby/);assert.throws(()=>g.removePlayer('human'),/lobby/);
  g.lobby();assert.equal(p.ready,false);g.configure({laps:3});assert.equal(g.laps,3);g.configure({laps:5});assert.equal(g.laps,3,'only 1, 2 or 3 km');
  for(let i=0;i<7;i++)g.addPlayer({id:String(i),name:`Bot ${i}`,bot:true});assert.throws(()=>g.addPlayer({id:'ninth',name:'Ninth'}),/full/);
  assert.equal(new Set([...g.players.values()].map(p=>p.color)).size,8);
});

test('pause freezes the race; stale or disconnected input brakes the car',()=>{
  const g=new RaceGame(),p=human(g,'p');g.start();advance(g,3.1);drive(g,['p'],1,{steer:0,boost:true});assert.ok(p.car.speed>800);
  const before={...p.car};g.paused=true;advance(g,1);assert.equal(p.car.total,before.total);assert.equal(p.car.boost,before.boost);g.paused=false;
  advance(g,3);assert.ok(p.car.speed<MAX_SPEED*.4);assert.equal(p.car.boosting,false);
});

test('invalid controls are bounded',()=>{
  const g=new RaceGame(),p=human(g,'p');g.start();advance(g,3.1);
  g.input('p',{steer:Infinity,brake:'true',boost:1});assert.deepEqual(p.input,{steer:0,brake:false,boost:false});
  g.input('p',{steer:999,brake:true});assert.equal(p.input.steer,1);
  drive(g,['p'],5,{steer:1});assert.ok(Math.abs(p.car.x)<=1.6,'cars cannot leave the world');
});

test('unattended races end without awarding points to drivers who never crossed',()=>{
  const g=new RaceGame(),p=human(g,'p');g.start();advance(g,305);assert.equal(g.phase,'results');assert.equal(g.lastResults[0].time,0);
});
