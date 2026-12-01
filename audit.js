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
// Record positions are 1-based logical data records, not physical file lines.
// Diagnostics never contain original cell values, names or filenames.
function inspectCSV(text){
 const [headers,...rows]=parseCSV(text);const width=headers.length;
 const normalized=headers.map(h=>h.trim().toLowerCase());const counts=new Map();
 for(const h of normalized)counts.set(h,(counts.get(h)||0)+1);
 const columns=headers.map((h,i)=>({column:i+1,blankHeader:!h.trim(),duplicateHeader:!!normalized[i]&&counts.get(normalized[i])>1,missing:0,filled:0}));
 let valid=0,ragged=0,duplicates=0;const seen=new Map();const issues=[];
 for(const [index,row] of rows.entries()){
  const record=index+1;
  if(row.length!==width){ragged++;issues.push({record,type:'malformed',actualColumns:row.length,expectedColumns:width});continue;}
  valid++;const key=JSON.stringify(row);
  if(seen.has(key)){duplicates++;issues.push({record,type:'duplicate',firstRecord:seen.get(key)});}else seen.set(key,record);
  const missingColumns=[];
  row.forEach((v,i)=>{if(v.trim()===''){columns[i].missing++;missingColumns.push(i+1);}else columns[i].filled++;});
  if(missingColumns.length)issues.push({record,type:'missing',columns:missingColumns});
 }
 const total=valid*width,missing=columns.reduce((s,c)=>s+c.missing,0);
 const report={version:1,rows:rows.length,columns:width,validRows:valid,malformedRows:ragged,duplicateRows:duplicates,missingCells:missing,expectedCells:total,completeness:total?(total-missing)/total:null,blankHeaders:columns.filter(c=>c.blankHeader).length,duplicateHeaderColumns:columns.filter(c=>c.duplicateHeader).length,columnSummary:columns};
 return {report,issues};
}
function auditCSV(text){return inspectCSV(text).report;}
// Explicit, user-configurable acceptance criteria, not a claim of data accuracy.
function evaluateQuality(report,policy){
 if(!report||report.version!==1||!Number.isInteger(report.rows)||!Number.isInteger(report.validRows))throw new TypeError('An audit report is required.');
 const {minCompleteness,maxDuplicates,maxMalformed}=policy||{};
 if(!Number.isFinite(minCompleteness)||minCompleteness<0||minCompleteness>100)throw new Error('Minimum completeness must be between 0 and 100.');
 for(const [name,value] of [['Maximum duplicate rows',maxDuplicates],['Maximum malformed rows',maxMalformed]]){
  if(!Number.isInteger(value)||value<0||value>20000)throw new Error(name+' must be a whole number from 0 to 20,000.');
 }
 const checks=[
  {id:'completeness',actual:report.completeness===null?null:report.completeness*100,required:minCompleteness,status:report.completeness===null?'unknown':report.completeness*100>=minCompleteness?'pass':'fail'},
  {id:'duplicates',actual:report.duplicateRows,required:maxDuplicates,status:report.duplicateRows<=maxDuplicates?'pass':'fail'},
  {id:'malformed',actual:report.malformedRows,required:maxMalformed,status:report.malformedRows<=maxMalformed?'pass':'fail'},
  {id:'headers',actual:report.blankHeaders+report.duplicateHeaderColumns,required:0,status:report.blankHeaders+report.duplicateHeaderColumns===0?'pass':'fail'}
 ];
 return {policy:{minCompleteness,maxDuplicates,maxMalformed},status:checks.some(c=>c.status==='fail')?'fail':checks.some(c=>c.status==='unknown')?'unknown':'pass',checks};
}
return {parseCSV,auditCSV,inspectCSV,evaluateQuality,MAX_CHARS};
});
