import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {io} from 'socket.io-client';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('eight controllers, host permissions, ready gate, reconnect, pause, QR and late-join behavior',{timeout:20000},async t=>{
  const port=32000+process.pid%3000,url=`http://localhost:${port}`;
  const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
  let output='';child.stdout.on('data',c=>output+=c);child.stderr.on('data',c=>output+=c);
  const clients=[];t.after(async()=>{clients.forEach(s=>s.disconnect());child.kill('SIGTERM');if(child.exitCode===null)await Promise.race([once(child,'exit'),delay(1000)]);});
  let meta;for(let i=0;i<50;i++){try{meta=await(await fetch(url+'/api/info')).json();break;}catch{await delay(50);}}
  assert.ok(meta,output);
  const denied=await fetch(url+'/api/host',{method:'POST',headers:{origin:'https://unrelated.example'}});assert.equal(denied.status,403);
  const key=await(await fetch(url+'/api/host',{method:'POST'})).json();assert.ok(key.hostToken);
  const qr=await fetch(url+'/api/qr?base='+encodeURIComponent(url));assert.equal(qr.status,200);assert.match(await qr.text(),/<svg/);
  assert.equal((await fetch(url+'/api/qr?base=https://external.example')).status,400);
  for(const route of ['/','/play','/display','/app.mjs','/render.mjs','/shared/tracks.mjs','/style.css'])assert.equal((await fetch(url+route)).status,200,route);
  const connect=async auth=>{const c=io(url,{auth,transports:['websocket'],forceNew:true,reconnection:false});clients.push(c);await Promise.race([once(c,'connect'),delay(3000).then(()=>{throw Error('Socket connection timed out');})]);return c;};
  const emit=(s,event,data)=>new Promise((resolve,reject)=>s.timeout(2000).emit(event,data,(e,r)=>e?reject(e):resolve(r)));
  const host=await connect({hostToken:key.hostToken}),spectator=await connect({});let latest;
  spectator.on('state',s=>latest=s);
  assert.equal((await emit(spectator,'host',{action:'bots'})).ok,false,'spectators cannot control the host');
  assert.equal((await emit(spectator,'join',{room:'BAD',name:'Bad'})).ok,false);
  const players=[];
  for(let i=0;i<8;i++){const c=await connect({}),joined=await emit(c,'join',{name:'Driver '+i,room:meta.room});assert.equal(joined.ok,true);players.push({socket:c,...joined});}
  assert.equal((await emit(spectator,'join',{name:'Ninth',room:meta.room})).ok,false);
  assert.equal((await emit(host,'host',{action:'start'})).ok,false,'all eight drivers must be ready');
  for(const p of players)assert.equal((await emit(p.socket,'ready',{ready:true})).ok,true);
  assert.equal((await emit(host,'host',{action:'start'})).ok,true);
  assert.equal((await emit(spectator,'join',{name:'Late',room:meta.room})).ok,false);
  const old=players[0];old.socket.disconnect();await delay(80);
  const reconnected=await connect({}),resumed=await emit(reconnected,'join',{room:meta.room,resumeToken:old.resumeToken});assert.equal(resumed.playerId,old.playerId,'a reconnect reclaims its own car');
  await delay(3200);reconnected.emit('input',{steer:.5,boost:true});await delay(150);assert.equal(latest.phase,'racing');assert.equal(latest.players.length,8);assert.ok(latest.players.find(p=>p.id===old.playerId).car.speed>0);
  assert.equal((await emit(host,'host',{action:'pause'})).ok,true);await delay(80);const pausedAt=latest.clock;await delay(120);assert.equal(latest.clock,pausedAt,'pause applies to the server clock');
  assert.equal((await emit(host,'host',{action:'lobby'})).ok,true);await delay(70);assert.equal(latest.phase,'lobby');assert.ok(latest.players.every(p=>!p.ready));
  assert.equal((await emit(host,'host',{action:'kick',id:old.playerId})).ok,true);
  const other=await connect({}),fresh=await emit(other,'join',{room:meta.room,resumeToken:old.resumeToken,name:'New driver'});assert.notEqual(fresh.playerId,old.playerId,'removed tokens cannot reclaim removed cars');
});
