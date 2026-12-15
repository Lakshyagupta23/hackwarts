import {strToU8,zipSync} from "fflate";

type Person={leader:boolean;name:string;email:string;phone?:string;college?:string;course?:string;
  year?:string;state:"Joined"|"Pending"|"Expired"|"Closed";expires?:string};
export type Team={team:string;track:string;size:number;reference:string;status:string;created:string;consent:string;people:Person[]};
type Cell=string|number|null|undefined;
export type ExportMode="teams"|"students"|"all";
type Sheet={name:string;columns:[string,number][];rows:Cell[][];groups?:{start:number;end:number}[]};
const ist=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",dateStyle:"short",timeStyle:"medium"});
const local=(at:string)=>ist.format(new Date(at));
const heading=(status:string)=>status.replaceAll("_"," ").replace(/^./,s=>s.toUpperCase());

function sheets(entries:Team[],mode:ExportMode):Sheet[]{
  const ids:[string,number][]=[["Team",28],["Registration reference",42],["Track",15],["Selection status",20]];
  const teams:Sheet={name:"Teams",groups:[],columns:[
    ["Team no.",13],["Name",28],["Phone",21],["Email",36],["Role",18],["College",33],["Course / branch",25],["Year",17],
    ["Team",28],["Track",17],["Selection status",22],["Registration reference",43],["Registered (IST)",23],
    ["Team size",14],["Joined",12],["Pending",13],["Roster",16],["Consent version",21],["Original status",21]
  ],rows:[]};
  const students:Sheet={name:"Students",columns:[...ids,["Role",18],["Name",28],["Email",35],["Phone",22],
    ["College",34],["Course / branch",25],["Year",17],["Registered (IST)",23],["Team no.",13]],rows:[]};
  const invitations:Sheet={name:"Invitations",columns:[...ids,["Invited name",28],["Invited email",35],
    ["Invitation status",22],["Expires (IST)",23],["Team no.",13]],rows:[]};
  // The roster RPC orders all teams by registration time and ID, independently of the directory filter.
  entries.forEach((t,index)=>{
    const no=index+1,status=heading(t.status),created=local(t.created);
    const base=[t.team,t.reference,t.track,status];
    const joined=t.people.filter(p=>p.state==="Joined").sort((a,b)=>Number(b.leader)-Number(a.leader));
    const pending=t.people.filter(p=>p.state==="Pending").length;
    if(!joined[0]?.leader||joined[1]?.leader||joined.length+pending>t.size||t.size>5)throw Error("Unexpected roster");
    const start=teams.rows.length+2;
    const shared=[t.team,t.track,status,t.reference,created,t.size,joined.length,pending,
      joined.length===t.size?"Complete":"Incomplete",t.consent,status];
    for(const p of joined){
      const role=p.leader?"Team lead":"Team member";
      if(mode!=="students")teams.rows.push([p.leader?no:null,p.name,p.phone,p.email,role,p.college,p.course,p.year,...(p.leader?shared:[])]);
      if(mode!=="teams")students.rows.push([...base,role,p.name,p.email,p.phone,p.college,p.course,p.year,created,no]);
    }
    if(mode!=="students")teams.groups!.push({start,end:start+joined.length-1});
    if(mode==="all")for(const p of t.people)if(p.state!=="Joined"){
      invitations.rows.push([...base,p.name,p.email,p.state,p.expires?local(p.expires):"",no]);
    }
  });
  return mode==="students"?[students]:mode==="teams"?[teams]:[teams,students,invitations];
}

// A fixed Open XML workbook. User values are inline text, never formulas, hyperlinks or XML markup.
const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const types="application/vnd.openxmlformats-officedocument.spreadsheetml.";
const xml=(s:string)=>s.replace(/_x[0-9a-f]{4}_/gi,m=>"_x005F_"+m.slice(1))
  .replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,"")
  .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
function col(n:number):string{return n>0?col(Math.floor((n-1)/26))+String.fromCharCode(65+(n-1)%26):"";}
function worksheet(s:Sheet,selected:boolean){
  const range="A1:"+col(s.columns.length)+(s.rows.length+1);
  const widths=s.columns.map(([,w],i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("");
  const merges:string[]=[];
  for(const {start,end} of s.groups||[]){
    if(start===end)continue;
    // Only team-level cells span rows. The eight leftmost columns keep each person's details together.
    for(let c=1;c<=s.columns.length;c++)if(c===1||c>=9){
      const letter=col(c);
      merges.push('<mergeCell ref="'+letter+start+':'+letter+end+'"/>');
    }
  }
  let group=0;
  const rows=[s.columns.map(c=>c[0]),...s.rows].map((row,i)=>{
    if(i&&s.groups&&row[0]!=null)group++;
    const cells=row.map((v,j)=>{
      if(s.groups&&i&&j===0&&v==null)return "";
      const ref=col(j+1)+(i+1);
      const style=!i?1:!s.groups?(i%2?0:2):j===0?3+(group%2):j===10?5:
        (j===1||j===4)&&row[0]!=null?6+(group%2):(group%2?0:2);
      const start='<c r="'+ref+'" s="'+style+'"';
      if(typeof v==="number")return start+'><v>'+v+'</v></c>';
      return start+' t="inlineStr"><is><t xml:space="preserve">'+xml(v??"")+'</t></is></c>';
    });
    return '<row r="'+(i+1)+'" ht="'+(i?23:30)+'" customHeight="1">'+cells.join("")+'</row>';
  });
  const validation=s.groups&&s.rows.length?'<dataValidations count="1"><dataValidation type="list" allowBlank="0" showErrorMessage="1" sqref="K2:K'+(s.rows.length+1)+'"><formula1>"Submitted,Waitlisted,Shortlisted,Not selected,Confirmed"</formula1></dataValidation></dataValidations>':"";
  const grouping=merges.length?'<mergeCells count="'+merges.length+'">'+merges.join("")+'</mergeCells>':"";
  const freeze=s.groups?2:1;
  return '<worksheet xmlns="'+ns+'"><sheetPr><tabColor rgb="FF22554B"/></sheetPr><dimension ref="'+range+'"/>'+
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0" tabSelected="'+(selected?1:0)+'"><pane xSplit="'+freeze+'" ySplit="1" topLeftCell="'+col(freeze+1)+'2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'+
    '<cols>'+widths+'</cols><sheetData>'+rows.join("")+'</sheetData>'+(s.groups?grouping:'<autoFilter ref="'+range+'"/>')+validation+
    '<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape"/></worksheet>';
}
const styles='<styleSheet xmlns="'+ns+'"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font>'+
  '<font><b/><color rgb="FFFFE1A2"/><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FF113E35"/><sz val="11"/><name val="Calibri"/></font></fonts>'+
  '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+
  ["FF113E35","FFEAF4F0","FF26564D","FFFFEBC0"].map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join("")+
  '</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
  '<cellXfs count="8">'+[[0,0],[1,2],[0,3],[1,4],[1,2],[2,5],[2,3],[2,0]].map(([font,fill],i)=>
    '<xf numFmtId="0" fontId="'+font+'" fillId="'+fill+'" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" '+(i>=3&&i<=5?'horizontal="center"':'')+'/></xf>').join("")+
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

export function workbook(data:Team[],mode:ExportMode="all"){
  const tabs=sheets(data,mode);
  const relationships=(pairs:string[][])=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    pairs.map(([type,path],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>').join("")+'</Relationships>';
  const output:Record<string,Uint8Array>={};
  const part=(name:string,content:string)=>{output[name]=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+content);};
  const files=tabs.map((t,i)=>{const path="worksheets/sheet"+(i+1)+".xml";part("xl/"+path,worksheet(t,i===0));return ["worksheet",path];});
  part("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+
    [...files,["sheet.main","workbook.xml"],["styles","styles.xml"]].map(([type,path])=>'<Override PartName="/xl/'+path+'" ContentType="'+types+type+'+xml"/>').join("")+'</Types>');
  part("_rels/.rels",relationships([["officeDocument","xl/workbook.xml"]]));
  part("xl/workbook.xml",'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+
    tabs.map((t,i)=>'<sheet name="'+t.name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>');
  part("xl/_rels/workbook.xml.rels",relationships([...files,["styles","styles.xml"]]));
  part("xl/styles.xml",styles);
  return zipSync(output,{level:6});
}

export function rosterFile(data:Team[],mode:ExportMode="all"){
  const name=mode==="all"?"registrations":mode;
  return new Response(new Uint8Array(workbook(data,mode)),{headers:{
    "Content-Type":types+"sheet","Content-Disposition":'attachment; filename="Hackwarts-'+name+'.xlsx"',
    "Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"
  }});
}
