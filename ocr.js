/* スクショ（ピヨログ等の1日の記録画面）の読み取り結果から記録を取り出す */
(function(g){
const KINDS=[[/搾母乳/,'ebm'],[/母乳/,'breast'],[/ミ[ルル]ク|ミルフ/,'milk'],[/搾乳/,'pump'],[/[おぉ]し[っつッ]?こ/,'pee'],[/[うぅ]ん[ちぁあ]/,'poo']];
function clean(s){return s.replace(/\s+/g,'').replace(/[：]/g,':').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0))}
function num(s){return +s.replace(/[oO]/g,'0').replace(/[lI|]/g,'1')}
function parseShot(text){
  const lines=text.split('\n').map(clean).filter(Boolean),out=[];let date=null,hour=null;
  for(const l of lines){
    const dm=l.match(/(20\d\d)[\/年.-](\d{1,2})[\/月.-](\d{1,2})/);if(dm&&!date)date=[+dm[1],+dm[2],+dm[3]];
    const tm=l.match(/^(\d{1,2})?:([0-5oO][0-9oO])/)||l.match(/^()([0-5oO][0-9oO])(?=[^\d:.\/])/);if(!tm)continue;
    const rest=l.slice(tm[0].length);let t=null;
    for(const [re,k] of KINDS)if(re.test(rest)){t=k;break}
    if(!t)continue;
    let h=tm[1]?+tm[1]:null;if(h!==null&&h>23)continue;if(h!==null)hour=h;
    const r={h:h,m:num(tm[2]),t};
    if(t==='breast'){const x=rest.match(/母乳\D{0,4}?(\d{1,3})/);if(x&&+x[1]>0&&+x[1]<=120)r.min=+x[1];if(/母乳.{0,2}右/.test(rest))r.side='r';else if(/母乳.{0,2}左/.test(rest))r.side='l'}
    else if(t!=='pee'&&t!=='poo'){const x=rest.match(/([0-9oO]{2,3})m/);if(x&&num(x[1])>0&&num(x[1])<=400)r.ml=num(x[1])}
    out.push(r);
  }
  return {date,items:out};
}
/* 複数枚：時の省略(:05)は前の行、先頭なら他の画像の最後の時から補う */
function mergeShots(shots){
  const res=[];
  shots.forEach((s,i)=>{
    let hour=null;const firstH=(s.items.find(x=>x.h!==null)||{}).h;
    if(s.items.length&&s.items[0].h===null){
      let best=null;shots.forEach((o,j)=>{if(j===i||String(o.date)!==String(s.date))return;
        o.items.forEach(x=>{if(x.h!==null&&(firstH===undefined||x.h<=firstH)&&(best===null||x.h>best))best=x.h})});
      hour=best;
    }
    for(const x of s.items){if(x.h!==null)hour=x.h;if(hour===null)continue;res.push({date:s.date,h:hour,m:x.m,t:x.t,ml:x.ml,min:x.min,side:x.side})}
  });
  const seen=new Set();return res.filter(x=>{const k=[x.date,x.h,x.m,x.t].join();if(seen.has(k))return false;seen.add(k);return true})
    .sort((a,b)=>(a.h*60+a.m)-(b.h*60+b.m));
}
/* 同じ画像を何通りかで読んだ結果を合わせる（読み落とし対策）。量や分数は多数決 */
function combinePasses(passes){
  const map=new Map(),date=(passes.find(p=>p.date)||{}).date||null;
  passes.forEach(p=>{let hour=null;p.items.forEach(x=>{if(x.h!==null)hour=x.h;const h=x.h!==null?x.h:hour;const k=h+'|'+x.m+'|'+x.t;
    const e=map.get(k)||{h,m:x.m,t:x.t,v:{},sd:{}};if(x.side)e.sd[x.side]=(e.sd[x.side]||0)+1;const val=x.ml?'ml'+x.ml:x.min?'min'+x.min:'';if(val)e.v[val]=(e.v[val]||0)+1;map.set(k,e)})});
  const items=[...map.values()].map(e=>{const best=Object.entries(e.v).sort((a,b)=>b[1]-a[1])[0];const r={h:e.h,m:e.m,t:e.t};
    if(best){if(best[0].startsWith('ml'))r.ml=+best[0].slice(2);else r.min=+best[0].slice(3)}const sd=Object.entries(e.sd).sort((a,b)=>b[1]-a[1])[0];if(sd)r.side=sd[0];return r});
  items.sort((a,b)=>(a.h===null?-1:a.h*60+a.m)-(b.h===null?-1:b.h*60+b.m));
  return {date,items};
}
g.BabyOCR={parseShot,mergeShots,combinePasses};
})(typeof window!=='undefined'?window:globalThis);
