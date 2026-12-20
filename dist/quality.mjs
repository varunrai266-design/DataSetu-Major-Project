import {readCSV,domains} from './enterprise.mjs';
const isDate=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;let t=new Date(v+'T00:00:00Z');return Number.isFinite(+t)&&t.toISOString().slice(0,10)===v};
const number=v=>v!==undefined&&v!==''&&/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(v)&&Number.isFinite(Number(v));
export function detectErrors(text){
 const data=readCSV(text),header=data.shift(),head=header.cells.map(c=>c.toLowerCase().trim()),issues=[],seen=new Map(),unique=new Map(),errors=new Set(),warnings=new Set();
 const record=(line,column,type,severity,detail)=>{issues.push({line,column,type,severity,detail});(severity==='Error'?errors:warnings).add(line)};
 const index=new Map();head.forEach((h,i)=>{if(!h)record(1,'Column '+(i+1),'Missing header','Error','Header name is blank.');else if(index.has(h))record(1,h,'Duplicate header','Error','Column name appears more than once.');else index.set(h,i)});
 const kind=head.includes('order_id')?'retail':head.includes('txn_id')?'banking':head.includes('invoice')&&head.includes('gross')?'invoice':'generic';
 const spec=domains[kind],required=spec?.required??(kind==='invoice'?['invoice','region','gross','returns']:[]),id=spec?.id??(kind==='invoice'?'invoice':null);
 for(const h of required)if(!index.has(h))record(1,h,'Missing required column','Error','Column required by the detected '+kind+' format.');
 const requiredSet=new Set(required),numericSet=new Set([spec?.volume,spec?.value,...(kind==='invoice'?['gross','returns']:[])]),dateKey=spec?.date;
 for(const r of data){
  const v=k=>r.cells[index.get(k)], line=r.line;
  if(r.cells.length!==head.length){record(line,'Row','Column count mismatch','Error','Expected '+head.length+' fields; found '+r.cells.length+'.');continue}
  const key=JSON.stringify(r.cells);
  if(seen.has(key))record(line,'Row','Repeated row',id?'Warning':'Warning','Same contents as row '+seen.get(key)+'. Review whether repetition is legitimate.');else seen.set(key,line);
  if(id&&v(id)){if(unique.has(v(id)))record(line,id,'Duplicate identifier','Error','Identifier already occurs on row '+unique.get(v(id))+'.');else unique.set(v(id),line)}
  for(const h of head){
   if(!h)continue;const val=v(h);
   if(val===''){
    if(requiredSet.has(h))record(line,h,'Missing required value','Error','Required field is blank.');
    else if(!['complaint_text','complaint_status','grievance_type','grievance_resolved'].includes(h))record(line,h,'Blank optional field','Warning','Blank value; confirm whether the field is optional.');
    continue;
   }
   if(numericSet.has(h)){
    if(!number(val)||!/^\d{1,10}(?:\.\d{1,2})?$/.test(val)&&!(/^-\d{1,10}(?:\.\d{1,2})?$/.test(val)&&h===spec?.value))record(line,h,'Invalid amount','Error','Expected a finite amount with at most two decimal places; primary amounts cannot be negative.');
    else if(kind==='invoice'&&!/^\d{1,9}$/.test(val))record(line,h,'Invalid invoice amount','Error','Expected non-negative whole rupees up to nine digits.');
   }
   if(h===dateKey&&!isDate(val))record(line,h,'Invalid date','Error','Expected a real calendar date in YYYY-MM-DD format.');
   if(kind==='generic'&&/(?:^|_)date$/.test(h)&&/^\d{4}-\d{2}-\d{2}$/.test(val)&&!isDate(val))record(line,h,'Invalid calendar date','Error','Date has a valid ISO shape but is not a real day.');
  }
  if(kind==='retail'&&index.has('complaint_status')&&index.has('complaint_text')&&['normal','hot'].includes((v('complaint_status')||'').toLowerCase())&&!v('complaint_text'))record(line,'complaint_text','Missing complaint details','Error','A complaint is marked as active but its details are blank.');
  if(kind==='banking'&&['yes','1','true'].includes((v('grievance_raised')||'').toLowerCase()))for(const h of ['grievance_type','grievance_resolved'])if(index.has(h)&&!v(h))record(line,h,'Missing grievance details','Error','A grievance is marked as raised but this field is blank.');
  if(kind==='invoice'&&number(v('gross'))&&number(v('returns'))&&Number(v('returns'))>Number(v('gross')))record(line,'returns','Returns exceed gross','Error','Returns cannot exceed the same invoice gross amount.');
  if(spec&&dateKey&&isDate(v(dateKey)??'')){
   const [y,m]=v(dateKey).split('-').map(Number),prefix=kind==='retail'?'order':'txn';
   for(const [s,expected] of [['year',y],['month',m],['quarter',Math.ceil(m/3)]]){let h=prefix+'_'+s;if(index.has(h)&&v(h)!==''&&Number(v(h))!==expected)record(line,h,'Date component mismatch','Error','Expected '+expected+' from '+dateKey+'.')}
  }
  if(kind==='retail'&&index.has('quantity')&&v('quantity')!==''&&(!number(v('quantity'))||Number(v('quantity'))<=0||!Number.isInteger(Number(v('quantity')))))record(line,'quantity','Invalid quantity','Error','Expected a positive whole quantity.');
  if(kind==='retail'&&index.has('discount_pct')&&v('discount_pct')!==''&&(!number(v('discount_pct'))||Number(v('discount_pct'))<0||Number(v('discount_pct'))>100))record(line,'discount_pct','Invalid discount','Error','Expected a percentage from 0 to 100.');
  if(index.has('age')&&v('age')!==''&&(!number(v('age'))||Number(v('age'))<0||Number(v('age'))>120))record(line,'age','Unusual age','Warning','Review age format and range.');
 }
 const counts={};for(const i of issues)counts[i.type]=(counts[i.type]??0)+1;
 return {kind,rows:data.length,columns:head.length,issues,counts,errorRows:[...errors].filter(n=>n>1).length,warningRows:[...warnings].filter(n=>n>1).length,errors:issues.filter(i=>i.severity==='Error').length,warnings:issues.filter(i=>i.severity==='Warning').length};
}
// Reports contain row and column coordinates and explanations, no original raw cell values.
export function issueCSV(issues){const quote=v=>'"'+String(v).replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"';return ['row,column,severity,error_type,description',...issues.map(i=>[i.line,i.column,i.severity,i.type,i.detail].map(quote).join(','))].join('\r\n')}
