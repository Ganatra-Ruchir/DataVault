'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{processMessage}=require('../nexus-engine.js');
const cats=[['Physical/Mobility disability',14,35],['Physical/Mobility disability, Psychosocial/Mental health disability',0,4],['Physical/Mobility disability, Speech/Communication disability',1,2],['Paralysis',0,1],['Intellectual disability, Cerebral palsy',1,0],['Locomotor disability',1,0]];
const rows=cats.flatMap(([k,y,n])=>[...Array.from({length:y},()=>[k,'Yes']),...Array.from({length:n},()=>[k,'No'])]);
function run(r){processMessage({type:'load',format:'xlsx',matrix:[['Disability Type','Certificate (Yes/No)'],...r],headerMode:'first'});return processMessage({type:'view'}).analysis;}
test('complete cross-tab replaces redundant marginal charts',()=>{const v=run(rows);assert.equal(v.charts.length,1);assert.equal(v.charts[0].kind,'grouped-horizontal');assert.equal(v.displayCards.length,3);assert.equal(v.cards.find(c=>c.label==='Certificate — Yes').value,17);assert.ok(v.findings[0].includes('35 of 42'));assert.ok(v.findings[0].includes('83.33%'));});
test('incomplete cross-tab preserves marginal information',()=>{const v=run([...rows,['Paralysis','']]);assert.ok(v.charts.some(c=>/disability types/i.test(c.label)));assert.ok(v.cards.some(c=>c.label==='Certificate status unknown'));});
