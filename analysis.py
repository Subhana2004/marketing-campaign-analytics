"""Reproduce public Criteo campaign metrics with SQLite and Python.
Run from any directory; requires pandas, pyarrow. Input raw/criteo-shard0.parquet
is the first time-ordered shard from Criteo's publisher-hosted Hugging Face dataset.
"""
import argparse, json, sqlite3
from pathlib import Path
import pandas as pd
import pyarrow.parquet as pq
import numpy as np

ROOT=Path(__file__).resolve().parent
FIELDS=['timestamp','campaign','conversion','conversion_id','attribution','click','cost']
parser=argparse.ArgumentParser()
parser.add_argument('--input',type=Path, default=ROOT/'raw/criteo-shard0.parquet')
parser.add_argument('--output',type=Path, default=ROOT/'outputs')
args=parser.parse_args()
out=args.output; out.mkdir(parents=True,exist_ok=True)
source=pq.ParquetFile(args.input)
db=sqlite3.connect(':memory:')
db.execute('CREATE TABLE impressions(timestamp INTEGER NOT NULL,campaign INTEGER NOT NULL,conversion INTEGER NOT NULL,conversion_id INTEGER NOT NULL,attribution INTEGER NOT NULL,click INTEGER NOT NULL,cost REAL NOT NULL)')
raw_count=raw_clicks=0; raw_cost=0.; observed_ids=set(); attributed_ids=set()
nulls=0; flagged_rows=0; first=10**30; last=-1
for batch in source.iter_batches(batch_size=100_000,columns=FIELDS):
    f=batch.to_pandas()
    nulls += int(f.isna().sum().sum())
    if f.isna().any().any(): raise ValueError('Unexpected nulls: stop rather than silently drop')
    if ((f.timestamp<0)|(f.cost<0)).any() or not all(f[c].isin([0,1]).all() for c in ('click','conversion','attribution')): raise ValueError('Invalid timestamp, flags or cost')
    if ((f.attribution==1)&((f.conversion!=1)|(f.conversion_id<0))).any(): raise ValueError('Invalid attributed conversion')
    raw_count += len(f); raw_clicks+=int(f.click.sum()); raw_cost+=float(f.cost.sum())
    observed_ids.update(f.loc[(f.conversion==1)&(f.conversion_id>=0),'conversion_id'].astype(int))
    flag=(f.conversion==1)&(f.attribution==1)&(f.conversion_id>=0)
    flagged_rows += int(flag.sum()); attributed_ids.update(f.loc[flag,'conversion_id'].astype(int))
    first=min(first,int(f.timestamp.min()));last=max(last,int(f.timestamp.max()))
    db.executemany('INSERT INTO impressions VALUES (?,?,?,?,?,?,?)',f.itertuples(index=False,name=None))
db.executescript((ROOT/'sql/campaign_analytics.sql').read_text())
campaign=pd.read_sql_query('SELECT * FROM campaign_metrics ORDER BY transformed_cost DESC,campaign',db)
day=pd.read_sql_query('SELECT * FROM daily_metrics ORDER BY day',db)
grain=pd.read_sql_query('SELECT * FROM campaign_day ORDER BY day,campaign',db)
# Expose campaign identifiers as text, not as a numeric metric.
for d in (campaign,grain): d['campaign']=d['campaign'].astype(str)
total_cost=float(campaign.transformed_cost.sum()); total_imp=int(campaign.impressions.sum()); total_click=int(campaign.clicks.sum()); total_attr=int(campaign.attributed_conversions.sum())
# Independent raw-to-aggregate reconciliation; conversion allocation never duplicated.
assert total_imp==raw_count==source.metadata.num_rows
assert total_click==raw_clicks
assert np.isclose(total_cost,raw_cost,rtol=1e-10,atol=1e-10)
assert total_attr==len(attributed_ids)
assert int(day.impressions.sum())==total_imp and int(day.attributed_conversions.sum())==total_attr
assert int(grain.impressions.sum())==total_imp and int(grain.attributed_conversions.sum())==total_attr
assert not grain.duplicated(['campaign','day']).any()
campaign['cost_share']=campaign.transformed_cost/total_cost
campaign['attributed_conversion_share']=campaign.attributed_conversions/total_attr
campaign['eligible_for_comparison']=(campaign.impressions>=10000)&(campaign.attributed_conversions>=10)
eligible=campaign[campaign.eligible_for_comparison].copy()
eligible['relative_cpa_index']=eligible.transformed_cost_per_attributed_conversion/(total_cost/total_attr)
eligible['review_flag']=np.where(eligible.relative_cpa_index>=1.5,'Investigate',np.where(eligible.relative_cpa_index<=0.75,'Efficient candidate','Monitor'))
eligible=eligible.sort_values(['transformed_cost','campaign'],ascending=[False,True])
# Comparison is observational and not a causal recommendation.
campaign=campaign.merge(eligible[['campaign','relative_cpa_index','review_flag']],on='campaign',how='left')
campaign['review_flag']=campaign.review_flag.fillna('Insufficient sample')
campaign.to_csv(out/'campaign_metrics.csv',index=False)
day.to_csv(out/'daily_metrics.csv',index=False)
grain.to_csv(out/'campaign_day.csv',index=False)
eligible.to_csv(out/'eligible_campaigns.csv',index=False)
meta={'impressions':total_imp,'clicks':total_click,'campaigns':len(campaign),
 'transformed_cost':total_cost,'attributed_conversions':total_attr,'observed_unique_conversions':len(observed_ids),
 'attribution_flagged_impressions':flagged_rows,'duplicate_attribution_rows_removed':flagged_rows-total_attr,
 'ctr':total_click/total_imp,'attributed_conversion_rate':total_attr/total_imp,
 'transformed_cost_per_click':total_cost/total_click,
 'transformed_cost_per_attributed_conversion':total_cost/total_attr,
 'timestamp_first':first,'timestamp_last':last,'days_included':len(day),
 'eligible_campaigns':len(eligible),'investigate_campaigns':int((eligible.review_flag=='Investigate').sum()),
 'efficient_candidates':int((eligible.review_flag=='Efficient candidate').sum()),
 'null_source_fields':nulls,'first_shard_rows':source.metadata.num_rows,'reconciliation':'PASS'}
(out/'summary.json').write_text(json.dumps(meta,indent=2)+'\n')
def matrix(d): return [list(d.columns)]+d.astype(object).where(pd.notnull(d),None).values.tolist()
top=campaign.head(10)
risk=eligible[eligible.review_flag=='Investigate'].head(10)
best=eligible[eligible.review_flag=='Efficient candidate'].sort_values('transformed_cost',ascending=False).head(10)
dashboard={'summary':meta,'campaign':matrix(campaign),'daily':matrix(day),
 'top':matrix(top),'risk':matrix(risk),'efficient':matrix(best)}
(out/'dashboard_data.json').write_text(json.dumps(dashboard,allow_nan=False))
print(json.dumps(meta,indent=2))
print('\nTop campaigns by transformed cost:\n',top[['campaign','impressions','clicks','attributed_conversions','transformed_cost','transformed_cost_per_attributed_conversion','cost_share','attributed_conversion_share']].to_string(index=False))
print('\nInvestigate:\n',risk[['campaign','transformed_cost','attributed_conversions','relative_cpa_index']].to_string(index=False))
print('\nEfficient candidates:\n',best[['campaign','transformed_cost','attributed_conversions','relative_cpa_index']].to_string(index=False))
