export const domains={
 retail:{label:'Retail enterprise',id:'order_id',date:'order_date',volume:'total_sales',value:'gross_profit',volumeLabel:'Sales revenue',valueLabel:'Gross profit',rateLabel:'Gross margin',activity:'Orders',required:['order_id','order_date','region','category','total_sales','gross_profit']},
 banking:{label:'Banking operations',id:'txn_id',date:'txn_date',volume:'loan_amount',value:'bank_income',volumeLabel:'Recorded amount',valueLabel:'Recorded bank income',rateLabel:'Income / amount',activity:'Records',required:['txn_id','txn_date','region','category','loan_amount','bank_income']}
};
// CSV supports quoted delimiters and line breaks; discards unused columns before aggregation.
export function readCSV(input){
 const text=input.replace(/^\uFEFF/,'');let rows=[],row=[],cell='',quoted=false,closed=false,line=1,start=1;
 for(let i=0;i<text.length;i++){let c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;closed=true}}else{cell+=c;if(c==='\n')line++}}else if(c===','){row.push(cell.trim());cell='';closed=false}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(Boolean))rows.push({line:start,cells:row});row=[];cell='';closed=false;start=++line}else if(c==='"'&&!cell.trim()&&!closed){cell='';quoted=true}else if(c==='"'||(closed&&!/\s/.test(c)))throw Error('Malformed CSV near line '+line);else if(!closed)cell+=c}
 if(quoted)throw Error('Unclosed CSV quote.');row.push(cell.trim());if(row.some(Boolean))rows.push({line:start,cells:row});
 if(rows.length<2||rows.length>100001)throw Error('Expected 1–100,000 data rows.');return rows
}
function cents(v){if(!/^-?\d{1,10}(?:\.\d{1,2})?$/.test(v??''))return null;let num=Math.round(Number(v)*100);return Number.isSafeInteger(num)?num:null}
function validDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v??''))return false;const t=new Date(v+'T00:00:00Z');return Number.isFinite(+t)&&t.toISOString().slice(0,10)===v}
export function importEnterprise(text){
 const parsed=readCSV(text),head=parsed.shift().cells.map(x=>x.toLowerCase());if(new Set(head).size!==head.length)throw Error('Duplicate header detected.');
 const kind=Object.keys(domains).find(k=>domains[k].required.every(c=>head.includes(c)));if(!kind)throw Error('Required retail or banking schema not detected. Download a synthetic sample for the format.');
 const spec=domains[kind],index=Object.fromEntries(head.map((h,i)=>[h,i])),seen=new Set(),issues=[],rows=[];
 for(const x of parsed){const get=k=>x.cells[index[k]],id=get(spec.id),date=get(spec.date),region=get('region'),category=get('category'),volume=cents(get(spec.volume)),value=cents(get(spec.value));const errors=[];
 if(x.cells.length!==head.length)errors.push('Column count mismatch');if(!id)errors.push('Missing record ID');else if(seen.has(id))errors.push('Duplicate record ID');if(id)seen.add(id);
 if(!validDate(date))errors.push('Invalid date');if(!region||region.length>80)errors.push('Missing or oversized region');if(!category||category.length>100)errors.push('Missing or oversized category');if(volume===null||volume<0)errors.push('Invalid primary amount');if(value===null)errors.push('Invalid secondary amount');
 if(errors.length){issues.push({line:x.line,errors});continue}
 rows.push({id,date,region,category,volume,value,hot:kind==='retail'&&get('complaint_status')==='Hot',grievance:kind==='banking'&&get('grievance_raised')==='1'});
 }
 return {kind,spec,rows,issues,total:parsed.length,ready:issues.length===0&&rows.length>0}
}
export function aggregate(rows,dimension='region'){
 let groups=new Map();for(const row of rows){let label=dimension==='month'?row.date.slice(0,7):row[dimension];let g=groups.get(label)||{label,volume:0,value:0,count:0,hot:0,grievance:0};g.volume+=row.volume;g.value+=row.value;g.count++;g.hot+=+row.hot;g.grievance+=+row.grievance;if(!Number.isSafeInteger(g.volume)||!Number.isSafeInteger(g.value))throw Error('Group total exceeds safe arithmetic range. Filter the dataset.');groups.set(label,g)}
 return [...groups.values()].map(g=>({...g,rate:g.volume===0?null:g.value/g.volume*100})).sort((a,b)=>a.label.localeCompare(b.label));
}
export function reconcile(rows,groups){const sum=(a,k)=>a.reduce((n,r)=>n+r[k],0);return ['volume','value'].every(k=>Number.isSafeInteger(sum(rows,k))&&sum(rows,k)===sum(groups,k))&&sum(groups,'count')===rows.length}
export function rank(groups,key){let eligible=groups.filter(g=>g[key]!==null);if(!eligible.length)return [];let max=Math.max(...eligible.map(g=>g[key]));return eligible.filter(g=>g[key]===max).map(g=>g.label)}
export function change(rows,dimension,key,monthA,monthB){const a=aggregate(rows.filter(r=>r.date.startsWith(monthA)),dimension),b=aggregate(rows.filter(r=>r.date.startsWith(monthB)),dimension),labels=new Set([...a,...b].map(x=>x.label));return [...labels].map(label=>({label,before:a.find(x=>x.label===label)?.[key]||0,after:b.find(x=>x.label===label)?.[key]||0})).map(x=>({...x,delta:x.after-x.before})).sort((x,y)=>Math.abs(y.delta)-Math.abs(x.delta))}
// Constrained multilingual language interface: mapped phrases only, no generated SQL.
export function interpret(question,kind,periods){
 const q=question.toLowerCase().trim().replace(/[?।!]/g,'').replace(/\s+/g,' '), spec=domains[kind];if(!q||q.length>250)return {error:'Enter a supported question.'};
 let month=(q.match(/\b\d{4}-\d{2}\b/g)||[]);if(month.length>1)return {error:'Use one month at a time; use the comparison panel for changes.'};if(month.length&&!periods.includes(month[0]))return {error:'Month not present in this dataset.'};
 let phrase=q.replace(/\s+(?:in|for|during|में)\s+\d{4}-\d{2}$/,'').trim();
 const variants={
  'which region performs best':['region','compare'],'which category performs best':['category','compare'],'best region':['region','compare'],'best category':['category','compare'],'kaunsa region best hai':['region','compare'],'कौन सा क्षेत्र सबसे अच्छा है':['region','compare'],
  'which region has the highest sales':['region','volume'],'which category has the highest sales':['category','volume'],'sales mein kaun aage hai':['region','volume'],'सबसे ज्यादा बिक्री किस क्षेत्र में है':['region','volume'],'highest sales by region':['region','volume'],
  'which region has the highest gross profit':['region','value'],'which category has the highest gross profit':['category','value'],'सबसे ज्यादा सकल लाभ किस क्षेत्र में है':['region','value'],'profit mein kaun aage hai':['region','value'],'highest gross profit by region':['region','value'],
  'which region has the highest gross margin':['region','rate'],'which category has the highest gross margin':['category','rate'],'highest gross margin by region':['region','rate'],
  'which region has the highest recorded amount':['region','volume'],'which category has the highest recorded amount':['category','volume'],'which region has the highest bank income':['region','value'],'which category has the highest bank income':['category','value'],'which region has the highest income ratio':['region','rate'],'bank income mein kaun aage hai':['region','value'],'सबसे ज्यादा बैंक आय किस क्षेत्र में है':['region','value']
 };
 const v=variants[phrase];if(!v)return {error:'Question is outside the supported grammar. Try the example questions or use the selectors.'};
 const retail=/sales|profit|margin|बिक्री|लाभ/.test(phrase),bank=/bank income|recorded amount|income ratio|बैंक आय/.test(phrase);
 if((retail&&kind!=='retail')||(bank&&kind!=='banking'))return {error:'That metric does not belong to the active dataset.'};
 return {dimension:v[0],metric:v[1],period:month[0]||'all',interpretation:(v[0]==='region'?'Region':'Category')+' grouped by '+(v[1]==='compare'?'all three definitions':v[1]==='volume'?spec.volumeLabel:v[1]==='value'?spec.valueLabel:spec.rateLabel)}
}
