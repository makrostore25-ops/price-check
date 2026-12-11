// Parse Price Change Check PDF text (pdf.js items) into rows. Works in browser and node.
const PCParser=(()=>{
const UP='\u0E31\u0E34\u0E35\u0E36\u0E37\u0E4D',TONE='\u0E48\u0E49\u0E4A\u0E4B\u0E4C';
let CTX={};
const fixTone=s=>{
  s=s.replace(new RegExp('(['+UP+']) \uFFFD','g'),'$1\uFFFD');
  const t='^^^'+s+'$$';let o='';
  for(let i=3;i<t.length-2;i++){const c=t[i];
    if(c==='\uFFFD'){const p=t.slice(i-2,i),n=t.slice(i+1,i+3);
      o+=CTX[t.slice(i-3,i)+'|'+n]||CTX[p+'|'+n]||CTX[p[1]+'|'+n[0]]||CTX[p+'|']||CTX[p[1]+'|']||'\u0E49';}
    else o+=c;}
  return o.replace(new RegExp('\u0E4D(['+TONE+'])\u0E32','g'),'$1\u0E33').replace(/\u0E4D\u0E32/g,'\u0E33').replace(/\uFFFD/g,'');
};
const NUM='[-−+]?[\\d,]+(?:\\.\\d+)?';
const OLD=new RegExp(`^(\\d\\d:\\d\\d:\\d\\d) (\\d+) (.*?) (\\S+) (${NUM}) (${NUM}) (${NUM}) (\\S+) (\\S+) (\\S+) (▲ UP|▼ DOWN|ไม่เปลี่ยน)(?: ⚠ (.*))?$`);
const NEW=new RegExp(`^(\\d\\d:\\d\\d:\\d\\d) (\\d+) (.*?) (\\S+) (\\S+) (${NUM}) (${NUM}) (${NUM}) (${NUM}) (▲ UP|▼ DOWN|ไม่เปลี่ยน)(?: ⚠ (.*))?$`);
const DIVMAP={FV:'1.F&V',BUT:'2.BUT',FISH:'3.FISH',BK:'4.BK',FZ:'5.FZ',DF1:'6.DF1',DF2:'7.DF2',NF1:'8.NF1',NF2:'9.NF2',DRUG:'10.Drug'};
const f=x=>parseFloat(x.replace('−','-').replace(/,/g,''));
const none=v=>(v==='–'||v==='—'||v==='-')?null:v;
function parseText(text){
  const lines=text.split('\n').map(l=>fixTone(l.replace(/\f/g,'').replace(/\s+/g,' ').trim()));
  let store=null,day=null,div=null,dept=null,grp=null,insum=false;const summary={},rows=[],bad=[];
  for(const ln of lines){
    let m;
    if(!day&&(m=ln.match(/STORE: (\d+) · DATE: (\d\d-\d\d-\d{4})/))){store=m[1];day=m[2]}
    if(m=ln.match(/^STORE: \d+ · DATE: [\d-]+ · (\d+)\.(\S+) /)){div=DIVMAP[m[2].toUpperCase()]||(m[1]+'.'+m[2]);continue}
    if(!day&&(m=ln.match(/Store : (\d+) ประจ.+?(\d\d)-(\w{3})-(\d{4})/))){store=m[1];const mo={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'}[m[3]];day=`${m[2]}-${mo}-${m[4]}`}
    if(m=ln.match(/^\d+\.\S+ · DEPARTMENT (\d+) : (.*)$/)){dept=m[1]+' '+m[2].trim();continue}
    if(m=ln.match(/^ARTICLE GROUP (.*?)(?: \(ต่อ\))?$/)){grp=m[1];continue}
    if(ln.startsWith('Div Price')){insum=true;continue}
    if(insum){if(m=ln.match(/^(\d+\.\S+|Total) (\d+) (\d+) (\d+)$/)){summary[m[1]]=[+m[2],+m[3],+m[4]];continue}if(ln.startsWith('ตรวจสอบ'))insum=false}
    if(!/^\d\d:\d\d:\d\d \d+ /.test(ln))continue;
    let r;
    if(m=ln.match(OLD)){const[,t,art,desc,mm,st,o,n,blk,kvi,ag,rem,al]=m;r={t,art,desc,mm,st,o,n,ag,rem,al}}
    else if(m=ln.match(NEW)){const[,t,art,desc,mm,ag,st,o,n,diff,rem,al]=m;r={t,art,desc,mm,st,o,n,ag,rem,al}}
    else{bad.push(ln);continue}
    rows.push({div,dept,grp,t:r.t,art:+r.art,desc:r.desc.trim(),mm:none(r.mm),st:f(r.st),o:f(r.o),n:f(r.n),dir:r.rem.includes('UP')?'U':r.rem.includes('DOWN')?'D':'S',ag:none(r.ag),al:(r.al||'').trim()||null});
  }
  return{store,day,summary,rows,bad};
}
function itemsToText(items){let s='';for(const it of items){s+=it.str;if(it.hasEOL)s+='\n'}return s+'\n'}
return{parseText,itemsToText,setCtx:c=>{CTX=c}};
})();
if(typeof module!=='undefined')module.exports=PCParser;
