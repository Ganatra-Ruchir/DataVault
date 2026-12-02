'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{processMessage}=require('../nexus-engine.js');
function run(matrix,opts={}){processMessage({type:'load',format:'xlsx',matrix,headerMode:'first'});return processMessage({type:'view',domain:'general',...opts}).analysis;}
test('rich dataset yields at least five visible KPIs and five distinct charts',()=>{
 const matrix=[['Region','Department','Product','Channel','Revenue','Quantity','Cost','Duration','Temperature','Date'],...Array.from({length:120},(_,i)=>[
 ['North','South','West'][i%3],['Operations','Sales','Support','Finance'][i%4],['A','B','C','D','E'][i%5],['Retail','Wholesale'][i%2],String(100+(i*17)%521),String(2+(i*7)%29),String(30+(i*11)%211),String(5+(i*13)%87),String(18+(i*3)%23),'2026-'+String(i%6+1).padStart(2,'0')+'-01'])];
 const a=run(matrix);
 assert.ok(a.displayCards.length>=5,JSON.stringify(a.coverage));
 assert.ok(a.charts.length>=5,JSON.stringify(a.coverage));
 assert.equal(new Set(a.displayCards.map(c=>c.label.toLowerCase())).size,a.displayCards.length);
 assert.equal(new Set(a.charts.map(c=>c.label.toLowerCase())).size,a.charts.length);
 assert.ok(!a.coverage.reason);
});
test('narrow or filtered datasets do not fabricate charts or duplicate a metric',()=>{
 const a=run([['Source row','Phone','Category'],['1','9876500000','A'],['2','9876500001','A'],['3','9876500002','B'],['4','9876500003','B']]);
 assert.ok(a.charts.length<5);
 assert.ok(a.coverage.reason.includes('Additional relevant fields'));
 assert.ok(![...a.displayCards,...a.charts].some(c=>/phone|source row/i.test(c.label)));
 assert.equal(a.coverage.charts,a.charts.length);
});
