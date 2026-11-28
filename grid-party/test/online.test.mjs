import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {io} from 'socket.io-client';
const delay=ms=>new Promise(r=>setTimeout(r,ms));

async function startServer(t,env){
  const port=35000+process.pid%3000+Math.floor(Math.random()*500),url=`http://localhost:${port}`;
  const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),...env},stdio:['ignore','pipe','pipe']});
  let output='';child.stdout.on('data',c=>output+=c);child.stderr.on('data',c=>output+=c);
  const clients=[];
  t.after(async()=>{clients.forEach(s=>s.disconnect());child.kill('SIGTERM');if(child.exitCode===null)await Promise.race([once(child,'exit'),delay(1000)]);});
  let meta;for(let i=0;i<60;i++){try{meta=await(await fetch(url+'/api/info')).json();break;}catch{await delay(50);}}
  assert.ok(meta,output);
  const connect=async()=>{const c=io(url,{transports:['websocket'],forceNew:true,reconnection:false});clients.push(c);await once(c,'connect');return c;};
  const emit=(s,event,data)=>new Promise((resolve,reject)=>s.timeout(2000).emit(event,data,(e,r)=>e?reject(e):resolve(r)));
  return {url,meta,connect,emit,output:()=>output};
}

test('drivers must enter a unique name before joining',{timeout:15000},async t=>{
  const {meta,connect,emit}=await startServer(t,{});
  const a=await connect(),b=await connect(),c=await connect();
  assert.equal((await emit(a,'join',{room:meta.room})).ok,false,'missing name is refused');
  assert.equal((await emit(a,'join',{room:meta.room,name:'   '})).ok,false,'blank name is refused');
  const ok=await emit(a,'join',{room:meta.room,name:'  Leo   Barbosa  '});
  assert.equal(ok.ok,true);
  const dup=await emit(b,'join',{room:meta.room,name:'leo barbosa'});
  assert.equal(dup.ok,false,'duplicate name is refused');
  assert.match(dup.error,/already on the grid/);
  assert.equal((await emit(c,'join',{room:meta.room,name:'Marie'})).ok,true);
  let state;c.on('state',s=>state=s);await delay(200);
  assert.deepEqual(state.players.map(p=>p.name).sort(),['Leo Barbosa','Marie']);
  // reconnecting with a resume token keeps the original name, no name needed
  const again=await connect();
  assert.equal((await emit(again,'join',{room:meta.room,resumeToken:ok.resumeToken})).ok,true);
});

test('online mode uses the public URL and a host key',{timeout:15000},async t=>{
  const {url,meta,output}=await startServer(t,{PUBLIC_URL:'https://grid-party.example.com/',HOST_KEY:'secret-key-123'});
  assert.equal(meta.online,true);
  assert.deepEqual(meta.urls,['https://grid-party.example.com']);
  assert.equal((await fetch(url+'/api/host',{method:'POST'})).status,403,'no key, no host');
  assert.equal((await fetch(url+'/api/host',{method:'POST',headers:{'x-host-key':'wrong'}})).status,403);
  const ok=await fetch(url+'/api/host',{method:'POST',headers:{'x-host-key':'secret-key-123'}});
  assert.equal(ok.status,200);assert.ok((await ok.json()).hostToken);
  const qr=await fetch(url+'/api/qr?base='+encodeURIComponent('https://grid-party.example.com'));
  assert.equal(qr.status,200);
  assert.equal((await fetch(url+'/api/qr?base='+encodeURIComponent('http://169.254.100.6:3000'))).status,400,'LAN addresses are not offered online');
  await delay(100);
  assert.match(output(),/Host panel: https:\/\/grid-party\.example\.com\/host\?key=secret-key-123/);
});
