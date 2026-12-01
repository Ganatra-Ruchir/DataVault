const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const assets={'/':'index.html','/audit.js':'audit.js','/ui.js':'ui.js'};
const server=http.createServer((req,res)=>{
 const file=assets[req.url];
 if(!file){res.writeHead(404);return res.end();}
 res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');
 res.end(fs.readFileSync(path.join(root,file)));
});
(async()=>{
 let browser;
 try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch();
 const context=await browser.newContext({acceptDownloads:true,reducedMotion:'reduce',viewport:{width:1440,height:900}});
 const page=await context.newPage(),errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{if(!r.request().url().startsWith(origin+'/')){external.push(r.request().url());return r.abort()}return r.continue()});
 const response=await page.goto(origin+'/');assert.equal(response.status(),200);
 assert.equal(await page.locator('#export').isDisabled(),true);
 await page.locator('#demo').focus();await page.locator('#demo').press('Enter');
 await page.locator('#results').waitFor({state:'visible'});
 for(const [id,value] of Object.entries({rows:'5',complete:'87.5%',duplicates:'1',malformed:'1',valid:'4',missing:'2'}))assert.equal(await page.locator('#'+id).innerText(),value);
 assert.equal(await page.locator('#columns tr').count(),4);
 await page.locator('#column-filter').selectOption('issues');
 assert.equal(await page.locator('#column-count').innerText(),'2 of 4 columns shown');
 assert.deepEqual(await page.locator('#columns tr td:first-child').allTextContents(),['2','3']);
 await page.locator('#column-filter').selectOption('headers');
 assert.equal(await page.locator('#column-count').innerText(),'0 of 4 columns shown');
 assert.match(await page.locator('#columns').innerText(),/No columns match/);
 await page.locator('#column-filter').selectOption('all');
 await page.locator('#column-sort').selectOption('missing');
 assert.deepEqual(await page.locator('#columns tr td:first-child').allTextContents(),['2','3','1','4']);
 assert.equal(await page.locator('#complete').innerText(),'87.5%','Filtering must not change overall audit');
 await page.locator('#column-sort').selectOption('source');
 assert.deepEqual(await page.locator('#columns tr td:first-child').allTextContents(),['1','2','3','4']);
 const download=page.waitForEvent('download');await page.locator('#export').click();
 const file=await download;assert.equal(file.suggestedFilename(),'datavault-summary.json');
 const summary=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
 assert.equal(summary.completeness,.875);assert.equal(summary.columnSummary.length,4,'Export retains all columns');assert.ok(!JSON.stringify(summary).includes('Office'));
 for(const width of [1440,1024,768,390,320]){
  await page.setViewportSize({width,height:844});
  const layout=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));
  assert.ok(layout.scroll<=width+1,'Overflow '+JSON.stringify(layout));
 }
 await page.locator('#clear').click();assert.ok(await page.locator('#results').isHidden());assert.ok(await page.locator('#export').isDisabled());
 for(const id of ['rows','complete','duplicates','malformed','width','valid','missing','blank','headerdupes'])assert.equal(await page.locator('#'+id).textContent(),'—','Clear removes stale metric '+id);
 assert.equal(await page.locator('#columns tr').count(),0);
 assert.equal(await page.locator('#file').inputValue(),'');
 await page.locator('#file').setInputFiles({name:'private.csv',mimeType:'text/csv',buffer:Buffer.from('PRIVATE_HEADER,b\nPRIVATE_CELL,0\nPRIVATE_CELL,0')});
 await page.locator('#results').waitFor({state:'visible'});
 assert.equal(await page.locator('#duplicates').innerText(),'1');assert.equal(await page.locator('#complete').innerText(),'100.0%');
 assert.ok(!(await page.locator('body').innerText()).includes('PRIVATE_CELL'));
 await page.locator('#file').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('a,b\n"unclosed')});
 await page.waitForFunction(()=>document.getElementById('status').classList.contains('error'));
 assert.ok(await page.locator('#results').isHidden());assert.ok(await page.locator('#export').isDisabled());
 await page.locator('#demo').click();await page.locator('#results').waitFor({state:'visible'});
 assert.equal(await page.locator('.tile').first().evaluate(e=>getComputedStyle(e).animationName),'none');
 assert.deepEqual(await page.evaluate(()=>({local:localStorage.length,session:sessionStorage.length})),{local:0,session:0});
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('Sample, file selection, malformed input, clear, aggregate export, five widths, keyboard, motion and network isolation passed.');
 }finally{if(browser)await browser.close();if(server.listening)await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1});
