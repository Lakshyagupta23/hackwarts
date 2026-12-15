import {strToU8,zipSync} from "fflate";

type Person={leader:boolean;name:string;email:string;phone?:string;college?:string;course?:string;
  year?:string;state:"Joined"|"Pending"|"Expired"|"Closed";expires?:string};
export type Team={team:string;track:string;size:number;reference:string;status:string;created:string;consent:string;people:Person[]};
type Cell=string|number|null|undefined;
type Sheet={name:string;columns:[string,number][];rows:Cell[][]};
const ist=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",dateStyle:"short",timeStyle:"medium"});
const local=(at:string)=>ist.format(new Date(at));
const heading=(status:string)=>status.replaceAll("_"," ").replace(/^./,s=>s.toUpperCase());

function sheets(entries:Team[]):Sheet[]{
  const ids:[string,number][]=[["Team",28],["Registration reference",42],["Track",15],["Selection status",20]];
  const people:[string,number][]=[["Name",28],["Email",35],["Phone",22],["College",34],["Course / branch",25],["Year",17]];
  const teams:Sheet={name:"Teams",columns:[...ids,["Registered (IST)",23],["Team size",13],["Joined",12],["Pending",13],
    ["Roster",16],["Consent version",21]],rows:[]};
  for(let i=1;i<=5;i++)for(const [label,width] of people){
    const header=(i===1?"Leader":"Member "+i)+" · "+label;
    teams.columns.push([header,Math.max(width,header.length+5)]);
  }
  teams.columns.push(["Original status",20]);
  const students:Sheet={name:"Students",columns:[...ids,["Position",15],...people,["Registered (IST)",23]],rows:[]};
  const invitations:Sheet={name:"Invitations",columns:[...ids,["Invited name",28],["Invited email",35],
    ["Invitation status",22],["Expires (IST)",23]],rows:[]};
  const details=(p:Person)=>[p.name,p.email,p.phone,p.college,p.course,p.year];
  for(const t of entries){
    const base=[t.team,t.reference,t.track,heading(t.status)];
    const joined=t.people.filter(p=>p.state==="Joined"),pending=t.people.filter(p=>p.state==="Pending");
    const created=local(t.created);
    if(!joined[0]?.leader||joined.length+pending.length>t.size||t.size>5)throw Error("Unexpected roster");
    const roster=[...joined,...pending];
    teams.rows.push([...base,created,t.size,joined.length,pending.length,joined.length===t.size?"Complete":"Incomplete",
      t.consent,...roster.flatMap(p=>p.state==="Joined"?details(p):[p.name+" (pending)",p.email,null,null,null,null])]);
    while(teams.rows.at(-1)!.length<teams.columns.length-1)teams.rows.at(-1)!.push(null);
    teams.rows.at(-1)!.push(heading(t.status));
    joined.forEach((p,i)=>students.rows.push([...base,p.leader?"Leader":"Member "+(i+1),...details(p),created]));
    for(const p of t.people)if(p.state!=="Joined")invitations.rows.push([...base,p.name,p.email,p.state,p.expires?local(p.expires):""]);
  }
  return [teams,students,invitations];
}

// A fixed Open XML workbook. User values are inline text, never formulas, hyperlinks or XML markup.
const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const types="application/vnd.openxmlformats-officedocument.spreadsheetml.";
const xml=(s:string)=>s.replace(/_x[0-9a-f]{4}_/gi,m=>"_x005F_"+m.slice(1))
  .replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,"")
  .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
function col(n:number):string{return n>0?col(Math.floor((n-1)/26))+String.fromCharCode(65+(n-1)%26):"";}
function worksheet(s:Sheet){
  const range="A1:"+col(s.columns.length)+(s.rows.length+1);
  const widths=s.columns.map(([,w],i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("");
  const rows=[s.columns.map(c=>c[0]),...s.rows].map((row,i)=>{
    const cells=row.map((v,j)=>{
      const ref=col(j+1)+(i+1);
      const start='<c r="'+ref+'" s="'+(i===0?1:i%2?0:2)+'"';
      if(typeof v==="number")return start+'><v>'+v+'</v></c>';
      return start+' t="inlineStr"><is><t xml:space="preserve">'+xml(v??"")+'</t></is></c>';
    });
    return '<row r="'+(i+1)+'" ht="'+(i?21:30)+'" customHeight="1">'+cells.join("")+'</row>';
  });
  const validation=s.name==="Teams"&&s.rows.length?'<dataValidations count="1"><dataValidation type="list" allowBlank="0" showErrorMessage="1" sqref="D2:D'+(s.rows.length+1)+'"><formula1>"Submitted,Waitlisted,Shortlisted,Not selected,Confirmed"</formula1></dataValidation></dataValidations>':"";
  return '<worksheet xmlns="'+ns+'"><sheetPr><tabColor rgb="FF22554B"/></sheetPr><dimension ref="'+range+'"/>'+
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0" tabSelected="'+(s.name==="Students"?1:0)+'"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'+
    '<cols>'+widths+'</cols><sheetData>'+rows.join("")+'</sheetData><autoFilter ref="'+range+'"/>'+validation+'</worksheet>';
}
const styles='<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'+
  '<font><b/><color rgb="FFFFE1A2"/><sz val="11"/><name val="Calibri"/></font></fonts>'+
  '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
  ["FF113E35","FFEAF4F0"].map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join("")+
  '</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
  '<cellXfs count="3">'+[0,2,3].map(id=>'<xf numFmtId="0" fontId="'+(id===2?1:0)+'" fillId="'+id+'" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>').join("")+
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

export function workbook(data:Team[]){
  const tabs=sheets(data);
  const relationships=(pairs:string[][])=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    pairs.map(([type,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>').join("")+'</Relationships>';
  const output:Record<string,Uint8Array>={};
  const part=(name:string,content:string)=>{output[name]=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+content);};
  const files=tabs.map((t,i)=>{const path="worksheets/sheet"+(i+1)+".xml";part("xl/"+path,worksheet(t));return ["worksheet",path];});
  part("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
    [...files,["sheet.main","workbook.xml"],["styles","styles.xml"]].map(([type,path])=>'<Override PartName="/xl/'+path+'" ContentType="'+types+type+'+xml"/>').join("")+'</Types>');
  part("_rels/.rels",relationships([["officeDocument","xl/workbook.xml"]]));
  part("xl/workbook.xml",'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView activeTab="1"/></bookViews><sheets>'+
    tabs.map((t,i)=>'<sheet name="'+t.name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>');
  part("xl/_rels/workbook.xml.rels",relationships([...files,["styles","styles.xml"]]));
  part("xl/styles.xml",styles);
  return zipSync(output,{level:6});
}

export function rosterFile(data:Team[]){
  return new Response(new Uint8Array(workbook(data)),{headers:{
    "Content-Type":types+"sheet","Content-Disposition":'attachment; filename="Hackwarts-registrations.xlsx"',
    "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"
  }});
}
