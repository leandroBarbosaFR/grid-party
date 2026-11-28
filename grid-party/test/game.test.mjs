import test from 'node:test';
import assert from 'node:assert/strict';
import {RaceGame} from '../game.mjs';
import {makeTrack,TRACKS} from '../public/shared/tracks.mjs';
const advance=(g,seconds)=>{for(let i=0;i<Math.ceil(seconds*60);i++)g.update(1/60);};
test('a full grid completes every track with legal lap progress and deterministic scoring',()=>{
  for(const track of TRACKS){const g=new RaceGame();g.configure({track:track.id,laps:3});for(let i=0;i<8;i++)g.addPlayer({id:String(i),name:`Bot ${i}`,bot:true});g.start();for(let i=0;i<60*150&&g.phase!=='results';i++)g.update(1/60);
    assert.equal(g.phase,'results',track.id);assert.equal(g.lastResults.length,8);assert.ok(g.lastResults.every(r=>!r.dnf&&r.time>25&&r.time<150),track.id);assert.deepEqual(g.lastResults.map(r=>r.earned),[15,12,10,8,6,4,2,1]);assert.equal(new Set(g.lastResults.map(r=>r.id)).size,8);
    const points=[...g.players.values()].map(p=>p.points);g.finish();assert.deepEqual([...g.players.values()].map(p=>p.points),points,'scoring happens once');
    g.lobby();assert.equal(g.round,1);g.start();assert.equal(g.limit,300,'new race gets a fresh time limit');
  }
});
test('ready, capacity, settings and lobby transitions are enforced',()=>{
  const g=new RaceGame(),p=g.addPlayer({id:'human',name:'Human'});assert.throws(()=>g.start(),/ready/);p.ready=true;g.start();assert.throws(()=>g.addPlayer({id:'late',name:'Late'}),/started/);assert.throws(()=>g.configure({laps:5}),/lobby/);assert.throws(()=>g.removePlayer('human'),/lobby/);g.lobby();assert.equal(p.ready,false);
  for(let i=0;i<7;i++)g.addPlayer({id:String(i),name:`Bot ${i}`,bot:true});assert.throws(()=>g.addPlayer({id:'ninth',name:'Ninth'}),/full/);assert.equal(new Set([...g.players.values()].map(p=>p.color)).size,8);
});
test('pause freezes simulation; stale or disconnected input brakes a car',()=>{
  const g=new RaceGame(),p=g.addPlayer({id:'p',name:'P'});p.ready=true;g.start();advance(g,3.1);g.input('p',{steer:0,boost:true});advance(g,.4);assert.ok(p.car.speed>50);const before={...p.car};g.paused=true;advance(g,1);assert.equal(p.car.x,before.x);assert.equal(p.car.boost,before.boost);g.paused=false;advance(g,2);assert.ok(p.car.speed<45);assert.equal(p.car.boosting,false);
});
test('invalid controls are bounded, and recovery cannot move progress forward',()=>{
  const g=new RaceGame(),p=g.addPlayer({id:'p',name:'P'});p.ready=true;g.start();advance(g,3.1);g.input('p',{steer:Infinity,brake:'true',boost:1});assert.deepEqual(p.input,{steer:0,brake:false,boost:false});g.input('p',{steer:999,brake:true});assert.equal(p.input.steer,1);const total=p.car.total;assert.equal(g.reset('p'),true);assert.equal(p.car.total,total);assert.equal(g.reset('p'),false);
});
test('unattended races end without awarding points to non-finishers',()=>{
  const g=new RaceGame(),p=g.addPlayer({id:'p',name:'P'});p.ready=true;g.start();advance(g,305);assert.equal(g.phase,'results');assert.equal(g.lastResults[0].dnf,true);assert.equal(g.lastResults[0].earned,0);
});
test('tracks form continuous closed circuits and projections stay accurate',()=>{
  for(const spec of TRACKS){const t=makeTrack(spec.id);assert.ok(t.length>2000);for(let s=0;s<t.length;s+=71){const p=t.at(s),n=t.nearest(p.x,p.y);assert.ok(n.distance<.001);assert.ok(Math.abs(n.s-s)<.001);}assert.deepEqual(t.at(0),t.at(t.length));}
});
