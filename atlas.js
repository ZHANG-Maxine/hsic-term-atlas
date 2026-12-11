'use strict';
const sections={
 F:['Construction','建造'],H:['Transportation, storage, postal and courier services','運輸、倉庫、郵政及速遞服務'],J:['Information and communications','資訊及通訊'],L:['Real estate activities','地產活動'],G:['Import/export, wholesale and retail trades','進出口貿易、批發及零售業'],K:['Financing and insurance','金融及保險活動'],M:['Professional, scientific and technical activities','專業、科學及技術活動'],N:['Administrative and support service activities','行政及支援服務活動'],O:['Public administration','公共行政']
};
const cats={literal:['Literal','直譯'],modulation:['Modulation','視角轉換'],economy:['Economy','簡省'],explicitation:['Explicitation','顯化'],amplification:['Amplification','增詞'],transposition:['Transposition','詞類轉換']};
const views={flow:['Translation choices','單詞譯法'],tree:['Translation procedure heatmap','翻譯程序熱圖'],net:['Related-term network','相關術語網絡']};
const pages={explore:['Explore','探索'],codebook:['Codebook','分類手冊'],report:['Learning report','學習報告'],ai:['AI declaration','AI 聲明']};
const colors=['#245e4e','#3c725f','#79602b','#526e83','#735b67','#586c41'];

const entries=CORPUS.map(r=>({...r,tokens:termsIn(r.source_text),primary:r.category.match(/\(([a-z]+)\)/)?.[1]}));
const byUid=new Map(entries.map(r=>[r.uid,r]));
const defaults={page:'explore',lang:'en',v:'net',shape:'flow',variant:'',rank:'freq',remark:'',q:'',section:'',cat:'',check:'',id:'',mode:'count',pg:'1',sort:'index',minimum:'6',limit:'6',branch:'1',trail:'',unit:'',industry:'',industryView:'blocks',nkey:''};
let state;
function restore(){
 const raw=new URLSearchParams(location.hash.slice(1));
 state={...defaults};
 for(const key of Object.keys(defaults))if(raw.has(key))state[key]=raw.get(key).slice(0,350);
 for(const [key,obj] of Object.entries({page:pages,v:views,section:sections,cat:cats})){
  if(!Object.hasOwn(obj,state[key]))state[key]=defaults[key];
 }
 for(const [k,vals] of Object.entries({lang:['en','zh'],shape:['flow','map'],mode:['count','pct'],minimum:['6','10','20','50'],limit:['4','6','10'],unit:['','example','title'],industryView:['blocks','heat'],check:['','yes','no']})){
  if(!vals.includes(state[k]))state[k]=defaults[k];
 }
 state.remark='';
 if(!queryKey(state.q))state.variant='';
 state.branch=String(Math.max(1,parseInt(state.branch)||1));
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const L=(en,zh)=>state.lang==='zh'?zh:en;
const name=a=>L(...a),catName=k=>name(cats[k]);
function route(changes={}){const out=new URLSearchParams();for(const [k,v] of Object.entries({...state,...changes}))if(v&&v!==defaults[k])out.set(k,v);return '#'+(out.toString()||'page=explore')}
function change(values,replace=false){const next=route(values);if(location.hash!==next)history[replace?'replaceState':'pushState'](null,'',next);restore();render()}
const opt=(val,label,current)=>'<option value="'+esc(val)+'"'+(val===current?' selected':'')+'>'+esc(label)+'</option>';
const select=(key,caption,list)=>'<label>'+caption+'<select data-field="'+key+'">'+list.map(([v,l])=>opt(v,l,state[key])).join('')+'</select></label>';
const btn=(act,txt,attr='',cls='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+attr+'>'+txt+'</button>';
const keyed=(key,val)=>'data-'+key+'="'+esc(val)+'"';
const secName=k=>k+' · '+name(sections[k]);
const clean=s=>s.normalize('NFKC').toLocaleLowerCase().trim();

function scopeRows(){
 return entries.filter(r=>
  (!state.industry||r.code.startsWith(state.industry))&&(!state.section||state.section===r.section)&&(!state.cat||state.cat===r.primary)&&
  (!state.check||state.check===r.human_checked)&&
  (!state.unit||(state.unit==='example'?r.unit==='included activity':r.unit!=='included activity'))&&
  (!state.remark||(state.remark==='yes'?Boolean(r.remark.trim()):state.remark==='no'?!r.remark.trim():state.remark===r.uid))
 );
}
function filtered(ignoreVariant=false){
 const key=queryKey(state.q),query=clean(state.q),words=query.split(/\s+/).filter(Boolean);
 return scopeRows().filter(r=>{
  if(key&&!ignoreVariant&&state.variant&&!variants(r,key).includes(state.variant))return false;
  if(key)return containsKey(r,key);
  return words.every(w=>clean(r.source_text+' '+r.target_text+' '+r.code).includes(w));
 });
}
function focusFor(rows){
 return rows.find(r=>r.uid===state.id)||
  rows.find(r=>clean(r.source_text)===clean(state.q)||r.target_text===state.q)||
  rows[0];
}
function corpusHeading(){
 const stats=[[entries.length,L('term pairs','組詞對')],[Object.keys(sections).length,L('industry sections','個主類')],[lexicalKeys.length,L('aligned expressions','個已對齊的詞語')]];
 return '<section class="hero"><div class="wrap heroin"><div><div class="over">'+L('Hong Kong Standard Industrial Classification · 2.0','香港標準行業分類 · 2.0')+'</div><h1>'+L('Industry terms in translation','香港行業名稱譯析')+'</h1><p>'+L('Compare official industry names and explore how their Chinese translations are formed.','並排比較官方行業名稱，探查中譯如何表達不同的經濟活動。')+'</p></div><div class="stats">'+stats.map(([n,x])=>'<div><strong>'+n+'</strong><span>'+x+'</span></div>').join('')+'</div></div></section>';
}
function searchBar(){
 const all=L('All','全部');
 return '<div class="controls"><label>'+L('Search terms or HSIC codes','搜尋詞條或 HSIC 編碼')+'<input id="query" type="search" value="'+esc(state.q)+'" placeholder="'+L('e.g. financial, 牌照, 644000','例如 financial、牌照、644000')+'"></label>'+
 select('section',L('Industry section','行業主類'),[['',all],...Object.keys(sections).sort().map(k=>[k,secName(k)])])+
 select('cat',L('Primary procedure','主要翻譯程序'),[['',all],...Object.keys(cats).map(k=>[k,catName(k)])])+
 select('check',L('Human check','人工核對'),[['',all],['yes',L('Checked','已核對')],['no',L('Unchecked','未核對')]])+btn('clear',L('Reset','重設'))+'</div>';
}
function heatmap(rows){
 const activeS=Object.keys(sections).sort().filter(k=>!state.section||state.section===k);
 const activeC=Object.keys(cats).filter(k=>!state.cat||state.cat===k);
 const counts={};for(const r of rows){const d=counts[r.section]??={total:0};d.total++;d[r.primary]=(d[r.primary]||0)+1}
 const frequency=new Map();
 for(const row of rows){
  if(!frequency.has(row.section))frequency.set(row.section,new Map());
  const words=frequency.get(row.section);
  for(const word of Object.keys(row.terms))words.set(word,(words.get(word)||0)+1);
 }
 function ranked(section){
  return [...(frequency.get(section)||[])].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 }
 function termButton(section,[word,n]){
  return btn('heatterm',esc(word)+' · '+n,keyed('word',word)+' '+keyed('section',section),'chip');
 }
 if(state.section&&state.cat){
  const ranking=ranked(state.section);
  const top=ranking.slice(0,20), maxWord=top[0]?.[1]||1;
  return '<div class="rowhead"><strong>'+esc(secName(state.section))+' · '+catName(state.cat)+'</strong>'+btn('heatoverview',L('Back to heatmap','返回熱圖'))+'</div><h3>'+L('Most frequent aligned English expressions in this selection','此篩選範圍內最常見的已對齊英文詞語')+'</h3><div class="wordtools">'+top.map(([word,n])=>{const strength=n/maxWord;return btn('heatterm',esc(word)+' · '+n,keyed('word',word)+' '+keyed('section',state.section)+' style="background:rgba(20,100,70,'+(0.12+0.75*strength)+');color:'+(strength>.55?'white':'#18372a')+'"','chip')}).join('')+'</div><p>'+L('Counts cover entries in this selection where the expression is aligned with Chinese. Select an expression to inspect its entries.','數字是在目前篩選範圍內，該英文詞語已與中文對齊的詞條數。點選詞語可查看詞條。')+'</p>';
 }
 const pct=state.mode==='pct';
 const max=Math.max(1,...activeS.flatMap(s=>activeC.map(c=>counts[s]?.[c]||0)));
 let table='<div class="scroll"><table class="heat"><thead><tr><th>'+L('Section','主類')+'</th>'+activeC.map(c=>'<th>'+catName(c)+'</th>').join('')+'<th>Σ</th><th>'+L('Top aligned English expression','最常見已對齊英文詞語')+'</th></tr></thead><tbody>';
 for(const s of activeS){
   const d=counts[s]||{total:0};table+='<tr><th>'+btn('section',s,keyed('section',s)+' title="'+esc(secName(s))+'"','sector')+'</th>';
   for(const c of activeC){
     const n=d[c]||0, fraction=n/(d.total||1);
     const val=pct?(100*fraction).toFixed(1)+'%':n;
     const strength=pct?fraction:Math.sqrt(n/max);
     const rgb=[235-209*strength,243-147*strength,232-160*strength].map(Math.round);
     table+='<td>'+(n?btn('cell',val,keyed('cat',c)+' '+keyed('section',s)+' aria-label="'+esc(secName(s)+' · '+catName(c)+' · '+val)+'" style="background:rgb('+rgb.join(',')+');color:'+(strength>.57?'white':'#18372a')+'"'):'<span class="zero">'+val+'</span>')+'</td>';
   }const rank=ranked(s);const top=rank.filter(item=>item[1]===rank[0][1]);table+='<td>'+d.total+'</td><td>'+ (top.map(item=>termButton(s,item)).join(' ')||'—')+'</td></tr>';
 }
 return '<div class="fig-controls">'+select('mode',L('Measure','顯示方式'),[['count',L('Entry count','詞條數')],['pct',L('Within-section share','主類內百分比')]])+'</div>'+table+'</tbody></table></div><p class="muted small">'+L('Darker cells indicate higher values. Select a cell to see its bilingual entries. Σ counts entries in the current section and filters.','色深代表數值較高。點選格子查看對應詞條。Σ 是目前篩選下各主類的詞條總數。')+'</p>';
}
function layout(items,x,y,w,h,out){
 if(!items.length)return;
 if(items.length===1){out.push({...items[0],x,y,w,h});return}
 const total=items.reduce((n,k)=>n+k.n,0);
 let best=1,sum=0,dist=Infinity;
 for(let i=0;i<items.length-1;i++){sum+=items[i].n;const d=Math.abs(total-2*sum);if(d<dist){dist=d;best=i+1}}
 const a=items.slice(0,best),b=items.slice(best),fraction=a.reduce((n,k)=>n+k.n,0)/total;
 if(w>=h){layout(a,x,y,w*fraction,h,out);layout(b,x+w*fraction,y,w*(1-fraction),h,out)}
 else{layout(a,x,y,w,h*fraction,out);layout(b,x,y+h*fraction,w,h*(1-fraction),out)}
}

function detail(r){
 if(!r)return '<aside class="panel detail">'+L('No entry selected.','沒有選取詞條。')+'</aside>';
 const url=r.source.match(/https:\/\/www\.statistics\.gov\.hk\/[^\s]+/)?.[0];
 const kind=r.unit==='included activity'?L('Activity listed under “Include”','手冊「包括」的活動例子'):L('Industry title','行業名稱');
 const aligned=Object.keys(r.terms).map(k=>btn('word',esc(k)+' · '+esc(r.terms[k]),keyed('word',k),'chip')).join('');
 return '<aside class="panel detail"><div class="detail-label">'+kind+'</div><div class="meta">HSIC '+r.code+' · '+r.section+'</div>'+
   '<h3>'+esc(r.source_text)+'</h3><p>'+esc(r.target_text)+'</p><p>'+catName(r.primary)+'</p>'+
   (state.v==='net'?'':btn('node',L('Explore related terms','探索相關詞條'),keyed('uid',r.uid)))+
   (state.v==='tree'?'':btn('view',name(views.tree),keyed('v','tree')))+(state.v!=='flow'&&aligned?'<div class="wordtools"><strong>'+name(views.flow)+'</strong> '+aligned+'</div>':'')+
   (r.classification_reason?'<details><summary>'+L('Coding and review','分類及核對記錄')+'</summary><p>'+esc(r.category)+'</p><p>'+esc(r.classification_reason)+'</p></details>':'')+
   '<p><a href="'+esc(url)+'" target="_blank" rel="noopener">'+L('Official source · PDF p. ','官方來源 · PDF 頁 ')+r.page+'</a></p><details><summary>'+L('Full source','完整出處')+'</summary><p class="small">'+esc(r.source)+'</p></details></aside>';
}
function markedTitle(r,english){
 const text=english?r.source_text:r.target_text;
 const key=queryKey(state.q);
 if(!key)return esc(text);
 const spans=(english===!key.reverse?[key.key]:variants(r,key)).sort((a,b)=>b.length-a.length);
 if(!spans.length)return esc(text);
 const pattern=spans.map(s=>s.replace(/[.*+?^$}{()|[\]\\]/g,'\\$&')).join('|');
 const re=new RegExp(english?'\\b(?:'+pattern+')\\b':pattern,english?'ig':'g');
 let start=0,html='';
 for(const hit of text.matchAll(re)){html+=esc(text.slice(start,hit.index))+'<mark>'+esc(hit[0])+'</mark>';start=hit.index+hit[0].length}
 return html+esc(text.slice(start));
}
function resultPage(rows){
 const key=state.sort.replace(/^-/,''),sign=state.sort.startsWith('-')?-1:1;
 const sorted=rows.slice();if(['code','source_text','target_text','primary','section','human_checked'].includes(key))sorted.sort((a,b)=>sign*String(a[key]).localeCompare(String(b[key]),key==='target_text'?'zh-HK':'en'));
 const total=Math.max(1,Math.ceil(rows.length/12)),page=Math.min(total,Math.max(1,parseInt(state.pg)||1));
 return {visible:sorted.slice((page-1)*12,page*12),page,total};
}
function grid(rows,results,selected){
 const {visible,page,total}=results;
 const key=state.sort.replace(/^-/,'');
 const sign=state.sort.startsWith('-')?-1:1;
 const headers=[['code','HSIC'],['source_text',L('English name','英文名稱')],['target_text',L('Chinese name','中文名稱')],['primary',L('Procedure','翻譯程序')],['section',L('Section','主類')],['human_checked',L('Checked','已核對')]];
 return '<section id="gridtop" tabindex="-1" class="panel gridarea"><div class="rowhead"><div><div class="over" style="color:#496454">HSIC 2.0</div><h2>'+L('Matching terms','符合條件的詞條')+'</h2></div><div class="actions"><b id="matchcount">'+rows.length+' / '+entries.length+'</b>'+btn('csv',L('Export CSV','匯出 CSV'),rows.length?'':'disabled')+'</div></div>'+'<div class="scroll"><table class="grid"><thead><tr>'+headers.map(([k,h])=>'<th aria-sort="'+(key===k?(sign===1?'ascending':'descending'):'none')+'">'+btn('sort',h+(key===k?(sign===1?' ↑':' ↓'):''),keyed('sort',k))+'</th>').join('')+'</tr></thead><tbody>'+visible.map(r=>'<tr class="'+(r.uid===selected?.uid?'sel':'')+'"><td class="meta">'+r.code+'</td><td>'+btn('focus',markedTitle(r,true),keyed('uid',r.uid),'linkbtn')+'</td><td>'+(state.v==='net'?btn('focus',markedTitle(r,false),keyed('uid',r.uid),'linkbtn'):markedTitle(r,false))+'</td><td>'+catName(r.primary)+'</td><td>'+esc(r.section)+'</td><td>'+(r.human_checked==='yes'?L('Yes','是'):L('No','否'))+'</td></tr>').join('')+'</tbody></table></div><div class="pages">'+btn('pg','‹',keyed('pg',page-1)+' aria-label="'+L('Previous page','上一頁')+'" '+(page===1?'disabled':''))+page+' / '+total+btn('pg','›',keyed('pg',page+1)+' aria-label="'+L('Next page','下一頁')+'" '+(page===total?'disabled':''))+'</div></section>';
}

function dashboard(){
 const rows=filtered(),results=resultPage(rows),isNetwork=state.v==='net';
 const active=Boolean(clean(state.q)||state.section||state.cat||state.unit||state.check||state.remark||state.id);
 const focus=isNetwork?(active?(rows.find(r=>r.uid===state.id)||results.visible[0]):undefined):focusFor(rows);
 const questions={net:L('What does this activity include, and where else do its words appear?','這項活動包括甚麼？哪些其他名稱也用到相同字詞？'),tree:L('Which translation procedures recur in each industry section? Switch between counts and within-section percentages, and select a cell to see its bilingual pairs.','各行業主類常用哪些翻譯程序？可切換筆數與主類內百分比，點選格子即可查看支持該數字的中英詞對。'),flow:L('Which Chinese expressions correspond to a word, and which English terms share that rendering?','一個英文詞有哪些中文表達？這些中譯還對應哪些英文詞？')};
 const tabs=['net','flow','tree'].map(v=>btn('view',name(views[v]),keyed('v',v)+' aria-pressed="'+(state.v===v)+'"',state.v===v?'on':'')).join('');
 const filters=select('unit',L('Entries','收錄範圍'),[['',L('All pairs','全部詞對')],['title',L('Industry titles','行業名稱')],['example',L('Activities listed under “Include”','手冊「包括」的活動例子')]]);
 const variant=state.variant?btn('variantclear',esc(state.variant)+' ×'):'';
 const tabsBar='<div class="tabs">'+tabs+'</div>';
 const controls='<div class="scopebar">'+filters+variant+(state.industry?btn('industryclear',L('Clear industry selection','清除行業選擇')):'')+(isNetwork?'':btn('results',L('Matching entries','符合詞條')+' · '+rows.length))+'</div>';
 const top=corpusHeading()+'<div class="wrap">'+tabsBar+searchBar()+controls;
 if(isNetwork&&!active)return top+'<section class="panel"><h2>'+L('Related-term network','相關術語網絡')+'</h2><p>'+L('Search for a term or HSIC code, or choose a filter to see matching terms and their connections.','輸入詞語或 HSIC 編碼，或選擇篩選條件，即可查看符合的詞條及其關係圖。')+'</p></section></div>';
 const table=grid(rows,results,focus);
 const empty='<p class="empty">'+L('No matching entries. Try a different term or change the filters.','沒有符合的詞條。請更改搜尋字詞或篩選條件。')+'</p>';
 if(isNetwork&&!focus)return top+table+empty+'</div>';
 const fig=!rows.length?empty:isNetwork?network(focus):state.v==='flow'?wordView(rows):heatmap(rows);
 const chart='<div class="shelf'+(state.v==='tree'?' wide':'')+'"><section class="panel chartbody" id="figure" tabindex="-1"><h2 class="charttitle">'+name(views[state.v])+'</h2><p class="caption">'+questions[state.v]+'</p>'+fig+'</section>'+detail(focus)+'</div>';
 return top+(isNetwork?table+chart:chart+table)+'</div>';
}
function render(){
 document.documentElement.lang=L('en','zh-Hant');document.title=name(pages[state.page])+' · HSIC Term Atlas';
 document.querySelector('.brand').href=route({page:'explore'});
 document.querySelector('#navigation').innerHTML=Object.keys(pages).map(k=>'<a '+(state.page===k?'class="on" aria-current="page"':'')+' href="'+route({page:k})+'">'+name(pages[k])+'</a>').join('');
 document.querySelector('#language').textContent=L('繁體中文','English');
 document.querySelector('#main').innerHTML=state.page==='explore'?dashboard():readingPage(state.page);
 document.querySelector('#credit').innerHTML=L('HSIC 2.0 names, codes and activity examples © HKSAR Government. Source: Census and Statistics Department website. Corpus selection, translation labels and word alignments are the project’s annotations.','HSIC 2.0 名稱、編碼及活動例子的知識產權屬香港特別行政區政府，資料取自政府統計處網站。選錄、翻譯技巧及詞語對齊由本項目編訂。')+' <a href="https://www.censtatd.gov.hk/en/page_31.html">'+L('Source terms','使用條款')+'</a>';
}
function exportRows(){
 const fields=['source_text','target_text','category','human_checked','classification_reason','source','remark','section','code','unit','id'];
 const escapeCell=v=>'"'+String(v).replaceAll('"','""')+'"';
 const labels=[...fields,'key_term alignments (EN → 繁中)'];
 const content=[labels,...filtered().map(r=>[...fields.map(k=>r[k]),Object.keys(r.terms).map(k=>k+' → '+r.terms[k]).join(' | ')])].map(row=>row.map(escapeCell).join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8'}));a.download='hsic-filtered-terms.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function jump(id){const el=document.getElementById(id);if(el){el.scrollIntoView({block:'start'});el.focus({preventScroll:true})}}
document.querySelector('#language').onclick=()=>change({lang:L('zh','en')});

const fresh={id:'',trail:'',branch:'1',pg:'1'};
function showFigure(){
 const box=document.getElementById('figure');
 if(box&&box.getBoundingClientRect().top<0)box.scrollIntoView({block:'start'});
}
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-act]');
 if(!el)return;
 event.preventDefault();
 const d=el.dataset;
 switch(d.act){
  case 'view':change({v:d.v,branch:'1'});break;
  case 'clear':change({...defaults,lang:state.lang,v:state.v});break;
  case 'industry':change({...fresh,section:d.section,industry:d.code});break;
  case 'industryclear':change({...fresh,industry:'',section:''});break;
  case 'heatoverview':change({...fresh,section:'',cat:''});break;
  case 'heatterm':change({...fresh,q:d.word,section:d.section,variant:'',v:'flow'});break;
  case 'cell':change({...fresh,section:d.section,cat:d.cat});break;
  case 'section':change({...fresh,section:d.section});break;
  case 'node':case 'revisit':{
   const target=byUid.get(d.uid);
   if(!target)return;
   const prior=state.trail.split(',').filter(Boolean);
   const rows=filtered();
   const origin=state.v==='net'?(rows.find(r=>r.uid===state.id)||resultPage(rows).visible[0]):focusFor(rows);
   const trail=d.act==='revisit'?prior.slice(0,prior.indexOf(d.uid)):
    [...prior,origin?.uid].filter(id=>id&&id!==d.uid).slice(-5);
   change({...fresh,v:'net',q:target.source_text,id:target.uid,trail:trail.join(','),variant:''});
   showFigure();break;
  }
  case 'word':change({...fresh,v:'flow',q:d.word,variant:''});showFigure();break;
  case 'variant':change({...fresh,q:d.word,variant:d.variant});jump('gridtop');break;
  case 'variantclear':change({...fresh,variant:''});break;
  case 'focus':change({id:d.uid,branch:'1',trail:''});if(state.v==='net')jump('figure');else document.querySelector('.detail').scrollIntoView({block:'nearest'});break;
  case 'branch':change({branch:d.pg});showFigure();break;
  case 'sort':change({...fresh,sort:state.sort===d.sort?'-'+d.sort:d.sort,pg:'1'});break;
  case 'pg':change({...fresh,pg:d.pg});jump('gridtop');break;
  case 'results':jump('gridtop');break;
  case 'csv':exportRows();break;
 }
});
document.addEventListener('keydown',ev=>{if((ev.key==='Enter'||ev.key===' ')&&ev.target.matches('.sunburst [data-act]')){ev.preventDefault();ev.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
document.addEventListener('change',ev=>{
 const k=ev.target.dataset.field;if(!k)return;
 const reset=['cat','section','check','remark','unit'].includes(k)?fresh:{};
 if(ev.target.tagName==='INPUT')return;
 if(k==='section')reset.industry='';
 change({...reset,[k]:ev.target.value,branch:'1'});
 document.querySelector('[data-field="'+k+'"]')?.focus({preventScroll:true});
});
function updateQuery(el){
 const val=el.value,at=el.selectionStart;
 change({q:val,variant:'',...fresh},true);
 const input=document.getElementById('query');input.focus({preventScroll:true});try{input.setSelectionRange(at,at)}catch{}
}
function updateBranchKey(el){
 const val=el.value,at=el.selectionStart;
 change({nkey:val.slice(0,60),branch:'1'},true);
 const input=document.querySelector('[data-field="nkey"]');if(input){input.focus({preventScroll:true});try{input.setSelectionRange(at,at)}catch{}}
}
document.addEventListener('input',ev=>{if(ev.isComposing)return;if(ev.target.id==='query')updateQuery(ev.target);else if(ev.target.dataset.field==='nkey')updateBranchKey(ev.target)});
document.addEventListener('compositionend',ev=>{if(ev.target.id==='query')updateQuery(ev.target);else if(ev.target.dataset.field==='nkey')updateBranchKey(ev.target)});
window.addEventListener('hashchange',()=>{const oldPage=state.page;restore();render();if(oldPage!==state.page)window.scrollTo(0,0)});
restore();render();
