'use strict';
const lexicalKeys = [...new Set(CORPUS.flatMap(r=>Object.keys(r.terms)))].sort();
const chineseKeys = new Set(CORPUS.flatMap(r=>Object.values(r.terms)));
const ignored = new Set('n e c i an of on to in and for by or the via with without other non excl incl etc except as under at per is not such than any from'.split(' '));
function termsIn(text){
  return [...new Set((text.toLowerCase().match(/[a-z]+/g)||[]).filter(t=>t.length>1&&!ignored.has(t)))];
}
const collocations=new Map([['real','real estate'],['estate','real estate'],['sale','retail sale']]);
function queryKey(q){
  const text=clean(q);
  if(chineseKeys.has(text))return {key:text,reverse:true};
  if(lexicalKeys.includes(text)||collocations.has(text))return {key:text,reverse:false};
  return null;
}
function containsKey(r,key){
  if(key.reverse)return r.target_text.includes(key.key);
  if(key.key.includes(' ')||key.key.includes('-'))return r.source_text.toLowerCase().includes(key.key);
  return r.tokens.includes(key.key);
}
function variants(r,key){
  if(key.reverse)return Object.keys(r.terms).filter(en=>r.terms[en]===key.key);
  const en=r.terms[key.key]?key.key:collocations.get(key.key);
  return en&&r.terms[en]?[r.terms[en]]:[];
}
function frequencies(rows,key){
  const buckets=new Map();
  let covered=0;
  for(const row of rows){
    const options=variants(row,key);
    if(options.length)covered++;
    for(const word of options)buckets.set(word,(buckets.get(word)||0)+1);
  }
  const items=[...buckets].map(([word,n])=>({word,n})).sort((a,b)=>b.n-a.n||a.word.localeCompare(b.word));
  return {items,covered,sum:items.reduce((n,v)=>n+v.n,0)};
}
function wordButton(text,cls='linkbtn'){
  return btn('word',esc(text),keyed('word',text),cls);
}
function variantButton(key,word,text){
  return btn('variant',text,keyed('word',key.key)+' '+keyed('variant',word),'linkbtn');
}
function wordMap(key,items){
  const out=[];
  layout(items,0,0,1000,350,out);
  return '<div class="tree wordmap">'+out.map((item,i)=>{
    const attr=keyed('word',key.key)+' '+keyed('variant',item.word);
    return btn('variant',esc(item.word)+' · '+item.n,attr+' title="'+esc(item.word+' · '+item.n)+'" style="left:'+item.x/10+'%;top:'+item.y/3.5+'%;width:'+item.w/10+'%;height:'+item.h/3.5+'%;background:'+colors[i%colors.length]+'"');
  }).join('')+'</div>';
}
function wordSummary(rows,key){
  const info=frequencies(rows,key);
  if(!info.covered)return '<p>'+L('No mapped span for this selection. See the bilingual entries below.','所選詞條暫無對齊片段，可查看下方完整詞對。')+'</p>';
  const sorted=state.rank==='alpha'?[...info.items].sort((a,b)=>a.word.localeCompare(b.word)):info.items;
  const display=state.shape==='map'?wordMap(key,info.items):flowRow(key,info,rows.length);
  return '<div class="fig-controls">'+select('shape',L('View','圖表'),[['flow',L('Sankey','桑基圖')],['map',L('Frequency treemap','譯法樹圖')]])+
     select('rank',L('Rank by','排列方式'),[['freq',L('Frequency','頻次')],['alpha',L('Label','字詞')]])+'</div>'+display+
     '<p class="muted small">'+info.covered+' / '+rows.length+' '+L('entries have a mapped span. Shares count links. One entry may contain several English expressions.','筆有對齊片段。百分比按對應次數計，同一筆可含多個英文表達。')+'</p>'+
     '<div class="rank"><table><thead><tr><th>'+L('Rendering','對應詞')+'</th><th>'+L('Links','對應次數')+'</th><th>'+L('Share','比例')+'</th><th>'+L('Search','搜尋')+'</th></tr></thead><tbody>'+
     sorted.map(({word,n})=>'<tr><td>'+wordButton(word)+'</td><td>'+n+'</td><td><i style="width:'+Math.round(n/info.sum*66)+'px"></i>'+(100*n/info.sum).toFixed(1)+'%</td><td>'+variantButton(key,word,L('View pairs','看詞對'))+'</td></tr>').join('')+'</tbody></table></div>';
}
function flowRow(key,info,total){
  const h=Math.max(54,info.items.length*40),scale=(h*.60)/Math.max(info.sum,1);
  let y=h*.20;
  const bands=info.items.map(({n,word},i)=>{
     const thickness=n*scale,top=h*(i+.5)/info.items.length-thickness/2;
     const d='M 0 '+y+' C 95 '+y+' 115 '+top+' 210 '+top+' v '+thickness+' C 115 '+(top+thickness)+' 95 '+(y+thickness)+' 0 '+(y+thickness)+' Z';
     y+=thickness;
     return '<a data-act="variant" '+keyed('word',key.key)+' '+keyed('variant',word)+' href="'+route({q:key.key,variant:word,id:'',pg:'1'})+'"><title>'+esc(word)+' · '+n+'</title><path d="'+d+'" fill="#245e4e" opacity=".52"/></a>';
  }).join('');
  const outputs=info.items.map(({word,n},i)=>'<div class="target" style="border-color:#245e4e">'+wordButton(word)+variantButton(key,word,String(n))+'</div>').join('');
  return '<div class="stream"><div class="stem">'+wordButton(key.key)+(collocations.has(key.key)?'<small>'+L('In ','搭配 ')+esc(collocations.get(key.key))+'</small>':'')+'<small>'+info.covered+' / '+total+'</small></div><svg viewBox="0 0 210 '+h+'" preserveAspectRatio="none" style="height:'+h+'px">'+bands+'</svg><div class="targets">'+outputs+'</div></div>';
}
function wordView(rows){
  const key=queryKey(state.q);
  if(key)return wordSummary(filtered(true),key);
  if(state.q.trim())return '<p class="muted">'+L('See the matching entries below. Select any highlighted expression in the entry details to explore its translations.','請看下方完整詞對。點擊詞條詳情中的已對齊片段，可比較其譯法。')+'</p>';
  const byWord=new Map();
  for(const r of rows){
    for(const word of r.tokens){
      if(!byWord.has(word))byWord.set(word,[]);
      byWord.get(word).push(r);
    }
  }
  const list=[...byWord].filter(([,rs])=>rs.length>=Number(state.minimum)).sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
  const content=list.map(([word,rs])=>{
    const current={key:word,reverse:false},freq=frequencies(rs,current);
    return freq.covered?flowRow(current,freq,rs.length):'<div class="stream">'+wordButton(word)+'<span>'+L('Awaiting alignment','待對齊')+' · '+rs.length+'</span></div>';
  }).join('');
  return '<div class="rowhead">'+select('minimum',L('Minimum entries per word','每詞最少出現筆數'),[6,10,20,50].map(n=>[String(n),n]))+'<b>'+list.length+' '+L('English words','個英文詞')+'</b></div>'+
    '<p class="muted small">'+L('Select an English word to see its Chinese renderings, or select a Chinese word to see the English expressions linked to it. Select a band or count to read the pairs. The left side shows mapped entries / matching entries. Band width shows the number of linked entries.','點英文詞可查看對應的中文，點中文詞可查看與它連結的英文表達。點色帶或次數可查看完整詞對。左側數字為已對齊筆數／符合筆數。帶寬表示對應詞對的數量。')+'</p>'+
    '<div class="flowhead"><span>English</span><span>'+L('Chinese · entries','中文 · 筆數')+'</span></div>'+
    (content||'<p>'+L('No word meets this threshold in the selection.','目前篩選下沒有詞語達到此頻次。')+'</p>');
}
function graphLinks(focus,pool){
  const links=[];
  const anchor=focus.tokens;
  const chars=new Set(Object.values(focus.terms).filter(s=>s.length>=2));
  for(const r of pool){
    if(r.uid===focus.uid)continue;
    const child=r.code===focus.code&&r.unit==='included activity'&&focus.unit!=='included activity';
    const parent=r.code===focus.code&&focus.unit==='included activity'&&r.unit!=='included activity';
    const shared=anchor.filter(t=>r.tokens.includes(t));
    const zh=Object.values(r.terms).find(s=>chars.has(s));
    if(!child&&!parent&&!shared.length&&!zh)continue;
    const label=child?L('HSIC · Include','手冊列為「包括」'):parent?L('Industry title','所屬行業'):shared.length?shared.join(' · '):zh;
    links.push({r,child,parent,shared,label,score:child?100:parent?95:shared.length*8+(zh?2:0)});
  }
  links.sort((a,b)=>b.score-a.score||a.r.source_text.length-b.r.source_text.length||a.r.id-b.r.id);
  // Surface each useful word early so a long list of agents cannot hide leasing or property.
  const leading=links.filter(l=>l.child||l.parent).slice(0,4);
  for(const token of anchor.slice(0,5)){
    const examples=links.filter(l=>!leading.includes(l)&&l.shared.includes(token)&&!l.child&&!l.parent);
    const next=examples.sort((a,b)=>a.shared.length-b.shared.length ||
      Number(a.r.unit==='included activity')-Number(b.r.unit==='included activity') ||
      Number(a.r.section===focus.section)-Number(b.r.section===focus.section) ||
      a.r.source_text.length-b.r.source_text.length)[0];
    if(next)leading.push(next);
  }
  return [...leading,...links.filter(l=>!leading.includes(l))];
}
function network(focus){
  const pool=scopeRows();
  const keyword=clean(state.nkey);
  // Relevance: an "Include" / parent link ranks first. Otherwise each shared English word and each shared
  // Chinese span adds log(N / entries containing it), so sharing more words, and rarer (more specific) words,
  // makes a branch more relevant.
  const N=Math.max(pool.length,1), df=new Map(), zhDf=new Map();
  for(const r of pool)for(const t of r.tokens)df.set(t,(df.get(t)||0)+1);
  const freq=t=>df.get(t)||0;
  const focusZh=[...new Set(Object.values(focus.terms).filter(z=>z.length>=2))];
  for(const z of focusZh)zhDf.set(z,pool.filter(r=>r.target_text.includes(z)).length);
  const weight=n=>Math.log((N+1)/(Math.max(n,1)));
  const all=graphLinks(focus,pool).map(l=>{
    if(l.child||l.parent)return {...l,score:Infinity};
    const shared=l.shared;
    const zh=focusZh.filter(z=>l.r.target_text.includes(z));
    const score=shared.reduce((n,t)=>n+weight(freq(t)),0)+zh.reduce((n,z)=>n+weight(zhDf.get(z)),0);
    return {...l,shared,zh,score,label:[...shared,...zh].join(' · ')};
  }).filter(l=>(l.child||l.parent||l.shared.length||l.zh.length)&&
    (!keyword||clean(l.r.source_text+' '+l.r.target_text+' '+l.label).includes(keyword)))
    .sort((a,b)=>b.score-a.score||a.r.source_text.length-b.r.source_text.length||a.r.id-b.r.id);
  const netControls='<div class="fig-controls">'+'<label>'+L('Keyword filter for branches','分支關鍵詞過濾')+'<input type="search" data-field="nkey" value="'+esc(state.nkey)+'" placeholder="'+L('e.g. leasing, 租賃','例如 leasing、租賃')+'"></label></div>'+
    '<p class="muted small">'+L('Branches are ordered from most to least related. Activities listed under “Include” come first. After that, a branch ranks higher when it shares more English words or Chinese wording with the centre entry, and when those shared words are rarer and therefore more specific. The keyword filter updates as you type.','分支由最相關排到最不相關。手冊「包括」的活動排最前；其後，與中心詞條共用的英文字詞或中文片段越多、越少見（即越專門），排名越高。關鍵詞過濾在輸入時即時更新。')+'</p>';
  const limit=+state.limit,pg=Math.min(Math.max(1,Math.ceil(all.length/limit)),Number(state.branch));
  const shown=all.slice((pg-1)*limit,pg*limit);
  const path=state.trail.split(',').map(k=>byUid.get(k)).filter(Boolean);
  const crumbs=path.map(r=>btn('revisit',esc(r.source_text),keyed('uid',r.uid),'linkbtn')).join(' / ');
  const root='<div class="rootnode"><strong>'+esc(focus.source_text)+'</strong><span>'+esc(focus.target_text)+'</span></div>';
  const branches=shown.map(({r,label},i)=>{
    const height=100/Math.max(1,shown.length),y=(i+.5)*height;
    const path='M0 50 C40 50 50 '+y+' 100 '+y;
    return '<path d="'+path+'" fill="none" stroke="#659887" vector-effect="non-scaling-stroke" stroke-width="1.7"/>';
  }).join('');
  const nodes=shown.map(({r,label})=>btn('node','<small>'+esc(label)+'</small><strong>'+esc(r.source_text)+'</strong><span>'+esc(r.target_text)+'</span>',keyed('uid',r.uid),'neighbour')).join('');
  return netControls+(crumbs?'<div class="trail">'+crumbs+'</div>':'')+
    '<p class="muted small">'+L('An “Include” link leads to an activity listed under this industry in the HSIC manual. A word on a link is shared by the two entries. Select a branch to explore it.','「包括」連到 HSIC 手冊在該行業下列出的活動。連線上若顯示字詞，表示兩個名稱共用該字詞。點選分支可繼續探索。')+'</p>'+
    '<div class="branchgraph">'+root+'<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+branches+'</svg><div class="leaves">'+nodes+'</div></div>'+
    (!all.length?'<p>'+L('No linked entry under these filters. Try a word below or reset the selection.','這組篩選下未找到相關名稱，可試下方字詞或重設篩選。')+'</p>':'')+
    '<div class="rowhead">'+select('limit',L('Branches per view','每頁分支'),['4','6','10'].map(n=>[n,n]))+
    '<div class="pages">'+btn('branch',L('Previous','上一頁'),keyed('pg',pg-1)+(pg<=1?' disabled':''))+(all.length?((pg-1)*limit+1)+'–'+((pg-1)*limit+shown.length):0)+' / '+all.length+btn('branch',L('Next','下一頁'),keyed('pg',pg+1)+(pg*limit>=all.length?' disabled':''))+'</div></div>';
}