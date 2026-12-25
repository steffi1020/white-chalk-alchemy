"""Reproducible educational synthetic dataset and actual Random Forest training."""
from pathlib import Path
import csv, json
import numpy as np
import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, f1_score, confusion_matrix, classification_report
from sklearn.dummy import DummyClassifier
import sklearn

ROOT = Path(__file__).resolve().parent
FEATURES = ["temperature", "concentration", "stirs"]
CLASSES = ["unstable", "standard", "excellent"]
SEED = 42
BOUNDS = [(40,100),(10,90),(2,30)]

def fictional_scores(x):
    """ONLY used to generate fictional labels, never called at inference."""
    t,c,s=x.T
    # Smooth nonlinear optimum and interactions, in invented game units.
    dt=(t-72)/23
    dc=(c-60)/30
    ds=(s-18)/11
    return 100-32*dt**2-32*dc**2-30*ds**2-12*np.abs(dt*dc)-9*np.abs(dc*ds)

def make_data():
    rng=np.random.default_rng(20261220)
    values=set()
    while len(values)<1800:
        values.add(tuple(int(rng.integers(lo,hi+1)) for lo,hi in BOUNDS))
    while len(values)<3000:
        values.add((int(rng.integers(57,88)),int(rng.integers(40,79)),int(rng.integers(10,27))))
    x=np.array(sorted(values),dtype=np.int64)
    scores=fictional_scores(x)
    y=np.select([scores<55,scores<83],[CLASSES[0],CLASSES[1]],default=CLASSES[2])
    return x,y

def train():
    x,y=make_data()
    idx_train,idx_test=train_test_split(np.arange(len(x)),test_size=.25,random_state=SEED,stratify=y)
    assert not set(idx_train)&set(idx_test)
    forest=RandomForestClassifier(n_estimators=120,max_depth=12,min_samples_leaf=2,random_state=SEED,n_jobs=1,class_weight="balanced")
    forest.fit(x[idx_train],y[idx_train])
    pred=forest.predict(x[idx_test])
    dummy=DummyClassifier(strategy="most_frequent").fit(x[idx_train],y[idx_train])
    report=classification_report(y[idx_test],pred,labels=CLASSES,output_dict=True,zero_division=0)
    metrics={
        "algorithm":"RandomForestClassifier","dataset":"synthetic fictional potion experiments; not empirical chemistry",
        "seed":SEED,"features":FEATURES,"classes":CLASSES,"samples":len(x),"train_samples":len(idx_train),"test_samples":len(idx_test),
        "class_counts":{k:int(np.sum(y==k)) for k in CLASSES},
        "accuracy":float(accuracy_score(y[idx_test],pred)),"macro_f1":float(f1_score(y[idx_test],pred,average="macro")),
        "baseline_accuracy":float(dummy.score(x[idx_test],y[idx_test])),
        "confusion_matrix":confusion_matrix(y[idx_test],pred,labels=CLASSES).tolist(),
        "classification_report":report,"feature_importances":dict(zip(FEATURES,map(float,forest.feature_importances_))),
        "hyperparameters":{"n_estimators":120,"max_depth":12,"min_samples_leaf":2,"class_weight":"balanced"},
        "sklearn_version":sklearn.__version__}
    path=ROOT/'model'; path.mkdir(exist_ok=True)
    joblib.dump(forest,path/'forest.joblib',compress=3)
    (path/'metrics.json').write_text(json.dumps(metrics,ensure_ascii=False,indent=2),encoding='utf-8')
    split=set(idx_test)
    with (path/'dataset.csv').open('w',newline='',encoding='utf-8') as f:
        w=csv.writer(f);w.writerow([*FEATURES,"quality","split"])
        w.writerows([*row,label,"test" if i in split else "train"] for i,(row,label) in enumerate(zip(x,y)))
    print(json.dumps({k:metrics[k] for k in ('samples','train_samples','test_samples','class_counts','accuracy','macro_f1','baseline_accuracy','confusion_matrix')},indent=2))
    print('Game path examples:',list(zip([[72,60,18],[55,40,12],[40,10,2]],forest.predict([[72,60,18],[55,40,12],[40,10,2]]).tolist())))
    return forest, metrics

if __name__=="__main__":
    train()
