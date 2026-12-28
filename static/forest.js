/* Evaluates the actual exported sklearn tree structures. No hand-authored label rules. */
(function (root) {
  'use strict';
  const FEATURES = ['temperature','concentration','stirs'];
  const BOUNDS = [[40,100],[10,90],[2,30]];
  function createPredictor(manifest,trees) {
    if(manifest.algorithm!=='RandomForestClassifier'||manifest.n_estimators!==trees.length||trees.length===0||manifest.features.join(',')!==FEATURES.join(',')) throw new Error('Invalid exported model');
    const classes=manifest.classes;
    return function predict(inputs) {
      const x=FEATURES.map((key,i)=>{
        const v=inputs[key];
        if(!Number.isInteger(v)||v<BOUNDS[i][0]||v>BOUNDS[i][1])throw new RangeError('Invalid '+key);
        return Math.fround(v);
      });
      const sum=classes.map(()=>0);
      for(const tree of trees){
        let node=tree[0];
        while(node.length===4)node=tree[x[node[0]]<=node[1]?node[2]:node[3]];
        if(node.length!==classes.length)throw new Error('Invalid leaf');
        for(let i=0;i<sum.length;i++)sum[i]+=node[i];
      }
      const probs=sum.map(v=>v/trees.length);
      let best=0;
      for(let i=1;i<probs.length;i++)if(probs[i]>probs[best])best=i;
      return {quality:classes[best],probabilities:Object.fromEntries(classes.map((c,i)=>[c,probs[i]])),model:manifest.algorithm,inputs:{...inputs}};
    };
  }
  async function load(base='./forest/') {
    const read=async url=>{const r=await fetch(url);if(!r.ok)throw new Error('Model asset HTTP '+r.status);return r.json()};
    const manifest=await read(base+'manifest.json');
    const chunks=await Promise.all(manifest.chunks.map(name=>read(base+name)));
    return createPredictor(manifest,chunks.flat());
  }
  const api={createPredictor,load};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.AlchemyForest=api;
})(globalThis);
