(()=>{'use strict';const $=id=>document.getElementById(id);const nf=new Intl.NumberFormat('en');let generation=0,report=null,issues=[],issuePage=0,decision=null;const ISSUE_PAGE_SIZE=25;const put=(id,v)=>$(id).textContent=String(v);
for(let i=0;i<48;i++){const tile=document.createElement('span');tile.className='tile';tile.style.animationDelay=Math.min(i*9,300)+'ms';$('pattern').append(tile)}
function reset(){document.body.classList.remove('has-results');decision=null;$('review-download').disabled=true;report=null;issues=[];issuePage=0;$('issue-filter').value='all';$('issue-rows').replaceChildren();put('issue-count','');$('issue-prev').disabled=true;$('issue-next').disabled=true;$('results').hidden=true;$('empty').hidden=false;$('export').disabled=true;$('columns').replaceChildren();$('column-filter').value='all';$('column-sort').value='source';put('column-count','');$('quality-checks').replaceChildren();put('quality-error','');put('quality-status','Not evaluated');$('quality-status').dataset.status='unknown';for(const id of ['rows','complete','duplicates','malformed','width','valid','missing','blank','headerdupes'])put(id,'—');}
function status(message,error=false){put('status',message);$('status').classList.toggle('error',error)}
function renderColumns(){if(!report)return;const data=report;const filter=$('column-filter').value,sort=$('column-sort').value;const visible=data.columnSummary.filter(c=>filter==='all'||(filter==='issues'&&(c.missing>0||c.blankHeader||c.duplicateHeader))||(filter==='missing'&&c.missing>0)||(filter==='headers'&&(c.blankHeader||c.duplicateHeader)));if(sort==='missing'||sort==='coverage')visible.sort((a,b)=>b.missing-a.missing||a.column-b.column);$('columns').replaceChildren();put('column-count',visible.length+' of '+data.columns+' columns shown');for(const c of visible){const tr=document.createElement('tr');for(const [i,v] of [c.column,c.blankHeader?'Blank':c.duplicateHeader?'Duplicate':'OK',c.filled,c.missing].entries()){const td=document.createElement('td');td.textContent=v;if(i>1)td.className='num';tr.append(td)}const td=document.createElement('td');const pct=data.validRows?c.filled/data.validRows:null;const track=document.createElement('div');track.className='track';const bar=document.createElement('div');bar.className='bar';bar.style.width=(pct===null?0:pct*100)+'%';track.setAttribute('aria-hidden','true');track.append(bar);td.append(track,document.createTextNode(pct===null?'N/A':(pct*100).toFixed(1)+'%'));tr.append(td);$('columns').append(tr)}if(!visible.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.textContent='No columns match this filter.';tr.append(td);$('columns').append(tr)}}
function renderIssues(){
 const kind=$('issue-filter').value;
 const filtered=kind==='all'?issues:issues.filter(i=>i.type===kind);
 const maxPage=Math.max(0,Math.ceil(filtered.length/ISSUE_PAGE_SIZE)-1);
 issuePage=Math.min(issuePage,maxPage);
 const start=issuePage*ISSUE_PAGE_SIZE;
 const visible=filtered.slice(start,start+ISSUE_PAGE_SIZE),tbody=$('issue-rows');
 tbody.replaceChildren();
 for(const issue of visible){
  const detail=issue.type==='duplicate'?'Matches data record '+issue.firstRecord:issue.type==='malformed'?'Expected '+issue.expectedColumns+' fields; found '+issue.actualColumns:'Empty columns: '+issue.columns.join(', ');
  const tr=document.createElement('tr');
  for(const value of [issue.record,({duplicate:'Repeated record',malformed:'Incorrect field count',missing:'Missing values'})[issue.type],detail]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}
  tbody.append(tr);
 }
 if(!visible.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=3;td.textContent='No matching record issues.';tr.append(td);tbody.append(tr);}
 put('issue-count',filtered.length?(start+1)+'–'+Math.min(start+ISSUE_PAGE_SIZE,filtered.length)+' of '+filtered.length+' issues':'0 issues');
 $('issue-prev').disabled=issuePage===0;$('issue-next').disabled=issuePage>=maxPage;
}
$('issue-filter').addEventListener('change',()=>{issuePage=0;renderIssues()});
$('issue-prev').addEventListener('click',()=>{issuePage=Math.max(0,issuePage-1);renderIssues()});
$('issue-next').addEventListener('click',()=>{issuePage++;renderIssues()});
const policyFields=['min-completeness','max-duplicates','max-malformed'];
function renderQuality(){decision=null;$('review-download').disabled=true;if(!report)return;const target=$('quality-checks');target.replaceChildren();put('quality-error','');let result;try{const values=policyFields.map(id=>$(id).valueAsNumber);result=DataVault.evaluateQuality(report,{minCompleteness:values[0],maxDuplicates:values[1],maxMalformed:values[2]})}catch(e){put('quality-status','Invalid criteria');$('quality-status').dataset.status='unknown';put('quality-error',e.message);return}
 decision=result;$('review-download').disabled=false;
 const labels={completeness:'Completeness',duplicates:'Duplicate rows',malformed:'Malformed rows',headers:'Header issues'};const state={pass:'Passed',fail:'Failed',unknown:'Not evaluated'};
 put('quality-status',result.status==='pass'?'Meets criteria':result.status==='fail'?'Needs correction':'Insufficient data');$('quality-status').dataset.status=result.status;
 for(const check of result.checks){const box=document.createElement('div');box.className='quality-check';box.dataset.status=check.status;const heading=document.createElement('strong');heading.textContent=labels[check.id]+' · '+state[check.status];const detail=document.createElement('span');const actual=check.actual===null?'N/A':check.id==='completeness'?check.actual.toFixed(1)+'%':String(check.actual);detail.textContent='Actual '+actual+' · '+(check.id==='completeness'?'minimum '+check.required+'%':'maximum '+check.required);box.append(heading,detail);target.append(box)}
}
function render(data){report=data;for(const [id,value] of [['rows',data.rows],['duplicates',data.duplicateRows],['malformed',data.malformedRows],['width',data.columns],['valid',data.validRows],['missing',data.missingCells],['blank',data.blankHeaders],['headerdupes',data.duplicateHeaderColumns]])put(id,nf.format(value));put('complete',data.completeness===null?'N/A':(data.completeness*100).toFixed(1)+'%');renderColumns();renderQuality();renderIssues();document.body.classList.add('has-results');$('results').hidden=false;$('empty').hidden=true;$('export').disabled=false;$('clear').disabled=false;status('Audit complete. Review summary metrics below.')}
function run(text){try{const inspection=DataVault.inspectCSV(text);issues=inspection.issues;issuePage=0;render(inspection.report)}catch(e){reset();$('clear').disabled=false;status(e.message,true)}}
for(const id of policyFields)$(id).addEventListener('input',renderQuality);
$('column-filter').addEventListener('change',renderColumns);$('column-sort').addEventListener('change',renderColumns);
$('demo').addEventListener('click',()=>{generation++;$('file').value='';reset();run('ID,Category,Amount,Status\nA01,Office,100,Done\nA02,Travel,,Pending\nA01,Office,100,Done\nA03,Training,50\nA04,,0,Done')});
$('file').addEventListener('change',async()=>{const file=$('file').files[0];if(!file)return;const token=++generation;reset();$('clear').disabled=false;status('Reading CSV locally…');try{if(file.size>2_000_000)throw new Error('File exceeds 2 MB.');const text=await file.text();if(token!==generation)return;run(text)}catch(e){if(token===generation)status(e.message,true)}});
$('clear').addEventListener('click',()=>{generation++;$('file').value='';reset();$('clear').disabled=true;status('Cleared. No audit data is retained by the app.')});
$('export').addEventListener('click',()=>{if(!report)return;const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='datavault-summary.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$('review-download').addEventListener('click',()=>{if(!report||!decision)return;const html=DataVault.buildReviewDocument(report,decision.policy);const blob=new Blob([html],{type:'text/html;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='datavault-quality-review.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
})();
