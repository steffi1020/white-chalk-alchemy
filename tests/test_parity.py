from pathlib import Path
from itertools import product
import json, subprocess
import joblib, numpy as np
root=Path(__file__).resolve().parent.parent
forest=joblib.load(root/'model/forest.joblib')
xs=np.array(list(product(range(40,101),range(10,91),range(2,31))))
probs=forest.predict_proba(xs)
js=np.array(json.loads(subprocess.check_output(['node',str(root/'tests/parity.cjs')])))
max_error=float(np.abs(js[:,1:]-probs).max())
mismatch=int(np.sum(js[:,0]!=probs.argmax(axis=1)))
print(f'{len(xs)} valid input combinations; {mismatch} class mismatches; max probability error={max_error:.17g}')
assert mismatch==0 and max_error<1e-12
