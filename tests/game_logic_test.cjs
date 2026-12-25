// Lightweight DOM-mock integration check; calls the real local HTTP inference API.
// This checks JS event handlers and persistence, not browser layout/rendering.
const fs=require("fs"),vm=require("vm"),assert=require("node:assert/strict");
const root=require("path").join(__dirname,"..");
const html=fs.readFileSync(root+"/static/index.html","utf8");
const js=fs.readFileSync(root+"/static/game.js","utf8");
const url=process.env.GAME_URL||"http://127.0.0.1:8765";
function environment(saved){
 const els=new Map();
 class Element{
  constructor(id){this.id=id;this._html="";this.textContent="";this.value="";this.disabled=false;this.hidden=false;this.style={setProperty(){}};this.dataset={};this.events={};this.children={};const classes=new Set();this.classList={toggle:(c,b)=>b?classes.add(c):classes.delete(c),contains:c=>classes.has(c),add:c=>classes.add(c),remove:c=>classes.delete(c)}}
  set innerHTML(v){this._html=v;for(const m of v.matchAll(/\bid=["']([^"']+)["']/g)){els.set(m[1],new Element(m[1]))}}
  get innerHTML(){return this._html}
  querySelector(s){return this.children[s]??=new Element(s)}
  addEventListener(t,fn){this.events[t]=fn}
  getContext(){return {imageSmoothingEnabled:false,clearRect(){},drawImage(){}}}
  scrollIntoView(){} showModal(){} close(){} click(){return this.onclick?.({preventDefault(){}})}
 }
 for(const m of html.matchAll(/\bid=["']([^"']+)["']/g))els.set(m[1],new Element(m[1]));
 const document={getElementById:id=>els.get(id),querySelectorAll:s=>["stars","shelf","notes","box","bench"].map(k=>els.get(k)),createElement:()=>new Element("a")};
 const localStorage={getItem:k=>saved[k]||null,setItem:(k,v)=>{saved[k]=v}};
 class Img{set src(v){this._src=v;this.complete=true;this.naturalWidth=1536;this.onload?.()}}
 const context=vm.createContext({document,localStorage,structuredClone,performance,Image:Img,Promise,fetch:(p,opt)=>fetch(url+p,opt),requestAnimationFrame:()=>0,window:{matchMedia:()=>({matches:false}),innerWidth:1440},setTimeout:()=>0,console,confirm:()=>true,Blob,URL});
 vm.runInContext(js,context);
 const state=()=>JSON.parse(saved["whiteChalkAlchemy.v1"]);
 return {get:id=>els.get(id),state,context};
}
(async()=>{
 for (const [params,expected,ending] of [[[72,60,18],"excellent","best"],[[55,40,12],"standard","standard"],[[40,10,2],"unstable","failed"]]){
  const saved={};const e=environment(saved);
  for(let i=0;i<80&&e.get("modelStatus").textContent!=="模型已載入";i++)await new Promise(r=>setTimeout(r,50));
  assert.equal(e.get("modelStatus").textContent,"模型已載入");assert.equal(e.get("inputs").disabled,true);
  e.get("player-name").value="測試助手";e.get("login-form").onsubmit({preventDefault(){}});e.get("story-skip").click();e.get("story-next").click();e.get("start").click();for(const key of ["stars","shelf","notes"])e.get(key).click();
  assert.equal(Object.keys(e.state().clues).length,3);assert.equal(e.state().affinity,24);
  e.get("box").click();e.get("password").value="111";e.get("passwordForm").onsubmit({preventDefault(){}});
  assert.equal(e.state().unlocked,false);
  e.get("password").value="342";e.get("passwordForm").onsubmit({preventDefault(){}});
  assert.equal(e.state().unlocked,true);
  e.get("answerB").click();assert.equal(e.state().analyzed,false);
  e.get("answerA").click();assert.equal(e.state().analyzed,true);
  e.get("openBench").click();assert.equal(e.get("inputs").disabled,false);
  for(let i=0;i<3;i++){const key=["temperature","concentration","stirs"][i];e.get(key).events.input({target:{value:String(params[i])}})}
  await e.get("brew").onclick();
  assert.equal(e.state().records[0].quality,expected);assert.equal(e.state().records[0].model,"RandomForestClassifier");
  const trust=e.state().affinity;await e.get("brew").onclick();assert.equal(e.state().records.length,2);assert.equal(e.state().affinity,trust);
  await e.get("about").onclick();assert(e.get("modal-content").innerHTML.includes("92.4%"));
  const reloaded=environment(saved);assert.equal(reloaded.state().records.length,2);assert.equal(reloaded.get("player-name").value,"測試助手");reloaded.get("login-resume").click();
  reloaded.get("submit").click();assert.equal(reloaded.state().ending,ending);assert.equal(reloaded.get("inputs").disabled,true);
  console.log("PASS game logic + actual HTTP prediction + reload:",expected,ending);
 }
})().catch(e=>{console.error(e);process.exitCode=1})
