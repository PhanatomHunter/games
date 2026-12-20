import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
import {pathToFileURL} from 'node:url'

const game=resolve('game')
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.txt':'text/plain; charset=utf-8','.mp3':'audio/mpeg','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.bin':'application/octet-stream','.wasm':'application/wasm'}
export function createGameServer(){
  return createServer(async(req,res)=>{
    try{
      let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
      if(name==='/')name='/index.html'
      const path=resolve(game,'.'+name)
      if(!path.startsWith(game+sep)||!types[extname(path)])throw Error()
      const data=await readFile(path)
      const headers={'Content-Type':types[extname(path)],'Content-Length':data.length,'Cache-Control':'no-cache','Accept-Ranges':'bytes'}
      const part=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
      let body=data
      if(part){
        const first=Number(part[1]),last=part[2]?Math.min(data.length-1,Number(part[2])):data.length-1
        if(last<first){res.writeHead(416,{'Content-Range':'bytes */'+data.length});res.end();return}
        body=data.subarray(first,last+1)
        headers['Content-Range']='bytes '+first+'-'+last+'/'+data.length
        headers['Content-Length']=body.length
      }
      res.writeHead(part?206:200,headers)
      res.end(req.method==='HEAD'?undefined:body)
    }catch{res.writeHead(404);res.end('Not found')}
  })
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const host='0.0.0.0',port=Number(process.env.PORT||4190)
 const server=createGameServer()
 server.listen(port,host,()=>console.log('ANI DRIVE | http://'+host+':'+server.address().port+'/'))
}
