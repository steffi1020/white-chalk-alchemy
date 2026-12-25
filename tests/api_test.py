from pathlib import Path
import sys, hashlib, json, csv
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from app import app,ROOT
import joblib
from sklearn.ensemble import RandomForestClassifier
import numpy as np
model=joblib.load(ROOT/'model'/'forest.joblib')
assert isinstance(model,RandomForestClassifier)
with (ROOT/'model'/'dataset.csv').open() as f:rows=list(csv.DictReader(f))
assert len(rows)==3000 and len({(r['temperature'],r['concentration'],r['stirs']) for r in rows})==len(rows)
assert sum(r['split']=='test' for r in rows)==750
test=[r for r in rows if r['split']=='test']
x=np.array([[int(r[k]) for k in ('temperature','concentration','stirs')] for r in test])
y=np.array([r['quality'] for r in test])
metrics=json.loads((ROOT/'model'/'metrics.json').read_text())
assert abs(float(model.score(x,y))-metrics['accuracy'])<1e-12
assert hashlib.sha256((ROOT/'static'/'albedo.png').read_bytes()).hexdigest()=='a74fb9bf9c42394dd4964cebab3db3927bf982923ed5adfa87a638e0c862cf46'
with TestClient(app) as c:
 for url in ['/','/health','/api/metrics','/static/albedo.png','/static/animations.json','/static/lab.svg','/static/game.js','/static/style.css']:
  assert c.get(url).status_code==200,url
 for inputs,expected in [((72,60,18),'excellent'),((55,40,12),'standard'),((40,10,2),'unstable')]:
  data=dict(zip(['temperature','concentration','stirs'],inputs))
  r=c.post('/api/predict',json=data);assert r.status_code==200,r.text
  result=r.json();assert result['quality']==expected==str(model.predict([inputs])[0])
  for key,p in zip(model.classes_,model.predict_proba([inputs])[0]):assert abs(result['probabilities'][key]-p)<1e-12
  assert abs(sum(result['probabilities'].values())-1)<1e-12
 for bad in [{'temperature':101,'concentration':40,'stirs':12},{'temperature':72,'concentration':-1,'stirs':12},{'temperature':'72','concentration':60,'stirs':18},{}]:
  assert c.post('/api/predict',json=bad).status_code==422
print("PASS dataset, exact holdout score, asset checksum, API, actual model inference & invalid inputs")
