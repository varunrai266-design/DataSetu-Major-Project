export const sample = 'invoice,region,gross,returns\nP001,Patna,70000,20000\nP002,Patna,50000,10000\nB001,Bhagalpur,60000,2000\nB002,Bhagalpur,50000,3000\nG001,Gaya,48000,4000\nG002,Gaya,42000,1000';
export function csvCells(line){let values=[], val='', quoted=false, closed=false; for(let i=0;i<line.length;i++){const c=line[i];if(quoted){if(c==='"'){if(line[i+1]==='"'){val+='"';i++}else{quoted=false;closed=true}}else val+=c}else if(c===','){values.push(val.trim());val='';closed=false}else if(c==='"'&&!closed&&!val.trim()){val='';quoted=true}else if(closed&&c!==' '&&c!=='\t')throw Error('Unexpected character after quote');else if(c==='"')throw Error('Unexpected quote');else val+=c}if(quoted)throw Error('Unclosed quote or multiline value');values.push(val.trim());return values}
export function parse(csv){
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/),rows=[],issues=[],seen=new Set();
 if(lines.length<2||lines.length>10001)throw Error('Provide 1–10,000 data rows.');
 if(csvCells(lines.shift()).join(',').toLowerCase()!=='invoice,region,gross,returns')throw Error('Required columns: invoice,region,gross,returns');
 lines.forEach((line,i)=>{try{
 const [invoice,region,g,r,...extra]=csvCells(line);if(extra.length||!invoice||!region||invoice.length>80||region.length>50)throw Error('Missing or invalid invoice / region.');
 if(seen.has(invoice))throw Error('Duplicate invoice ID.');
 if(!/^\d{1,9}$/.test(g??'')||!/^\d{1,9}$/.test(r??'')||Number(r)>Number(g))throw Error('Amounts must be whole rupees, with returns between zero and gross.');
 seen.add(invoice); rows.push({invoice,region,gross:+g,returns:+r,net:+g-+r})
 }catch(e){issues.push({line:i+2,message:e.message})}});
 if(issues.length)return {rows,issues,ready:false};
 if(new Set(rows.map(r=>r.region)).size<2)return {rows,issues:[{line:'Dataset',message:'At least two regions are required for comparison.'}],ready:false};
 return {rows,issues,ready:true}
}
export function totals(rows){
 const map=new Map();for(const r of rows){let t=map.get(r.region)||{region:r.region,gross:0,returns:0,net:0};t.gross+=r.gross;t.returns+=r.returns;t.net+=r.net;map.set(r.region,t)}
 return [...map.values()].sort((a,b)=>a.region.localeCompare(b.region))
}
export function verify(rows,groups){return groups.every(t=>{const part=rows.filter(r=>r.region===t.region);const gross=part.reduce((s,r)=>s+r.gross,0);const returns=part.reduce((s,r)=>s+r.returns,0);return t.gross===gross&&t.returns===returns&&t.net===gross-returns})&&groups.reduce((s,t)=>s+t.gross,0)===rows.reduce((s,r)=>s+r.gross,0)}
export function leaders(groups,key){const max=Math.max(...groups.map(r=>r[key]));return groups.filter(r=>r[key]===max).map(r=>r.region)}
export const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function intent(q){const s=q.toLowerCase().trim().replace(/[?!।]/g,'').replace(/\s+/g,' ');if(/^(gross sales|highest gross sales|who leads in gross sales|which region leads in gross sales)$/.test(s))return 'gross';if(/^(net sales|highest net sales|who leads in net sales|which region leads in net sales)$/.test(s))return 'net';if(/^(sales|बिक्री|which region leads in sales|which market leads|sales mein kaun aage hai|बिक्री में कौन आगे है|which city has the highest sales|who leads in sales)$/.test(s))return 'ambiguous';return null}
export function sensitivity(groups,region){const target=groups.find(t=>t.region===region);const others=groups.filter(t=>t.region!==region);const max=Math.max(...others.map(t=>t.net));return {target,others,max,threshold:target.gross-max,challengers:others.filter(t=>t.net===max).map(t=>t.region)}}
export function trial(s,returns){const net=s.target.gross-returns;return {net,gap:Math.abs(net-s.max),winners:net>s.max?[s.target.region]:net===s.max?[s.target.region,...s.challengers]:s.challengers}}
export function runBenchmark(){
 let pass=0,total=0;let checks=[];const check=(name,actual,expected)=>{total++;const ok=actual===expected;if(ok)pass++;checks.push({name,ok})};
 for(let i=0;i<100;i++){const a=100000+i*500,b=a+(i%2?1:-1)*(1000+100*(i%9)),r=5000+i*10,threshold=a-b+r,offset=[-500,0,500,2000,-2000][i%5],s=threshold+offset;
 const rows=parse('invoice,region,gross,returns\nA,X,'+a+','+s+'\nB,Y,'+b+','+r).rows,g=totals(rows);
 check('Gross leader '+i,leaders(g,'gross').join(','),a>b?'X':'Y');check('Net leader '+i,leaders(g,'net').join(','),offset<0?'X':offset>0?'Y':'X,Y');check('Tie threshold '+i,sensitivity(g,'X').threshold,threshold);check('Independent calculation '+i,verify(rows,g),true);
 }
 for(const [name,q,v] of [['English','Which region leads in sales?','ambiguous'],['Hindi','बिक्री में कौन आगे है?','ambiguous'],['Hinglish','Sales mein kaun aage hai?','ambiguous'],['Gross','gross sales','gross'],['Net','net sales','net'],['Unknown','invent a revenue forecast',null]])check(name,intent(q),v);
 for(const [name,input] of [['Excess returns','A,X,100,101'],['Decimal','A,X,100.3,1'],['Negative','A,X,-100,1'],['Duplicate','A,X,100,1\nA,Y,100,1']]){let res=parse('invoice,region,gross,returns\n'+input+'\nB,Y,100,0');check(name,res.ready,false)}
 return {pass,total,checks}
}
