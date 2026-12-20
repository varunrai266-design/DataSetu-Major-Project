import assert from 'node:assert/strict';import fs from 'node:fs';import {importEnterprise,aggregate,reconcile,rank,change} from './dist/enterprise.mjs';
const root='dist/datasets/';
for(const [name,count,v,w] of [['synthetic_retail.csv',14400,'North','South'],['synthetic_banking.csv',18000,'West','South']]){
 const d=importEnterprise(fs.readFileSync(root+name,'utf8'));assert(d.ready,JSON.stringify(d.issues.slice(0,5)));assert.equal(d.rows.length,count);const g=aggregate(d.rows);assert(reconcile(d.rows,g));assert.deepEqual(rank(g,'volume'),[v]);assert.deepEqual(rank(g,'value'),[w]);const diff=change(d.rows,'region','volume','2025-11','2025-12');assert.equal(diff.reduce((t,r)=>t+r.delta,0),d.rows.filter(r=>r.date.startsWith('2025-12')).reduce((t,r)=>t+r.volume,0)-d.rows.filter(r=>r.date.startsWith('2025-11')).reduce((t,r)=>t+r.volume,0));
 console.log(name,'validated and reconciled',count,'records');
}
const corrupt=importEnterprise(fs.readFileSync(root+'synthetic_retail_quality_challenge.csv','utf8'));assert.equal(corrupt.ready,false);assert.equal(corrupt.issues.length,5);console.log('5/5 planted faulty rows detected');
const header='order_id,order_date,region,category,total_sales,gross_profit,unused\n';const quoted=importEnterprise(header+'A,2025-01-01,"East, India",A,1.23,0.99,"line one\nline two"');assert(quoted.ready);assert.equal(quoted.rows[0].volume,123);assert.equal(quoted.rows[0].region,'East, India');
const argument=process.argv[2];if(argument){for(const f of ['datasets_master_enterprise_production.csv','datasets_fintech_retail_banking.csv']){const d=importEnterprise(fs.readFileSync(argument+'/'+f,'utf8'));console.log(f,'accepted',d.rows.length,'invalid',d.issues.length,d.issues.slice(0,3));assert(d.ready);assert(reconcile(d.rows,aggregate(d.rows)))}}
import {interpret} from './dist/enterprise.mjs';
assert.equal(interpret('Which region performs best?','retail',[]).metric,'compare');
assert.equal(interpret('सबसे ज्यादा बिक्री किस क्षेत्र में है','retail',[]).metric,'volume');
assert.equal(interpret('Sales mein kaun aage hai?','retail',[]).metric,'volume');
assert.equal(interpret('Which category has the highest gross profit in 2025-12?','retail',['2025-12']).period,'2025-12');
assert(interpret('Which region has the highest sales?','banking',[]).error);
assert(interpret('Drop all records','retail',[]).error);
assert(interpret('Which region has the highest sales in 2026-12?','retail',[]).error);
console.log('7/7 controlled intent checks passed');
