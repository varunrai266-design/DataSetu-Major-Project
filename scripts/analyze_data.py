"""Local EDA and independent SQL check, with aggregate-only output."""
import json, sqlite3, argparse
from pathlib import Path
import pandas as pd, numpy as np
def analyze(path,kind):
 d=pd.read_csv(path,low_memory=False)
 id,date,volume,value=('order_id','order_date','total_sales','gross_profit') if kind=='retail' else ('txn_id','txn_date','loan_amount','bank_income')
 metrics=[volume,value]
 dates=pd.to_datetime(d[date],errors='coerce')
 numeric=d[metrics].apply(pd.to_numeric,errors='coerce')
 a=pd.concat([d[['region']],numeric],axis=1)
 con=sqlite3.connect(':memory:');a.to_sql('records',con,index=False)
 sql=pd.read_sql_query(f'SELECT region, SUM({volume}) AS {volume}, SUM({value}) AS {value} FROM records GROUP BY region ORDER BY region',con).set_index('region')
 p=a.groupby('region')[metrics].sum().sort_index()
 assert np.allclose(p.values,sql.values,rtol=0,atol=.001),path
 p['value_per_volume_pct']=p[value]/p[volume]*100
 output={'file':path.name,'rows':len(d),'columns':len(d.columns),'duplicate_rows':int(d.duplicated().sum()),'duplicate_ids':int(d[id].duplicated().sum()),'missing_ids':int(d[id].isna().sum()),'invalid_dates':int(dates.isna().sum()),'invalid_metric_values':int(numeric.isna().sum().sum()),'negative_volume':int((numeric[volume]<0).sum()),'negative_value':int((numeric[value]<0).sum()),'missing_region':int(d.region.isna().sum()),'start':str(dates.min().date()),'end':str(dates.max().date()),'totals':{k:round(float(numeric[k].sum()),2) for k in metrics},'groups':p.round(2).reset_index().to_dict(orient='records'),'volume_leader':str(p[volume].idxmax()),'value_leader':str(p[value].idxmax()),'rate_leader':str(p['value_per_volume_pct'].idxmax()),'independent_sql_check':'pass'}
 if kind=='retail':output['recorded_hot_complaints']=int((d.complaint_status=='Hot').sum());output['missing_complaint_status']=int(d.complaint_status.isna().sum())
 else:output['default_flag_true']=int((d.default_flag==1).sum());output['reported_default_flag_rate_pct']=round(float((d.default_flag==1).mean()*100),2)
 monthly=numeric[volume].groupby(dates.dt.to_period('M')).sum().sort_index()
 output['monthly']=[{'month':str(k),'volume':round(float(v),2)} for k,v in monthly.items()]
 return output
def forecast(profile):
 series=pd.Series([x['volume'] for x in profile['monthly']],index=pd.PeriodIndex([x['month'] for x in profile['monthly']],freq='M'))
 if len(series)<24 or not series.index.equals(pd.period_range(series.index[0],series.index[-1],freq='M')):return {'status':'insufficient contiguous monthly history'}
 # Chronological holdout. Fit only on months earlier than holdout. Compare seasonal naive.
 y=series.to_numpy();n=len(y);t=np.arange(n);months=series.index.month.to_numpy()
 X=np.column_stack([np.ones(n),t,np.sin((months-1)*2*np.pi/12),np.cos((months-1)*2*np.pi/12),np.isin(months,[10,11]).astype(float)])
 split=n-6;coef=np.linalg.lstsq(X[:split],y[:split],rcond=None)[0]
 pred=np.maximum(0,X[split:]@coef);base=y[split-12:n-12];actual=y[split:]
 def metrics(v):return {'MAE':round(float(np.mean(np.abs(actual-v))),2),'WAPE_pct':round(float(np.sum(np.abs(actual-v))/np.sum(np.abs(actual))*100),2)}
 return {'training_months':split,'held_out_months':6,'train_through':str(series.index[split-1]),'test_from':str(series.index[split]),'test_through':str(series.index[-1]),'seasonal_naive':metrics(base),'trend_seasonality_regression':metrics(pred),'results':[{'month':str(k),'actual':round(float(a),2),'seasonal_naive':round(float(b),2),'regression':round(float(c),2)} for k,a,b,c in zip(series.index[split:],actual,base,pred)],'method':'Least squares with trend, sine/cosine month and October/November indicator; six-month fixed holdout. No tuning on the holdout.'}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--input-dir',type=Path,required=True);p.add_argument('--out',type=Path,required=True);args=p.parse_args()
 root=Path(__file__).resolve().parents[1]/'dist'/'datasets'
 paths=[('provided_retail',args.input_dir/'datasets_master_enterprise_production.csv','retail'),('provided_banking',args.input_dir/'datasets_fintech_retail_banking.csv','banking'),('synthetic_retail',root/'synthetic_retail.csv','retail'),('synthetic_banking',root/'synthetic_banking.csv','banking')]
 results={}
 for key,path,kind in paths:
  profile=analyze(path,kind);profile['forecast_holdout']=forecast(profile);results[key]=profile
 args.out.write_text(json.dumps(results,indent=2,allow_nan=False))
 print(json.dumps({k:{'rows':v['rows'],'leaders':[v['volume_leader'],v['value_leader'],v['rate_leader']],'forecast':{m:v['forecast_holdout'].get(m) for m in ['seasonal_naive','trend_seasonality_regression']}} for k,v in results.items()},indent=2))
