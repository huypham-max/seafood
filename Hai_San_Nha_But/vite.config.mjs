import {defineConfig,loadEnv} from 'vite';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readdirSync,readFileSync} from 'node:fs';
import {Readable} from 'node:stream';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {pipeline} from 'node:stream/promises';

function localDatabase(){
  mkdirSync('.local',{recursive:true});
  const database=new DatabaseSync('.local/shop.sqlite');
  database.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS local_migrations (filename TEXT PRIMARY KEY)');
  function transaction(callback){
    database.exec('BEGIN IMMEDIATE');
    try{const result=callback();database.exec('COMMIT');return result}
    catch(error){database.exec('ROLLBACK');throw error}
  }
  transaction(()=>{
    const used=database.prepare('SELECT 1 FROM local_migrations WHERE filename=?');
    const record=database.prepare('INSERT INTO local_migrations(filename) VALUES(?)');
    for(const name of readdirSync('drizzle').filter(file=>file.endsWith('.sql')).sort()){
      if(used.get(name))continue;
      database.exec(readFileSync('drizzle/'+name,'utf8'));
      record.run(name);
    }
  });
  function prepare(sql){
    const statement=database.prepare(sql);
    function bind(...values){
      const params=values.map(value=>value instanceof ArrayBuffer?new Uint8Array(value):value);
      return {
        bind,
        first:async()=>statement.get(...params)??null,
        all:async()=>({results:statement.all(...params)}),
        run:async()=>({meta:{changes:statement.run(...params).changes}}),
        runSync:()=>({meta:{changes:statement.run(...params).changes}})
      };
    }
    return bind();
  }
  return {prepare,batch:async statements=>transaction(()=>statements.map(statement=>statement.runSync())),close:()=>database.close()};
}
export default defineConfig(({command,mode})=>{
  if(command!=='serve')return {};
  const localPassword=loadEnv(mode,process.cwd(),'SHOP_').SHOP_ADMIN_KEY;
  return {plugins:[{
    name:'local-shop-api',
    async configureServer(server){
      const workerFile=pathToFileURL(resolve('dist/server/index.js')).href;
      const {default:worker}=await import(workerFile);
      const DB=localDatabase();
      server.httpServer?.once('close',()=>DB.close());
      server.middlewares.use(async(req,res,next)=>{
        if(!req.url?.startsWith('/api/'))return next();
        try{
          const path=new URL(req.url,'http://localhost').pathname;
          if(path==='/api/admin/login'&&!localPassword&&!(await DB.prepare('SELECT 1 FROM admin_account WHERE id=1').first())){
            res.writeHead(503,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
            return res.end(JSON.stringify({error:'Chưa đặt mật khẩu cục bộ. Xem SHOP_ADMIN_KEY trong README.'}));
          }
          const options={method:req.method,headers:req.headers};
          if(req.method!=='GET'&&req.method!=='HEAD'){
            options.body=Readable.toWeb(req);
            options.duplex='half';
          }
          const response=await worker.fetch(new Request('http://localhost'+req.url,options),{DB,SHOP_ADMIN_KEY:localPassword});
          res.statusCode=response.status;
          for(const [key,value] of response.headers)res.setHeader(key,value);
          if(response.body)await pipeline(Readable.fromWeb(response.body),res);
          else res.end();
        }catch{
          if(res.headersSent){res.destroy();return}
          res.writeHead(500,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
          res.end(JSON.stringify({error:'Máy chủ cục bộ gặp lỗi.'}));
        }
      });
    }
  }]};
});
