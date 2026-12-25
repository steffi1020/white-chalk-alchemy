"""Same-origin FastAPI backend; inference calls the trained model, not label generator."""
import json
from pathlib import Path
from contextlib import asynccontextmanager
import joblib
import numpy as np
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sklearn.ensemble import RandomForestClassifier

ROOT=Path(__file__).resolve().parent
@asynccontextmanager
async def lifespan(app):
    app.state.forest=joblib.load(ROOT/'model'/'forest.joblib')
    if not isinstance(app.state.forest,RandomForestClassifier):
        raise RuntimeError('Invalid model artifact')
    app.state.metrics=json.loads((ROOT/'model'/'metrics.json').read_text(encoding='utf-8'))
    yield

app=FastAPI(title='白堊之花 · 煉金模型',lifespan=lifespan)
app.mount('/static',StaticFiles(directory=ROOT/'static'),name='static')

class Experiment(BaseModel):
    temperature: int=Field(ge=40,le=100,strict=True)
    concentration: int=Field(ge=10,le=90,strict=True)
    stirs: int=Field(ge=2,le=30,strict=True)

@app.get('/')
def home():
    return FileResponse(ROOT/'static'/'index.html')

@app.get('/health')
def health(request:Request):
    return {"status":"ok","model":type(request.app.state.forest).__name__}

@app.get('/api/metrics')
def metrics(request:Request):
    return request.app.state.metrics

@app.post('/api/predict')
def predict(exp:Experiment, request:Request):
    model=request.app.state.forest
    features=np.array([[exp.temperature,exp.concentration,exp.stirs]])
    label=str(model.predict(features)[0])
    probabilities={str(k):float(p) for k,p in zip(model.classes_,model.predict_proba(features)[0])}
    return {"quality":label,"probabilities":probabilities,"model":"RandomForestClassifier","inputs":exp.model_dump()}
