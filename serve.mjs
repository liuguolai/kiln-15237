import http from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=await realpath(fileURLToPath(new URL('.',import.meta.url)));
const port=Number(process.env.PORT||8077);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.md':'text/plain'};
const server=http.createServer(async(req,res)=>{
  try{
    if(req.method!=='GET'&&req.method!=='HEAD')throw Error();
    let path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(path==='/')path='/reference/';
    if(path.endsWith('/'))path+='index.html';
    if(!/^\/(reference|starter|assets|tests|playtest|node_modules\/three\/build)\//.test(path)||path.includes('..')||path.includes('\\'))throw Error();
    const disk=await realpath(resolve(root,'.'+path));
    const type=mime[extname(disk)];
    if(!disk.startsWith(root+sep)||!type)throw Error();
    const bytes=await readFile(disk);
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Length':bytes.length});
    res.end(req.method==='HEAD'?undefined:bytes);
  }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>{
  for(const [n,path] of [['成品','reference/'],['起始工程','starter/'],['三维验收','tests/']])
    console.log(n+'  http://127.0.0.1:'+server.address().port+'/'+path);
});
