"""Baseline daily route demand model. Expects historical CSV with service_date, route_id, passenger_count."""
import argparse, json
from pathlib import Path
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
import joblib
p=argparse.ArgumentParser();p.add_argument('--input',default='data-science/demand_forecast/sample_daily_demand.csv');p.add_argument('--output',default='artifacts/route_demand_model.joblib');a=p.parse_args()
df=pd.read_csv(a.input,parse_dates=['service_date']).sort_values('service_date')
if len(df)<30: raise SystemExit('At least 30 daily observations are recommended for this baseline.')
df['day_of_week']=df.service_date.dt.dayofweek;df['month']=df.service_date.dt.month;df['day_of_month']=df.service_date.dt.day
features=['route_id','day_of_week','month','day_of_month'];cut=max(1,int(len(df)*.8));train,test=df.iloc[:cut],df.iloc[cut:]
pre=ColumnTransformer([('route',OneHotEncoder(handle_unknown='ignore'),['route_id'])],remainder='passthrough')
model=Pipeline([('features',pre),('regressor',HistGradientBoostingRegressor(max_iter=150,learning_rate=.08,l2_regularization=1.0))])
model.fit(train[features],train.passenger_count);pred=model.predict(test[features]);mae=mean_absolute_error(test.passenger_count,pred)
out=Path(a.output);out.parent.mkdir(parents=True,exist_ok=True);joblib.dump(model,out)
print(json.dumps({'model':str(out),'holdout_rows':len(test),'mae_passengers':round(float(mae),3)},indent=2))
