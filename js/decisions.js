// Read just the Teams sheet in this browser. No workbook or contact fields leave it.
window.readHackwartsDecisions=async file=>{
  const fail=msg=>{throw new Error(msg||"Choose an unmodified Hackwarts Excel export with updated selection statuses.");};
  if(!file||!file.name.toLowerCase().endsWith(".xlsx")||file.size>12582912)fail("Choose an .xlsx file up to 12 MB.");
  const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true),decode=b=>new TextDecoder("utf-8",{fatal:true}).decode(b);
  let end=bytes.length-22;
  while(end>=0&&end>=bytes.length-65557&&u32(end)!==0x06054b50)end--;
  if(end<0||u32(end)!==0x06054b50||u16(end+10)>300)fail();
  const entries=new Map();
  let at=u32(end+16);
  for(let i=0;i<u16(end+10);i++){
    if(u32(at)!==0x02014b50)fail();
    const name=decode(bytes.subarray(at+46,at+46+u16(at+28)));
    if(entries.has(name)||/vbaProject[.]bin$/i.test(name))fail();
    entries.set(name,at);
    at+=46+u16(at+28)+u16(at+30)+u16(at+32);
  }
  const xml=async(name,max)=>{
    const i=entries.get(name);
    if(i==null||u32(i+24)>max||u16(i+8)&1)fail();
    const h=u32(i+42),offset=h+30+u16(h+26)+u16(h+28),len=u32(i+20);
    if(u32(h)!==0x04034b50||offset+len>bytes.length)fail();
    let stream=new Blob([bytes.subarray(offset,offset+len)]).stream();
    if(u16(i+10)===8)stream=stream.pipeThrough(new DecompressionStream("deflate-raw"));
    else if(u16(i+10)!==0)fail();
    const reader=stream.getReader(),parts=[];
    let size=0;
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      size+=value.length;if(size>max){await reader.cancel();fail("This workbook is too large to preview safely.");}
      parts.push(value);
    }
    if(size!==u32(i+24))fail();
    const source=await new Blob(parts).text();
    if(/<!DOCTYPE|<!ENTITY/i.test(source))fail();
    const doc=new DOMParser().parseFromString(source,"application/xml");
    if(doc.querySelector("parsererror"))fail();
    return doc;
  };
  const workbook=await xml("xl/workbook.xml",512000);
  const sheet=Array.from(workbook.querySelectorAll("sheet")).find(s=>s.getAttribute("name")==="Teams");
  if(!sheet)fail("Choose the Teams or Complete workbook download. The Students file is for individual records.");
  const rels=await xml("xl/_rels/workbook.xml.rels",512000);
  const relation=Array.from(rels.querySelectorAll("Relationship")).find(r=>r.getAttribute("Id")===sheet.getAttribute("r:id"));
  const path=relation?.getAttribute("Target")?.replace(/^\/?xl\//,"");
  if(!/^worksheets\/sheet\d+\.xml$/.test(path))fail();
  const content=e=>Array.from(e.querySelectorAll("t"),t=>t.textContent).join("").trim();
  const shared=entries.has("xl/sharedStrings.xml")?Array.from((await xml("xl/sharedStrings.xml",8388608)).querySelectorAll("si"),content):[];
  const table=await xml("xl/"+path,33554432);
  const rows=table.querySelectorAll("sheetData > row"),headers={},seen=new Set(),changes=[];
  if(!rows.length||rows.length>15001)fail("Import up to 3,000 teams per file.");
  const states=["submitted","confirmed","not_selected","shortlisted","waitlisted","under_review","cancelled"];
  const normalized=v=>v.trim().toLowerCase().replace(/[ -]+/g,"_");
  for(const [index,row] of rows.entries()){
    const cells={};
    for(const c of row.children){
      if(c.localName!=="c")continue;
      const col=c.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
      if(index&&!Object.values(headers).includes(col))continue;
      if(!col||cells[col]!==undefined||c.querySelector("f"))fail("Use plain values for the reference and selection columns.");
      const type=c.getAttribute("t"),value=c.querySelector("v")?.textContent||"";
      cells[col]=type==="inlineStr"?content(c):type==="s"?shared[Number(value)]:value;
    }
    if(!index){
      for(const name of ["Registration reference","Selection status","Original status"]){
        const cols=Object.keys(cells).filter(k=>cells[k]===name);
        if(cols.length!==1)fail("Download a fresh workbook. Missing or duplicate column — "+name);
        headers[name]=cols[0];
      }
      continue;
    }
    const get=name=>cells[headers[name]]||"";
    const ref=get("Registration reference").trim(),previous=normalized(get("Original status")),status=normalized(get("Selection status"));
    if(!ref&&!previous&&!status)continue;
    const label="Row "+(row.getAttribute("r")||index+1)+" — ";
    if(!/^HW-[0-9A-F]{32}$/.test(ref)||seen.has(ref))fail(label+"invalid or duplicate registration reference.");
    seen.add(ref);
    if(seen.size>3000)fail("Import up to 3,000 teams per file.");
    if(!states.includes(previous)||!states.includes(status))fail(label+"check the selection status.");
    if(previous===status)continue;
    if(["cancelled","under_review"].includes(status))fail(label+"use the team controls for cancellation.");
    changes.push({ref,previous,status});
  }
  if(!changes.length)fail("No changes found. Edit Selection status on the Teams sheet.");
  return changes;
};
