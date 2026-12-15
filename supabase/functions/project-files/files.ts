// Both the local rehearsal and the private Storage worker use this boundary.
export type Files = {
  authorize:(command:object)=>Promise<Record<string,unknown>>;
  maintain:(op:string,id:string|null)=>Promise<unknown>;
  put:(id:string,data:Uint8Array)=>Promise<void>;
  sign:(id:string,seconds:number)=>Promise<string>;
  remove:(id:string)=>Promise<void>;
};
export class InvalidDeck extends Error {}

export async function unpack(data:unknown) {
  if(typeof data!=="string"||data.length>2796204||!/^[a-zA-Z0-9+/]+={0,2}$/.test(data))
    throw new InvalidDeck();
  let binary;
  try { binary=atob(data); } catch {throw new InvalidDeck();}
  if(binary.length>2097152||!/^%PDF-(1\.[0-7]|2\.0)[\r\n]/.test(binary)||
    !/startxref\s+\d+\s+%%EOF\s*$/.test(binary.slice(-1024)))throw new InvalidDeck();
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  const digest=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("");
  return {bytes,digest};
}

export async function cleanup(store:Files) {
  const ids=await store.maintain("cleanup",null) as string[];
  for(const id of ids){
    await store.remove(id);
    await store.maintain("removed",id);
  }
}

export async function processFile(command:Record<string,unknown>,store:Files) {
  const {action,team,round}=command;
  if(action==="upload"){
    if(command.mime!=="application/pdf")throw new InvalidDeck();
    const {bytes,digest}=await unpack(command.data);
    const reserved=await store.authorize({action:"reserve",team,round,digest,bytes:bytes.length});
    const file=String(reserved.file);
    if(!reserved.ready){
      await store.put(file,bytes);
      await store.maintain("ready",file);
    }
    return {file};
  }
  // Obtain the object from the checked round or reviewer snapshot, never from an arbitrary path.
  if(action!=="download" && action!=="inspect")throw new InvalidDeck();
  const record=await store.authorize(action==="inspect"?{action,round,entry:command.entry}:
    {action,team,round,file:command.file});
  if(!record.file)return record;
  return {...record,url:await store.sign(String(record.file),60)};
}
