const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const rooms=new Map(), rnd=()=>crypto.randomBytes(6).toString('hex');
http.createServer((req,res)=>{
  const send=(code,o)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};
  const u=new URL(req.url,'http://x');
  if(req.method==='GET'&&u.pathname==='/api'){
    const r=rooms.get(u.searchParams.get('id'));
    if(!r)return send(404,{});
    r.t=Date.now();return send(200,{joined:r.keys.length>1,moves:r.moves});
  }
  if(req.method==='POST'){
    let s='';
    req.on('data',d=>{s+=d;if(s.length>2000)req.destroy()});
    req.on('end',()=>{
      let q;try{q=JSON.parse(s)||{}}catch{return send(400,{})}
      if(u.pathname==='/create'){
        if(rooms.size>=5000)return send(503,{});
        const id=rnd(),key=rnd();rooms.set(id,{keys:[key],moves:[],t:Date.now()});return send(200,{id,key});
      }
      const r=rooms.get(q.id);if(!r)return send(404,{});
      if(u.pathname==='/join'){
        if(r.keys.length>1)return send(409,{});
        const key=rnd();r.keys.push(key);return send(200,{id:q.id,key});
      }
      if(u.pathname==='/move'){
        const p=r.keys.indexOf(q.key);
        if(p<0||q.n!==r.moves.length||r.keys.length<2||!q.m)return send(409,{});
        const last=r.moves.at(-1);
        if(p!==(last?1-last.p:0))return send(409,{});
        r.moves.push({p,from:q.m.from,path:q.m.path});r.t=Date.now();return send(200,{});
      }
      send(404,{});
    });
    return;
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  fs.createReadStream(path.join(__dirname,'index.html')).pipe(res);
}).listen(process.env.PORT||3000);
setInterval(()=>{for(const[id,r]of rooms)if(Date.now()-r.t>36e5)rooms.delete(id)},6e5);
