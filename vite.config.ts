import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function desktopArtPreview():Plugin {
  return {
    name:'desktop-art-10',
    configureServer(server) {
      const root=resolve(server.config.root,'../..','Below the Bell - Art Staging 10');
      const rows=resolve(server.config.root,'../..','Below the Bell - Art Preview 10');
      const revision=resolve(server.config.root,'../..','Below the Bell - Art Preview 11');
      const sculpt=resolve(server.config.root,'../..','Below the Bell - Art Preview 12','payload');
      let files:Set<string>|undefined;
      server.middlewares.use('/__art10/',(request,response)=>{
        const url=(request.url??'').replace(/^\//,'').split('?')[0];
        const revised=url.startsWith('v12/');
        const path=revised?url.slice(4):url;
        try {
          if(!files) {
            const index=JSON.parse(readFileSync(resolve(root,'index10.json'),'utf8'));
            files=new Set<string>(['index10.json',...index.files]);
            for(const [name,sheet] of Object.entries(index.sprites) as [string,{file:string;rows:string[]}][]) {
              if(sheet.file.startsWith('cast/sheets/')) sheet.rows.forEach((_,row)=>files!.add(`rows/${name}/${row}.png`));
            }
          }
        } catch {
          response.statusCode=503;
          response.end('Art 10 staging is unavailable');
          return;
        }
        const plate=/^revision\/(cistern|market|archive|foundry|crypt|boiler|channel)(-cover)?\.png$/.test(path);
        if((!plate&&!files.has(path))||!/^[\w/-]+\.(png|json|svg)$/.test(path)) {
          response.statusCode=404;
          response.end();
          return;
        }
        const content=path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':'application/json';
        const replacement=revised&&resolve(sculpt,path);
        const stream=createReadStream(replacement&&existsSync(replacement)?replacement:resolve(plate?revision:path.startsWith('rows/')?rows:root,path));
        stream.once('error',()=>{response.statusCode=404;response.end();});
        stream.once('open',()=>{
          response.setHeader('Content-Type',content);
          response.setHeader('Cache-Control','no-cache');
          stream.pipe(response);
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(),desktopArtPreview()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
