"""Export trained sklearn forest without retraining or changing its decisions."""
from pathlib import Path
import json, hashlib
import joblib
from sklearn.ensemble import RandomForestClassifier
ROOT=Path(__file__).resolve().parent
def emit():
    model_path=ROOT/'model'/'forest.joblib'
    model=joblib.load(model_path)
    if not isinstance(model,RandomForestClassifier): raise TypeError("Not a trained forest")
    output=ROOT/'static'/'forest'
    output.mkdir(exist_ok=True)
    chunks=[]
    for k in range(0,len(model.estimators_),8):
        trees=[]
        for estimator in model.estimators_[k:k+8]:
            t=estimator.tree_
            nodes=[]
            for i in range(t.node_count):
                if t.children_left[i]<0:
                    v=t.value[i,0]
                    nodes.append([float(x) for x in v])
                else:
                    nodes.append([int(t.feature[i]),float(t.threshold[i]),int(t.children_left[i]),int(t.children_right[i])])
            trees.append(nodes)
        name=f'trees-{k//8:02d}.json'
        (output/name).write_text(json.dumps(trees,separators=(',',':')), encoding='utf-8')
        chunks.append(name)
    manifest={'algorithm':'RandomForestClassifier','classes':model.classes_.tolist(),'features':['temperature','concentration','stirs'],'n_estimators':len(model.estimators_),'chunks':chunks,'source_sha256':hashlib.sha256(model_path.read_bytes()).hexdigest()}
    (output/'manifest.json').write_text(json.dumps(manifest,separators=(',',':')), encoding='utf-8')
    (ROOT/'static'/'metrics.json').write_bytes((ROOT/'model'/'metrics.json').read_bytes())
    print(manifest)
if __name__=='__main__': emit()
