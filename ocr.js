/* スクショやテキスト（ピヨログの1日画面・テキスト出力など）から記録を取り出す */
(function(g){
const KINDS=[[/搾母乳/,'ebm'],[/母乳/,'breast'],[/ミ[ルル]ク|ミルフ/,'milk'],[/搾乳/,'pump'],[/[おぉ]し[っつッ]?こ/,'pee'],[/[うぅ]ん[ちぁあ]/,'poo']];
function clean(s){return s.replace(/\s+/g,'').replace(/[：]/g,':').replace(/[／]/g,'/').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0))}
function num(s){return +String(s).replace(/[oO]/g,'0').replace(/[lI|]/g,'1')}
function prevDay(d){const x=new Date(d[0],d[1]-1,d[2]-1);return [x.getFullYear(),x.getMonth()+1,x.getDate()]}
const WD='日月火水木金土';
/* 日付の見出し：区切りが読めなくても曜日と合う組み合わせを選ぶ */
function parseHdr(l){const m=l.match(/(20\d\d)(.{0,14})/);if(!m||/^\d{1,2}:\d\d/.test(l))return null;
  const y=+m[1],rest=m[2],w=(rest.match(/[日月火水木金土]/)||[])[0],cands=[];
  const sep=rest.match(/^\D?(\d{1,2})\D(\d{1,2})/);if(sep)cands.push([+sep[1],+sep[2]]);
  const dg=(rest.match(/^\D?(\d{2,5})/)||[])[1];
  if(dg){const vs=[dg];for(let k=0;k<dg.length;k++)vs.push(dg.slice(0,k)+dg.slice(k+1));/* 「/」を数字と読み違えた分を1文字抜いて試す */
    for(const v of vs)for(let i=1;i<v.length&&i<=2;i++)if(v.length-i<=2)cands.push([+v.slice(0,i),+v.slice(i)])}
  const ok=cands.filter(([mo,d])=>mo>=1&&mo<=12&&d>=1&&d<=31&&new Date(y,mo-1,d).getDate()===d);
  const hit=w?ok.find(([mo,d])=>WD[new Date(y,mo-1,d).getDay()]===w):null;
  const pick=hit||(w?null:ok[0]);return pick?{d:[y,pick[0],pick[1]],sure:!!hit||(!!sep&&!w)}:{d:null,sure:false}}
function parseShot(text){
  const lines=text.split('\n').map(clean).filter(Boolean),out=[];let cur=null,first=null,blk=null;const blocks=[];
  for(const l of lines){
    const hd=parseHdr(l);
    if(hd){blk={hdr:hd.d,sure:hd.sure,age:null};blocks.push(blk);if(hd.d){cur=hd.d;if(!first)first=cur}continue}
    const am=l.match(/(\d{1,2})か月(\d{1,2})日/);
    if(am&&!/^\d{1,2}:\d\d/.test(l)){if(!blk||blk.age){blk={hdr:null,sure:false,age:null};blocks.push(blk)}blk.age=[+am[1],+am[2]];continue}
    const tm=l.match(/^(\d{1,2})?:([0-5oO][0-9oO])/)||l.match(/^()([0-5oO][0-9oO])(?=[^\d:.\/])/);if(!tm)continue;
    const rest=l.slice(tm[0].length);if(/合計/.test(rest))continue;let t=null;
    for(const [re,k] of KINDS)if(re.test(rest)){t=k;break}
    if(!t)continue;
    const h=tm[1]?+tm[1]:null;if(h!==null&&h>23)continue;
    const r={date:cur,h,m:num(tm[2]),t,blk};
    if(t==='breast'){
      const L=rest.match(/左\D{0,2}?(\d{1,3})/),R=rest.match(/右\D{0,2}?(\d{1,3})/);
      if(L&&+L[1]>0&&+L[1]<=120)r.lm=+L[1];if(R&&+R[1]>0&&+R[1]<=120)r.rm=+R[1];
      if(!r.lm&&!r.rm){const x=rest.match(/母乳\D{0,4}?(\d{1,3})/);if(x&&+x[1]>0&&+x[1]<=120)r.min=+x[1]}
      else r.min=(r.lm||0)+(r.rm||0);
    }
    else if(t!=='pee'&&t!=='poo'){const x=rest.match(/([0-9oO]{2,3})m/);if(x&&num(x[1])>0&&num(x[1])<=400)r.ml=num(x[1])}
    out.push(r);
  }
  /* 最初の日付見出しより前の行は前日のつづき（テキスト出力の画面の上端） */
  if(first)for(const r of out){if(r.date)break;r.date=prevDay(first)}
  return {date:first,items:out,blocks};
}
function key(x){return [x.date,x.h,x.m,x.t].join('|')}
function val(x){return x.ml?'ml'+x.ml:(x.rm||x.lm)?'s'+(x.rm||0)+','+(x.lm||0):x.min?'min'+x.min:''}
/* 同じ画像を何通りかで読んだ結果を合わせる（読み落とし対策）。量や分数は多数決 */
function combinePasses(passes,birth){
  passes.forEach(p=>resolveDates([p],birth));
  const map=new Map(),date=(passes.find(p=>p.date)||{}).date||null;
  passes.forEach((p,pi)=>{let hour=null,d=null;p.items.forEach(x=>{if(String(x.date)!==String(d)){d=x.date;hour=null}if(x.h!==null)hour=x.h;
    const y={...x,h:x.h!==null?x.h:hour},k=key(y),e=map.get(k)||{x:y,v:{},ps:new Set()};e.ps.add(pi);const v=val(x);if(v)e.v[v]=(e.v[v]||0)+1;map.set(k,e)})});
  const items=[...map.values()].map(e=>{const best=Object.entries(e.v).sort((a,b)=>b[1]-a[1])[0],r={date:e.x.date,h:e.x.h,m:e.x.m,t:e.x.t,n:e.ps.size,blk:e.x.blk};if(!r.date)r.date=null;
    if(best){const b=best[0];if(b.startsWith('ml'))r.ml=+b.slice(2);else if(b.startsWith('s')){const [rm,lm]=b.slice(1).split(',').map(Number);if(rm)r.rm=rm;if(lm)r.lm=lm;r.min=rm+lm}else r.min=+b.slice(3)}
    return r});
  return {date,items};
}
/* 複数枚：日付のない画像は他の画像やその日の日付、時の省略(:05)は前の行か他の画像から補う */
function addAge(b,a){const x=new Date(b[0],b[1]-1+a[0],b[2]+a[1]);return [x.getFullYear(),x.getMonth()+1,x.getDate()]}
function deriveBirth(shots){const votes={};for(const b of shots.flatMap(s=>s.blocks||[]))if(b.sure&&b.hdr&&b.age){
    const x=new Date(b.hdr[0],b.hdr[1]-1-b.age[0],b.hdr[2]-b.age[1]),k=[x.getFullYear(),x.getMonth()+1,x.getDate()].join('-');votes[k]=(votes[k]||0)+1}
  const best=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0];return best?best[0].split('-').map(Number):null}
function resolveDates(shots,birth){
  const blocks=shots.flatMap(s=>s.blocks||[]);
  if(!birth)birth=deriveBirth(shots);
  for(const b of blocks){b.date=(b.age&&birth)?addAge(birth,b.age):b.hdr}
  for(const s of shots){let firstBlk=null;
    for(const x of s.items){if(x.blk){x.date=x.blk.date||x.date;if(!firstBlk)firstBlk=x.blk}}
    const fb=(s.blocks||[])[0];if(fb&&fb.date){for(const x of s.items){if(x.blk)break;x.date=prevDay(fb.date)}s.date=fb.date}}
}
function mergeShots(shots,fallback,birth){
  resolveDates(shots,birth);
  const res=[];
  shots.forEach((s,i)=>{
    for(const x of s.items)if(!x.date)x.date=s.date||fallback;
    let hour=null,d=null;
    const firstH=(s.items.find(x=>x.h!==null)||{}).h;
    s.items.forEach((x,k)=>{
      if(String(x.date)!==String(d)){d=x.date;hour=null;
        if(x.h===null){let best=null;shots.forEach((o,j)=>{if(j===i)return;o.items.forEach(y=>{if(String(y.date)===String(d)&&y.h!==null&&(firstH===undefined||y.h<=firstH)&&(best===null||y.h>best))best=y.h})});hour=best}}
      if(x.h!==null)hour=x.h;if(hour===null)return;
      const y={...x,h:hour};delete y.blk;res.push(y);
    });
  });
  const seen=new Map();return res.filter(x=>{const k=key(x),o=seen.get(k);if(o){if((x.n||0)>(o.n||0))o.n=x.n;return false}seen.set(k,x);return true})
    .sort((a,b)=>new Date(a.date[0],a.date[1]-1,a.date[2],a.h,a.m)-new Date(b.date[0],b.date[1]-1,b.date[2],b.h,b.m));
}
g.BabyOCR={parseShot,mergeShots,combinePasses,deriveBirth};
})(typeof window!=='undefined'?window:globalThis);
