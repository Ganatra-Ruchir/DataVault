const test=require('node:test');
const assert=require('node:assert/strict');
const {parseCSV,auditCSV,inspectCSV,evaluateQuality,buildReviewDocument,MAX_CHARS}=require('../audit.js');
test('quoted commas, escaped quotes, BOM, CRLF, multiline fields and trailing empty field',()=>{
 assert.deepEqual(parseCSV('\uFEFFa,b,c\r\n"x,y","he said ""hi""",\r\n"two\nlines",0,end\r\n'),[['a','b','c'],['x,y','he said "hi"',''],['two\nlines','0','end']]);
});
test('synthetic sample has correct completeness, duplicates and malformed rows',()=>{
 const a=auditCSV('ID,Category,Amount,Status\nA01,Office,100,Done\nA02,Travel,,Pending\nA01,Office,100,Done\nA03,Training,50\nA04,,0,Done');
 assert.equal(a.rows,5);assert.equal(a.validRows,4);assert.equal(a.malformedRows,1);assert.equal(a.duplicateRows,1);assert.equal(a.missingCells,2);assert.equal(a.expectedCells,16);assert.equal(a.completeness,.875);
 assert.deepEqual(a.columnSummary.map(c=>c.missing),[0,1,1,0]);
});
test('duplicate headers are trimmed and case-insensitive, zero is filled',()=>{
 const a=auditCSV(' A,a, ,B\n0,  ,0,0');
 assert.equal(a.blankHeaders,1);assert.equal(a.duplicateHeaderColumns,2);assert.equal(a.completeness,.75);
});
test('header-only and malformed-only files have unknown completeness',()=>{
 assert.equal(auditCSV('a,b').completeness,null);
 assert.equal(auditCSV('a,b\n1').completeness,null);
});
test('reject broken quotes, empty input and size limits',()=>{
 for(const s of ['','a,b\n"broken','a,b\nx"y,z','a,b\n"x"z,y'])assert.throws(()=>parseCSV(s));
 assert.throws(()=>parseCSV('a'.repeat(MAX_CHARS+1)));
 assert.throws(()=>parseCSV(Array(101).fill('x').join(',')));
 assert.throws(()=>parseCSV('a\n'+'x\n'.repeat(20001)));
});
test('aggregate reports contain no original labels or cell values',()=>{
 const a=auditCSV('PRIVATE_HEADER,other\nPRIVATE_CELL,zero\nPRIVATE_CELL,zero');
 const json=JSON.stringify(a);
 assert.ok(!json.includes('PRIVATE_HEADER'));assert.ok(!json.includes('PRIVATE_CELL'));assert.equal(a.duplicateRows,1);
});

test('acceptance criteria use explicit thresholds and do not mutate an audit',()=>{
 const report=auditCSV('a,b\n1,2\n1,2\n3,\n4');
 const original=JSON.stringify(report);
 const strict=evaluateQuality(report,{minCompleteness:95,maxDuplicates:0,maxMalformed:0});
 assert.equal(strict.status,'fail');
 assert.deepEqual(strict.checks.map(c=>c.status),['fail','fail','fail','pass']);
 const relaxed=evaluateQuality(report,{minCompleteness:80,maxDuplicates:1,maxMalformed:1});
 assert.equal(relaxed.status,'pass');assert.equal(JSON.stringify(report),original);
});
test('empty data cannot pass, and header defects are always flagged',()=>{
 const policy={minCompleteness:0,maxDuplicates:0,maxMalformed:0};
 assert.equal(evaluateQuality(auditCSV('a,b'),policy).status,'unknown');
 const result=evaluateQuality(auditCSV('a,A\n1,2'),policy);
 assert.equal(result.status,'fail');assert.equal(result.checks.find(c=>c.id==='headers').actual,2);
});
test('reject invalid thresholds rather than silently using defaults',()=>{
 const report=auditCSV('a\n1');
 for(const policy of [{minCompleteness:NaN,maxDuplicates:0,maxMalformed:0},{minCompleteness:101,maxDuplicates:0,maxMalformed:0},{minCompleteness:90,maxDuplicates:-1,maxMalformed:0},{minCompleteness:90,maxDuplicates:0,maxMalformed:0.5},{}])assert.throws(()=>evaluateQuality(report,policy));
});

test('correction guide locates logical record positions and never exposes values',()=>{
 const raw='PRIVATE_HEADER,b\n"private\nvalue",\n"private\nvalue",\nwrong\n0,0';
 const {report,issues}=inspectCSV(raw);
 assert.deepEqual(issues,[{record:1,type:'missing',columns:[2]},{record:2,type:'duplicate',firstRecord:1},{record:2,type:'missing',columns:[2]},{record:3,type:'malformed',actualColumns:1,expectedColumns:2}]);
 assert.deepEqual(report,auditCSV(raw));
 assert.equal(report.rows,4);assert.equal(report.missingCells,2);
 assert.ok(!JSON.stringify({report,issues}).includes('private'));
 assert.ok(!JSON.stringify({report,issues}).includes('PRIVATE_HEADER'));
 assert.ok(!Object.hasOwn(report,'issues'));
});
test('correction guide preserves every issue beyond the first UI page',()=>{
 const {report,issues}=inspectCSV('a,b\n'+Array.from({length:60},(_,i)=>String(i)+',').join('\n'));
 assert.equal(issues.length,60);assert.equal(issues[59].record,60);
 assert.equal(report.missingCells,60);assert.equal(report.duplicateRows,0);
});

test('printable review captures selected criteria but no private source or record details',()=>{
 const {report}=inspectCSV('PRIVATE_HEADER,b\nPRIVATE_CELL,\nPRIVATE_CELL,');
 const strict=buildReviewDocument(report,{minCompleteness:95,maxDuplicates:0,maxMalformed:0});
 const relaxed=buildReviewDocument(report,{minCompleteness:50,maxDuplicates:1,maxMalformed:0});
 assert.match(strict,/Needs correction/);assert.match(strict,/Minimum 95%/);
 assert.match(relaxed,/Meets selected criteria/);assert.match(relaxed,/Minimum 50%/);
 assert.match(strict,/Content-Security-Policy/);assert.match(strict,/@media print/);
 for(const doc of [strict,relaxed]){assert.ok(!doc.includes('PRIVATE_HEADER'));assert.ok(!doc.includes('PRIVATE_CELL'));assert.ok(!doc.includes('Matches data record'));assert.ok(!doc.includes('<script'));}
 assert.throws(()=>buildReviewDocument(report,{minCompleteness:101,maxDuplicates:0,maxMalformed:0}));
 assert.match(buildReviewDocument(auditCSV('a,b'),{minCompleteness:0,maxDuplicates:0,maxMalformed:0}),/Insufficient data/);
});
