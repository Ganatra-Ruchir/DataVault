'use strict';
const NexusAnalyst=(()=>{
const key=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const fmt=n=>new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(n);
const numeric=v=>String(v??'').trim()!==''&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(v).trim())&&Number.isFinite(Number(v));
const txt=v=>String(v??'').trim();
function compose({semantic,profile,rows,headers,domain,trend,groups,measure,group,excludedFields=[]}){
const cards=[],charts=[],findings=[],seenCards=new Set(),seenCharts=new Set();
const metadata=/\b(?:source|original|excel|sheet|spreadsheet|record|file|import|audit) (?:row|line)\b|\b(?:row|serial) (?:number|no|index)\b/;const addCard=c=>{let k=key(c.label);if(metadata.test(k))return;if(Number.isFinite(c.value)&&!seenCards.has(k)){seenCards.add(k);cards.push(c);}};
const addChart=c=>{let k=key(c.label);if(metadata.test(k))return;if(seenCharts.has(k)||!Array.isArray(c.values)||!c.values.length)return;let valid=c.values.every(v=>Array.isArray(v)&&typeof v[0]==='string'&&Number.isFinite(v[1])&&(!['paired','grouped','grouped-horizontal'].includes(c.kind)||Number.isFinite(v[2])));if(!valid||c.values.length<2)return;if(c.values.every(v=>v.slice(1,['grouped','grouped-horizontal','paired'].includes(c.kind)?3:2).every(x=>x===0)))return;if(c.kind==='donut'&&(c.values.some(v=>v[1]<0)||!c.values.some(v=>v[1]>0)))return;if(c.kind==='line'&&c.values.length<2)return;seenCharts.add(k);charts.push(c);};
const priority=c=>/matched|average pre test|average post test|mean score change|improved observations|attendance rate|certificate yes rate|positive income|ids with recorded income|reported reach/i.test(key(c.label))?0:/unique|distinct|total|recorded|average/i.test(c.label)?1:2;
for(let c of [...semantic.cards].sort((a,b)=>priority(a)-priority(b)))addCard(c);
if(!cards.length)addCard({label:'Records in selection',value:rows.length,definition:'Number of included records; not necessarily unique people.'});
for(let c of semantic.charts)addChart(c);
const fields=profile.cols.filter(c=>!c.private&&!['Key','Identifier','Notes','Empty','Row number'].includes(c.kind));
const dims=fields.filter(c=>c.kind==='Category'&&!c.distinctCapped&&c.distinct>=2&&c.distinct<=15&&c.distinct<rows.length);
const measures=fields.filter(c=>!excludedFields.includes(c.i)&&c.kind==='Numeric'&&c.distinct>=2&&!/\b(?:id|code|number|phone|contact|year|month|serial|index)\b/i.test(c.name));
if(!['assessment','disability','survey'].includes(domain)&&charts.length<4&&rows.length>=3){for(let d of dims.slice(0,3)){if(charts.length>=4)break;for(let m of measures.slice(0,3)){if(charts.length>=4)break;let label='Average '+m.name+' by '+d.name;if(charts.some(c=>key(c.label).includes(key(m.name))&&key(c.label).includes(key(d.name))))continue;let sums=new Map();for(let r of rows){if(!txt(r[d.i])||!numeric(r[m.i]))continue;let v=sums.get(txt(r[d.i]))||[0,0];v[0]+=Number(r[m.i]);v[1]++;sums.set(txt(r[d.i]),v);}let values=[...sums].filter(([,v])=>v[1]>=2).map(([k,v])=>[k,v[0]/v[1]]).sort((a,b)=>b[1]-a[1]);if(values.length>=2)addChart({label,values,kind:'bar',definition:'Arithmetic mean within each displayed group; groups with fewer than two observations excluded.'});}}}
if(domain!=='assessment'&&measure>=0&&!excludedFields.includes(measure)&&trend.length>=2&&!charts.some(c=>c.kind==='line'))addChart({label:headers[measure]+' over time',values:trend,kind:'line',definition:'Sum of the explicitly selected measure by month.'});
if(domain!=='assessment'&&measure>=0&&!excludedFields.includes(measure)&&group>=0&&groups.length>=2&&!charts.some(c=>key(c.label).includes(key(headers[measure]))&&key(c.label).includes(key(headers[group]))))addChart({label:headers[measure]+' by '+headers[group],values:groups,kind:'bar',definition:'Sum of explicitly selected measure by group.'});
const lookup=l=>cards.find(c=>key(c.label)===key(l))?.value;
let pre=lookup('Average pre-test score'),post=lookup('Average post-test score'),matched=lookup('Matched assessment observations'),improved=lookup('Improved observations %');
if(Number.isFinite(pre)&&Number.isFinite(post)&&Number.isFinite(matched))findings.push('Across '+fmt(matched)+' matched observations, the average score '+(post>pre?'rose':post<pre?'fell':'remained unchanged')+' from '+fmt(pre)+' to '+fmt(post)+'.');
if(Number.isFinite(improved))findings.push(fmt(improved)+'% of matched observations had a higher post-test score.');
let yes=lookup('Certificate — Yes'),no=lookup('Certificate — No');if(Number.isFinite(yes)&&Number.isFinite(no)&&yes+no>0)findings.push(fmt(no)+' of '+fmt(yes+no)+' explicit certificate responses are marked No ('+fmt(100*no/(yes+no))+'%). Interpret No according to the source definition.');
let tracked=lookup('IDs with recorded income'),earners=lookup('Positive-income earners');if(Number.isFinite(tracked)&&tracked>0&&Number.isFinite(earners))findings.push(fmt(earners)+' of '+fmt(tracked)+' tracked IDs have positive net recorded income ('+fmt(100*earners/tracked)+'%).');
for(let c of charts){if(findings.length>=4)break;if(c.kind==='paired'||c.kind==='grouped-horizontal'||c.kind==='grouped'||c.kind==='comparison'||/income bands/i.test(c.label)||/before vs after|actual vs target|income vs expense|pre vs post|outcome distribution|numeric bins/i.test(c.label))continue;let v=c.values;if(c.kind==='line'){let a=v[0],b=v.at(-1);if(a[0]!==b[0])findings.push(c.label+': '+fmt(a[1])+' in '+a[0]+' and '+fmt(b[1])+' in '+b[0]+'.');continue;}let top=v.reduce((a,b)=>b[1]>a[1]?b:a);if(v.every(x=>x[1]===top[1]))continue;findings.push(c.label+': '+top[0]+' has the highest displayed value ('+fmt(top[1])+').');}
return {cards:cards.slice(0,8),charts:charts.slice(0,7),findings,limitations:semantic.notes||[]};
}
return {compose};})();
if(typeof module!=='undefined')module.exports=NexusAnalyst;