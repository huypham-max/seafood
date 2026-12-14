import {readdir, readFile, writeFile, mkdir, cp, rm} from 'node:fs/promises';
import {join, extname} from 'node:path';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.mp4':'video/mp4','.ico':'image/x-icon'};
const assets={};
async function collect(dir,base=''){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,entry.name), url=base+'/'+entry.name;
    if(entry.isDirectory())await collect(path,url);
    else assets[url==='/index.html'?'/':url]=[mime[extname(path)]??'application/octet-stream',(await readFile(path)).toString('base64')];
  }
}
await collect('.web');
await rm('dist',{recursive:true,force:true});
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai');
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/drizzle',{recursive:true});
await writeFile('dist/server/index.js',(await readFile('worker.mjs','utf8')).replace(/^import .*\n/gm,'')+(await readFile('model.mjs','utf8')).replaceAll('export ','')+'\nconst assets = '+JSON.stringify(assets)+';\n');
