// servidor estático mínimo (sem dependências) para servir o app durante os testes
const http=require('http'),fs=require('fs'),path=require('path');
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm'};
module.exports=(root,port)=>new Promise(res=>{
 const s=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';const p=path.join(root,f);
  if(!p.startsWith(root))return r.writeHead(403).end();fs.readFile(p,(e,d)=>{if(e)return r.writeHead(404).end();r.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream','cache-control':'no-store'});r.end(d)})});
 s.listen(port,()=>res(s));
});
