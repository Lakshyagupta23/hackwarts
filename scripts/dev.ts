import { createServer } from "node:http";
import { mkdtempSync, createReadStream, statSync, readFileSync } from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import health from "../api/health";
import ready from "../api/ready";
import event from "../api/event";
import auth from "../api/auth";
import registrations from "../api/registrations";
import receipt from "../api/receipt";
import team from "../api/team";
import operations from "../api/operations";
import submissions,{maxBody} from "../api/submissions";

const site = mkdtempSync(path.join(tmpdir(),"hw-local-"));
execFileSync(process.execPath,["scripts/package.cjs",site]);
const origin = process.env.HACKWARTS_ORIGIN || "http://localhost:8787";
const url = new URL(origin);
if(url.hostname!=="localhost" || !url.port || url.protocol!=="http:") throw Error("Use http://localhost:8787 for development");
process.env.HACKWARTS_ORIGIN = origin;
const routes = new Map(Object.entries({health,ready,event,auth,registrations,receipt,team,operations,submissions}));
const types:Record<string,string>={html:"text/html",css:"text/css",js:"text/javascript",webp:"image/webp",avif:"image/avif",png:"image/png",svg:"image/svg+xml",jpg:"image/jpeg",woff2:"font/woff2",mp4:"video/mp4",mp3:"audio/mpeg"};
createServer(async(req,res)=>{
  try {
    const target = new URL(req.url || "/",origin);
    if(req.headers.host!==url.host || target.origin!==origin) { res.writeHead(403).end();return; }
    const route = target.pathname === "/admin" ? "/admin.html" : target.pathname;
    const handler = route.startsWith("/api/") && routes.get(route.slice(5));
    if(handler){
      const headers=new Headers();
      for (const [k,v] of Object.entries(req.headers)) if(typeof v==="string") headers.set(k,v);
      const chunks: Buffer[] = [];
      let size=0;
      for await (const chunk of req) {
        size+=chunk.length;
        if(size>(route==="/api/submissions"?maxBody:16384)){res.writeHead(413).end();return;}
        chunks.push(chunk);
      }
      const result=await handler.fetch(new Request(target,{method:req.method,headers,
        body:chunks.length ? Buffer.concat(chunks).toString() : undefined}));
      result.headers.forEach((v,k)=>{if(k!=="set-cookie")res.setHeader(k,v);});
      if (result.headers.has("set-cookie")) res.setHeader("Set-Cookie",result.headers.getSetCookie());
      res.writeHead(result.status).end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    const file=path.resolve(site,"."+ (route==="/" ? "/index.html" : route));
    if(!file.startsWith(site+path.sep)||!statSync(file,{throwIfNoEntry:false})?.isFile()){
      res.writeHead(404).end();return;
    }
    res.setHeader("Content-Type",types[path.extname(file).slice(1)]||"application/octet-stream");
    if(route==="/js/config.js"){
      const enabled = process.env.HACKWARTS_AUTH==="on";
      const live = enabled && process.env.HACKWARTS_REGISTRATION==="on";
        res.end(readFileSync(file,"utf8")+"\nHW_CONFIG.AUTH_ENABLED="+enabled+";HW_CONFIG.SUBMISSIONS="+(process.env.HACKWARTS_SUBMISSIONS==="on")+";"+
        (live ? 'HW_CONFIG.API_URL="/api/registrations";' : ""));
      return;
    }
    createReadStream(file).pipe(res);
  } catch {res.writeHead(500).end();}
}).listen(Number(url.port),"localhost",()=>console.log("Local build ready at "+origin));
