"""Repeatable fictional business records without personal identifiers."""
import csv, calendar, math, random
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]/'dist'/'datasets'
ROOT.mkdir(parents=True,exist_ok=True)
rng=random.Random(20261220)
regions=['North','South','East','West']
sales_base={'North':18000,'South':14500,'East':9500,'West':13200}
margin={'North':.07,'South':.24,'East':.14,'West':.12}
bank_base={'North':330000,'South':290000,'East':160000,'West':440000}
yield_rate={'North':.055,'South':.14,'East':.08,'West':.035}
def save(name,cols,rows):
 with (ROOT/name).open('w',encoding='utf-8',newline='') as f:
  w=csv.writer(f);w.writerow(cols);w.writerows(rows)
ret=[];bank=[]
for m in range(36):
 year=2023+m//12;month=m%12+1
 season=1+.18*math.sin((month-1)*math.tau/12)+(.22 if month in (10,11) else 0)
 for reg in regions:
  for j in range(100):
   date=f'{year}-{month:02}-{rng.randint(1,calendar.monthrange(year,month)[1]):02}'
   cat=rng.choice(['Electronics','Automotive','Agriculture','FMCG'])
   base=sales_base[reg]*season*(1+.012*m)*rng.uniform(.48,1.52)*{'Electronics':1.15,'Automotive':1.45,'Agriculture':.85,'FMCG':.6}[cat]
   total=round(base,2);profit=round(total*margin[reg]*rng.uniform(.8,1.2),2)
   # A known channel issue in East during the last three months creates a scenario for investigation.
   p=.31 if reg=='East' and m>=33 else .07
   complaint='Hot' if rng.random()<p else ('Normal' if rng.random()<.10 else '')
   ret.append([f'SYN-R-{len(ret)+1:05}',date,reg,cat,total,profit,complaint])
  for j in range(125):
   date=f'{year}-{month:02}-{rng.randint(1,calendar.monthrange(year,month)[1]):02}'
   cat=rng.choice(['Home Loan','Personal Loan','Business Loan'])
   amount=round(bank_base[reg]*(1+.008*m)*rng.uniform(.55,1.45)*{'Home Loan':1.4,'Personal Loan':.65,'Business Loan':1}[cat],2)
   income=round(amount*yield_rate[reg]*rng.uniform(.8,1.2),2)
   status=rng.choices(['Active','Closed','Default'],[.75,.20,.05])[0]
   grievance=int(rng.random()<(.20 if reg=='West' and m>=33 else .06))
   bank.append([f'SYN-B-{len(bank)+1:05}',date,reg,cat,amount,income,status,int(status=='Default'),grievance])
rh=['order_id','order_date','region','category','total_sales','gross_profit','complaint_status']
bh=['txn_id','txn_date','region','category','loan_amount','bank_income','loan_status','default_flag','grievance_raised']
save('synthetic_retail.csv',rh,ret);save('synthetic_banking.csv',bh,bank)
# Separate known errors; never mix the corrupted file with a clean demo dataset.
errors=[r.copy() for r in ret[:100]]
errors.append(errors[0].copy());errors[9][4]='invalid';errors[10][1]='2025-02-30';errors[11][2]='';errors[12][0]=''
save('synthetic_retail_quality_challenge.csv',rh,errors)
print(len(ret),len(bank),len(errors))
