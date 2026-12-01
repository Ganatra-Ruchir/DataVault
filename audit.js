/* DataVault — local CSV audit. No network, storage or raw-value output. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DataVault=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const MAX_CHARS=2_000_000, MAX_ROWS=20_001, MAX_COLS=100;
function parseCSV(input){
 if(typeof input!=='string')throw new TypeError('CSV must be text.');
 if(input.length>MAX_CHARS)throw new Error('CSV exceeds the 2 million character limit.');
 const text=input.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',state='plain',touched=false;
 const finishField=()=>{row.push(field);if(row.length>MAX_COLS)throw new Error('CSV exceeds 100 columns.');field='';state='plain';};
 const finishRow=()=>{finishField();if(touched||row.length>1||row[0]!==''){rows.push(row);if(rows.length>MAX_ROWS)throw new Error('CSV exceeds 20,000 data rows.');}row=[];touched=false;};
 for(let i=0;i<text.length;i++){
  const c=text[i];if(state==='quoted'){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else state='closed';}else field+=c;continue;}
  if(c===','){touched=true;finishField();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finishRow();continue;}
  if(state==='closed')throw new Error('Unexpected character after a closing quote.');
  if(c==='"'){if(field!=='')throw new Error('Unexpected quote in an unquoted field.');state='quoted';touched=true;}
  else{field+=c;touched=true;}
 }
 if(state==='quoted')throw new Error('Unclosed quoted field.');
 if(touched||row.length||field!=='')finishRow();
 if(!rows.length)throw new Error('CSV is empty. Include a header row.');
 return rows;
}
function auditCSV(text){
 const [headers,...rows]=parseCSV(text);const width=headers.length;
 const normalized=headers.map(h=>h.trim().toLowerCase());const counts=new Map();
 for(const h of normalized)counts.set(h,(counts.get(h)||0)+1);
 const columns=headers.map((h,i)=>({column:i+1,blankHeader:!h.trim(),duplicateHeader:!!normalized[i]&&counts.get(normalized[i])>1,missing:0,filled:0}));
 let valid=0,ragged=0,duplicates=0;const seen=new Set();
 for(const row of rows){
  if(row.length!==width){ragged++;continue;}
  valid++;const key=JSON.stringify(row);if(seen.has(key))duplicates++;else seen.add(key);
  row.forEach((v,i)=>{if(v.trim()==='')columns[i].missing++;else columns[i].filled++;});
 }
 const total=valid*width,missing=columns.reduce((s,c)=>s+c.missing,0);
 return {version:1,rows:rows.length,columns:width,validRows:valid,malformedRows:ragged,duplicateRows:duplicates,missingCells:missing,expectedCells:total,completeness:total?(total-missing)/total:null,blankHeaders:columns.filter(c=>c.blankHeader).length,duplicateHeaderColumns:columns.filter(c=>c.duplicateHeader).length,columnSummary:columns};
}
return {parseCSV,auditCSV,MAX_CHARS};
});
