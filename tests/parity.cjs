const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../static/forest');
const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
const trees=m.chunks.flatMap(n=>JSON.parse(fs.readFileSync(path.join(dir,n))));
const predict=require('../static/forest.js').createPredictor(m,trees);
const results=[];
for(let temperature=40;temperature<=100;temperature++)
for(let concentration=10;concentration<=90;concentration++)
for(let stirs=2;stirs<=30;stirs++){
  const r=predict({temperature,concentration,stirs});
  results.push([m.classes.indexOf(r.quality), ...m.classes.map(c=>r.probabilities[c])]);
}
process.stdout.write(JSON.stringify(results));
