'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const rooms=new Map(), lifetime=24*60*60*1000;
const files=new Set(['index.html','style.css','app.js','bridge.js','zxing.min.js','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','ZXING-LICENSE.txt']);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.txt':'text/plain; charset=utf-8'};
function json(res,code,data){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
async function body(req){
  let size=0,parts=[];
  for await(const part of req){size+=part.length;if(size>16384)throw Error('body');parts.push(part);}
  return JSON.parse(Buffer.concat(parts).toString('utf8')||'{}');
}
function notify(room){for(const fn of [...room.waiters])fn();}
setInterval(()=>{for(const [key,room] of rooms)if(Date.now()-room.touched>lifetime){rooms.delete(key);notify(room);}},60000).unref();
http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost'), route=url.pathname;
    if(req.method==='POST' && route.startsWith('/api/')){
      const data=await body(req);
      if(route==='/api/room'){
        if(rooms.size>=1000)return json(res,503,{error:'capacity'});
        const token=crypto.randomBytes(32).toString('hex');
        rooms.set(token,{queue:[],seen:new Set(),waiters:new Set(),touched:Date.now()});
        return json(res,200,{token});
      }
      let room=typeof data.token==='string' && rooms.get(data.token);
      if(!room && ['/api/resume','/api/send','/api/poll'].includes(route)
          && typeof data.token==='string' && /^[a-f0-9]{64}$/.test(data.token)){
        if(rooms.size>=1000)return json(res,503,{error:'capacity'});
        room={queue:[],seen:new Set(),waiters:new Set(),touched:Date.now()};
        rooms.set(data.token,room);
      }
      if(!room || Date.now()-room.touched>lifetime)return json(res,404,{error:'pairing_expired'});
      room.touched=Date.now();
      if(route==='/api/resume')return json(res,200,{ok:true});
      if(route==='/api/send'){
        if(typeof data.id!=='string'||data.id.length>100||typeof data.value!=='string'||!data.value.length||data.value.length>8000||typeof data.format!=='string'||data.format.length>80)return json(res,400,{error:'invalid'});
        if(room.seen.has(data.id))return json(res,200,{ok:true});
        if(room.queue.length>=100||room.seen.size>=10000)return json(res,429,{error:'queue_full'});
        room.queue.push({id:data.id,value:data.value,format:data.format,time:Date.now()});
        room.seen.add(data.id);notify(room);return json(res,200,{ok:true});
      }
      if(route==='/api/poll'){
        if(room.queue.length)return json(res,200,{item:room.queue[0]});
        let timer;
        const finish=()=>{
          clearTimeout(timer);room.waiters.delete(finish);
          if(!res.writableEnded && !res.destroyed)json(res,200,{item:room.queue[0]||null});
        };
        room.waiters.add(finish);timer=setTimeout(finish,20000);
        res.on('close',()=>{clearTimeout(timer);room.waiters.delete(finish);});return;
      }
      if(route==='/api/ack'){
        if(room.queue[0]?.id===data.id)room.queue.shift();
        return json(res,200,{ok:true});
      }
      if(route==='/api/close'){rooms.delete(data.token);notify(room);return json(res,200,{ok:true});}
      return json(res,404,{error:'not_found'});
    }
    if(req.method==='GET' && route==='/'){res.writeHead(302,{Location:'/mobile/'});return res.end();}
    if(req.method==='GET' && route.startsWith('/mobile/')){
      const name=route.slice('/mobile/'.length)||'index.html';
      if(!files.has(name))return json(res,404,{error:'not_found'});
      const file=path.join(__dirname,'mobile',name);
      return fs.readFile(file,(err,bytes)=>{
        if(err)return json(res,404,{error:'not_found'});
        res.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(bytes);
      });
    }
    json(res,404,{error:'not_found'});
  }catch{if(!res.headersSent)json(res,400,{error:'invalid_request'});else res.end();}
}).listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('ScanPocket relay is running'));
