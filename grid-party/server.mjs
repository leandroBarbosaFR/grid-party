import http from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import crypto from 'node:crypto';
import {Server} from 'socket.io';
import QRCode from 'qrcode';
import {RaceGame,MAX_PLAYERS} from './game.mjs';
const ROOT=path.dirname(fileURLToPath(import.meta.url)),PUBLIC=path.join(ROOT,'public');
const cliPortIndex=process.argv.indexOf('--port');
const port=Number(cliPortIndex>=0?process.argv[cliPortIndex+1]:process.env.PORT||3000),preview=process.argv.includes('--preview');
const hostToken=crypto.randomBytes(32).toString('hex'),room=crypto.randomBytes(3).toString('hex').slice(0,5).toUpperCase();
const resumes=new Map(),playersSockets=new Map(),qrCache=new Map();
let history=[];try{history=JSON.parse(await readFile(path.join(ROOT,'data/races.json'),'utf8')).slice(-30);}catch{}
const localIPs=()=>{try{return Object.values(os.networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal).map(n=>n.address);}catch{return [];}};
// Online mode: when the game runs on a public host (Render, Railway, Fly…), phones join through the public HTTPS address instead of a LAN IP.
const publicUrl=(process.env.PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||(process.env.RAILWAY_PUBLIC_DOMAIN&&`https://${process.env.RAILWAY_PUBLIC_DOMAIN}`)||(process.env.FLY_APP_NAME&&`https://${process.env.FLY_APP_NAME}.fly.dev`)||'').replace(/\/+$/,'');
const online=Boolean(publicUrl);
// The host panel is protected by a key in online mode. Set HOST_KEY yourself, or one is generated and printed in the server logs.
const hostKey=process.env.HOST_KEY||(online?crypto.randomBytes(9).toString('base64url'):'');
const validHostKey=key=>{if(!hostKey||typeof key!=='string')return false;const a=Buffer.from(key),b=Buffer.from(hostKey);return a.length===b.length&&crypto.timingSafeEqual(a,b);};
const bases=()=>online?[publicUrl]:localIPs().map(ip=>`http://${ip}:${port}`);
const info=()=>({room,port,urls:bases(),maxPlayers:MAX_PLAYERS,records:history,preview,online});
const isLocal=req=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const sameOrigin=req=>!req.headers.origin||req.headers.origin===`http://${req.headers.host}`||req.headers.origin===`https://${req.headers.host}`;
const send=(res,status,data,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});res.end(type==='application/json'?JSON.stringify(data):data);};
const game=new RaceGame({onFinish:g=>{
  history.push({date:new Date().toISOString(),track:g.track.id,laps:g.laps,results:g.lastResults});history=history.slice(-30);
  mkdir(path.join(ROOT,'data'),{recursive:true}).then(()=>writeFile(path.join(ROOT,'data/races.json'),JSON.stringify(history,null,2))).catch(e=>console.error('Could not save race history:',e.message));io.emit('info',info());
}});
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'application/javascript','.js':'application/javascript','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.ico':'image/x-icon'};
const server=http.createServer(async(req,res)=>{
  try {
    if(!sameOrigin(req))return send(res,403,{error:'This request must come from the game.'});
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/api/info')return send(res,200,info());
    if(url.pathname==='/api/host'){
      if(req.method==='POST'&&validHostKey(req.headers['x-host-key']))return send(res,200,{hostToken});
      if(online)return send(res,403,{error:'Open the host link that includes your host key.'});
      if(req.method!=='POST'||(!isLocal(req)&&!preview))return send(res,403,{error:'Open the host screen on the laptop at http://localhost:'+port});
      const host=req.headers.host?.split(':')[0];
      if(!preview&&!['localhost','127.0.0.1','['].includes(host)&&!localIPs().includes(host))return send(res,403,{error:'Use localhost to open the host screen.'});
      return send(res,200,{hostToken});
    }
    if(url.pathname==='/api/qr'){
      const base=url.searchParams.get('base')||bases()[0]||`http://localhost:${port}`;
      const forwardedOrigin=`${req.headers['x-forwarded-proto']==='https'?'https':'http'}://${req.headers.host}`;
      if(![...bases(),`http://localhost:${port}`,forwardedOrigin].includes(base)&&!(preview&&/^https?:\/\/[^/]+$/.test(base)))return send(res,400,{error:'Select one of the game network addresses.'});
      const mode=url.searchParams.get('mode')==='display'?'display':'play',target=`${base}/${mode}?room=${room}`;
      if(!qrCache.has(target))qrCache.set(target,await QRCode.toString(target,{type:'svg',margin:2,errorCorrectionLevel:'M',color:{dark:'#102423',light:'#ffffff'}}));
      return send(res,200,qrCache.get(target),'image/svg+xml');
    }
    if(!['GET','HEAD'].includes(req.method))return send(res,405,{error:'Method not allowed.'});
    const pathname=decodeURIComponent(url.pathname),route=['/','/host','/display','/play'].includes(pathname)?'/index.html':pathname;
    const file=path.resolve(PUBLIC,'.'+route);if(!file.startsWith(PUBLIC+path.sep))return send(res,403,{error:'Forbidden'});
    const content=await readFile(file);send(res,200,req.method==='HEAD'?'':content,mime[path.extname(file)]||'application/octet-stream');
  }catch{send(res,404,{error:'Page not found.'});}
});
const io=new Server(server,{maxHttpBufferSize:8192,pingTimeout:8000,pingInterval:5000,allowRequest:(req,cb)=>cb(null,sameOrigin(req))});
const emitState=()=>io.emit('state',game.state());
io.on('connection',socket=>{
  socket.data.host=socket.handshake.auth?.hostToken===hostToken;
  socket.emit('info',info());socket.emit('state',game.state());
  const handler=(name,fn)=>socket.on(name,(data,ack)=>{
    const respond=typeof ack==='function'?ack:()=>{};
    try{
      if(!data||typeof data!=='object')throw Error('Invalid request.');
      respond({ok:true,...(fn(data)||{})});emitState();
    }catch(e){respond({ok:false,error:e.message});}
  });
  handler('join',data=>{
    if(data.room!==room)throw Error('Wrong room code. Scan the QR code on the TV.');
    let id=resumes.get(data.resumeToken),token=data.resumeToken,p=id&&game.players.get(id);
    if(!p){
      if(socket.data.playerId&&game.players.has(socket.data.playerId))throw Error('This device has already joined.');
      const name=(typeof data.name==='string'?data.name:'').replace(/[\u0000-\u001f\u007f]/g,'').replace(/\s+/g,' ').trim().slice(0,18);
      if(!name)throw Error('Enter your name to join the race.');
      if([...game.players.values()].some(o=>o.name.toLowerCase()===name.toLowerCase()))throw Error(`“${name}” is already on the grid. Pick another name.`);
      id=crypto.randomUUID();p=game.addPlayer({id,name});token=crypto.randomBytes(24).toString('hex');resumes.set(token,id);
    }
    const previous=playersSockets.get(id);socket.data.playerId=id;playersSockets.set(id,socket.id);p.connected=true;
    if(previous&&previous!==socket.id){const old=io.sockets.sockets.get(previous);old?.emit('superseded');old?.disconnect(true);}
    return {playerId:id,resumeToken:token};
  });
  handler('ready',data=>{const p=game.players.get(socket.data.playerId);if(!p)throw Error('Join the grid first.');if(game.phase!=='lobby')throw Error('The race is in progress.');p.ready=data.ready===true;});
  handler('reset',()=>{if(!game.reset(socket.data.playerId))throw Error('Recovery is available during a race, once every five seconds.');});
  handler('leave',()=>{const id=socket.data.playerId;if(game.phase!=='lobby')throw Error('Leave after the race.');game.removePlayer(id);for(const [token,pid] of resumes)if(pid===id)resumes.delete(token);playersSockets.delete(id);socket.data.playerId=null;});
  socket.on('input',data=>{if(data&&typeof data==='object'&&playersSockets.get(socket.data.playerId)===socket.id)game.input(socket.data.playerId,data);});
  socket.on('ping-check',(_,ack)=>{if(typeof ack==='function')ack();});
  handler('host',data=>{
    if(!socket.data.host)throw Error('Only the host can do that.');
    switch(data.action){
      case 'configure':game.configure(data);break;
      case 'start':game.start();break;
      case 'lobby':game.lobby();break;
      case 'pause':if(['racing','countdown'].includes(game.phase))game.paused=!game.paused;break;
      case 'kick':game.removePlayer(data.id);for(const [token,pid] of resumes)if(pid===data.id)resumes.delete(token);io.to(playersSockets.get(data.id)||'missing').emit('removed');playersSockets.delete(data.id);break;
      case 'bots':{
        if(game.phase!=='lobby')throw Error('Return to the lobby first.');
        const names=['NOVA','APEX','JUNO','RUSH','PIXEL','COMET','BOLT','ECHO'];
        for(let i=0;i<Math.min(8,Math.max(1,Number(data.count)||1))&&game.players.size<8;i++)game.addPlayer({id:crypto.randomUUID(),name:names.find(n=>![...game.players.values()].some(p=>p.name===n))||'BOT',bot:true});break;
      }
      case 'practice':{
        if(game.phase!=='lobby')throw Error('Return to the lobby first.');
        if(socket.data.playerId&&!game.players.has(socket.data.playerId))socket.data.playerId=null;
        let p=game.players.get(socket.data.playerId);
        if(!p){p=game.addPlayer({id:crypto.randomUUID(),name:'YOU'});socket.data.playerId=p.id;playersSockets.set(p.id,socket.id);}
        p.ready=true;p.connected=true;
        while(game.players.size<4)game.addPlayer({id:crypto.randomUUID(),name:['NOVA','APEX','JUNO'][game.players.size-1]||'BOT',bot:true});
        return {playerId:p.id};
      }
      case 'reset-points':game.resetChampionship();break;
      default:throw Error('Unknown host action.');
    }
  });
  socket.on('disconnect',()=>{const id=socket.data.playerId,p=game.players.get(id);if(p&&playersSockets.get(id)===socket.id){p.connected=false;p.ready=p.bot;p.input={steer:0,brake:true,boost:false};}emitState();});
});
let previous=performance.now(),acc=0,tick=0;
const timer=setInterval(()=>{const now=performance.now();acc+=Math.min(.1,(now-previous)/1000);previous=now;while(acc>=1/60){game.update(1/60);acc-=1/60;}if(++tick%3===0)emitState();},1000/60);
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Port ${port} is already in use. Close the other game or set PORT=3001.`:e.message);process.exit(1);});
server.listen(port,'0.0.0.0',()=>{
  if(online){console.log(`\n  GRID PARTY · Online\n\n  Host panel: ${publicUrl}/host?key=${hostKey}\n  TV display: ${publicUrl}/display\n  Phones: ${publicUrl}/play?room=${room}\n  Room code: ${room}\n${process.env.HOST_KEY?'':'\n  No HOST_KEY set, so a new key was generated for this run. Set HOST_KEY to keep the same host link.\n'}`);return;}
  console.log(`\n  GRID PARTY · Local racing\n\n  Host on this laptop: http://localhost:${port}\n  Room code: ${room}\n`);
  for(const base of bases())console.log(`  Phones: ${base}/play?room=${room}\n  Smart TV: ${base}/display\n`);
  console.log('  Keep this window open. All devices must use the same Wi-Fi.\n  Press Ctrl+C to stop.\n');
});
const shutdown=()=>{clearInterval(timer);io.close();server.close(()=>process.exit(0));};
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
