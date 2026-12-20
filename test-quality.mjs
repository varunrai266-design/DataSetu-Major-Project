import assert from 'node:assert/strict';
import fs from 'node:fs';
import {detectErrors,issueCSV} from './dist/quality.mjs';
const sample=detectErrors(fs.readFileSync('dist/datasets/synthetic_retail_quality_challenge.csv','utf8'));
assert.equal(sample.errorRows,5);assert.equal(sample.errors,5);assert.equal(sample.counts['Duplicate identifier'],1);
assert.equal(detectErrors(fs.readFileSync('dist/datasets/synthetic_retail.csv','utf8')).errors,0);
assert.equal(detectErrors(fs.readFileSync('dist/datasets/synthetic_banking.csv','utf8')).errors,0);
const generic=detectErrors('name,event_date,num\nA,2025-02-30,1\nB,,2\nA,2025-02-30,1\nC,2024-12-01\n');
assert.equal(generic.errorRows,3);assert.equal(generic.warnings,2);assert(issueCSV(generic.issues).includes('Invalid calendar date'));
assert(detectErrors('invoice,region,gross,returns\nA,East,100,150').issues.some(i=>i.type==='Returns exceed gross'));
assert.throws(()=>detectErrors('x,y\n"unclosed,10'),/Unclosed/);
for(const file of process.argv.slice(2)){const r=detectErrors(fs.readFileSync(file,'utf8'));console.log(file.split('/').at(-1),JSON.stringify({rows:r.rows,errors:r.errors,errorRows:r.errorRows,warnings:r.warnings,counts:r.counts}))}
console.log('Data quality tests passed.');
