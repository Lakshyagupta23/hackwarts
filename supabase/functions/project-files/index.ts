import {createClient} from "npm:@supabase/supabase-js@2.120.0";
import {cleanup,processFile,InvalidDeck,type Files} from "./files.ts";

const config = (name:string)=>Deno.env.get(name)||"";
const url=config("SUPABASE_URL");
const service=createClient(url,JSON.parse(config("SUPABASE_SECRET_KEYS")||"{}").default||config("SUPABASE_SERVICE_ROLE_KEY"),
  {auth:{persistSession:false,autoRefreshToken:false}});
const bucket=service.storage.from("hackwarts-decks");
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});

Deno.serve(async (request:Request)=>{
  if(request.method!=="POST"||config("HACKWARTS_SUBMISSIONS")!=="on")return reply({},403);
  const authorization=request.headers.get("Authorization");
  if(!authorization?.startsWith("Bearer "))return reply({},401);
  try{
    const client=createClient(url,JSON.parse(config("SUPABASE_PUBLISHABLE_KEYS")||"{}").default||config("SUPABASE_ANON_KEY"),
      {global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
    const {error}=await client.auth.getUser(authorization.slice(7));
    if(error)return reply({},401);
    const store:Files={
      async authorize(command){
        const {data,error}=await client.rpc("project_portal",{command});
        if(error)throw error;
        return data;
      },
      async maintain(op,target){
        const {data,error}=await service.rpc("deck_maintenance",{op,target});
        if(error)throw error;
        return data;
      },
      async put(id,bytes){
        const path=id+".pdf";
        const {error}=await bucket.upload(path,bytes,{contentType:"application/pdf",upsert:false});
        if(!error)return;
        // If the upload committed but the reply was lost, verify the stored bytes before reuse.
        const previous=await bucket.download(path);
        if(previous.error)throw error;
        const old=new Uint8Array(await previous.data.arrayBuffer());
        if(old.length!==bytes.length||!old.every((byte,i)=>bytes[i]===byte))throw error;
      },
      async sign(id,seconds){
        const {data,error}=await bucket.createSignedUrl(id+".pdf",seconds,{download:"Hackwarts-presentation.pdf"});
        if(error)throw error;
        return data.signedUrl;
      },
      async remove(id){
        const {error}=await bucket.remove([id+".pdf"]);
        if(error)throw error;
      }
    };
    const input=await request.json();
    const result=await processFile(input,store);
    if(input.action==="upload")await cleanup(store).catch(()=>console.warn("Deck cleanup pending"));
    return reply(result);
  }catch(e){
    if(e instanceof InvalidDeck)return reply({error:"invalid_pdf"},422);
    const {code,message}=e as {code?:string;message?:string};
    if(code==="42501")return reply({},403);
    if(code==="P0001")return reply({error:message==="file_limit"?"file_limit":"locked"},409);
    return reply({},503);
  }
});
