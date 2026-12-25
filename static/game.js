"use strict";
const $ = id => document.getElementById(id);
const QUALITY={excellent:"極品",standard:"合格",unstable:"不穩定"};
const CLUES={
 stars:{n:3,label:"星圖",desc:"天幕上亮著三顆金色四芒星。",text:"阿貝多：可莉很喜歡在我畫的星圖上添幾顆星星。你仔細數數發光的四芒星。",hint:"3 顆四芒星",x:66},
 shelf:{n:4,label:"藥瓶架",desc:"架上排著四個藍色元素瓶。",text:"阿貝多：我的藥瓶已經重新排列過了。只數藍色的瓶子，不必數其他器材。",hint:"4 瓶藍色藥劑",x:29},
 notes:{n:2,label:"研究桌",desc:"打開的筆記旁放著兩本金色書冊。",text:"阿貝多：這兩本金色封皮的研究冊是我留下的。至於舊的校準數據……可莉似乎拿去藏起來了。",hint:"2 本金色研究冊",x:73}
};
const DEFAULT={version:1,clues:{},unlocked:false,analyzed:false,affinity:0,records:[],ending:null,params:{temperature:55,concentration:40,stirs:12}};
const STORAGE="whiteChalkAlchemy.v1";
function loadState(){try{const s=JSON.parse(localStorage.getItem(STORAGE));if(s&&s.version===1&&s.records instanceof Array&&s.clues&&s.params) return {...structuredClone(DEFAULT),...s}}catch{} return structuredClone(DEFAULT)}
let state=loadState(), busy=false, modelReady=false, metricsCache=null;
function save(){try{localStorage.setItem(STORAGE,JSON.stringify(state))}catch{}}
function gain(n){state.affinity=Math.max(0,Math.min(100,state.affinity+n))}
const qualityName=q=>QUALITY[q]||"未知";
const escapeHTML=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function speech(tag,who,html){$("dialogTag").textContent=tag;$("dialog").innerHTML='<div class="speaker">'+escapeHTML(who)+'</div>'+html}
function active(id){document.querySelectorAll(".hotspot").forEach(x=>x.classList.toggle("active",x.id===id))}
function render(){
 const count=Object.keys(state.clues).length;
 $("affinity").innerHTML=state.affinity+"<span> / 100</span>";
 $("affinityBar").style.width=state.affinity+"%";
 $("trust").textContent=state.affinity>=70?"默契十足的助手":state.affinity>=45?"值得信任的助手":state.affinity>=20?"逐漸建立默契":"初次協作";
 $("clueCount").textContent=count+" / 3";
 for(const [key,c] of Object.entries(CLUES)){
  const found=!!state.clues[key], el=$("clue-"+key);
  el.classList.toggle("found",found);$(key).classList.toggle("found",found);
  el.querySelector("small").textContent=found?c.hint:"未發現";
  el.querySelector("strong").textContent=found?c.n:"?";
 }
 $("box").classList.toggle("found",state.unlocked);
 $("bench").classList.toggle("found",state.records.length>0);
 $("questNote").textContent=state.unlocked?"研究數據已取回。利用筆記找出最佳參數，不妨比較不同預測。":"可莉留下了便條：「密碼要按照星星、藍瓶、金冊的順序喔！」";
 const stage=state.ending?4:state.records.length?3:state.unlocked?2:count===3?1:0;
 ["clues","box","brew","end"].forEach((s,i)=>{const el=$("step-"+s);el.classList.toggle("done",i<stage);el.classList.toggle("current",i===stage)});
 $("objective").textContent=state.ending?"委託已完成，可重新開始探索其他結局。":state.records.length?"進行更多實驗，或向騎士團提交最近一次成果。":state.unlocked?"使用研究數據與 Random Forest 模型進行實驗。":count===3?"三個線索齊全，打開可莉的密碼盒！":"探索實驗室，找出密碼盒的三個線索。";
 $("lock-banner").hidden=state.unlocked;
 $("inputs").disabled=!state.unlocked||!!state.ending||busy||!modelReady;
 $("submit").disabled=busy||!state.records.length||!!state.ending;
 $("download").disabled=!state.records.length;
 $("modelStatus").textContent=modelReady?"模型已載入": "模型連線中";
 for(const key of ["temperature","concentration","stirs"]){$(key).value=state.params[key];$(key+"Val").value=state.params[key]}
 $("records").innerHTML=state.records.length?state.records.map((r,i)=>'<tr><td>'+String(i+1).padStart(2,"0")+'</td><td>'+r.inputs.temperature+'</td><td>'+r.inputs.concentration+'%</td><td>'+r.inputs.stirs+'</td><td class="quality '+r.quality+'">'+qualityName(r.quality)+'</td><td>'+Math.round(r.probabilities[r.quality]*100)+'%</td></tr>').join(""):'<tr><td colspan="6">尚未進行實驗。</td></tr>';
 updateGuide();
 save();
}
function intro(){
 active(null);
 speech("序章","阿貝多",'<p>「那麼，助手，我們開始吧。可莉的便條提到了<b>星星、藍瓶、金冊</b>。點擊實驗室內的物件，觀察數量。」</p><p class="small">探索時可隨時看上方新手導航與右側手帳。先收集三個線索，最後才會開放煉金台。</p><button class="primary" id="start">開始探索</button>');
 $("start").onclick=()=>{speech("探索","阿貝多","<p>「那麼，請從藥瓶架、星圖和研究桌開始吧。找到的資料會記在右側手帳中。」</p><p class='small'>三處物件都能點擊；可以直接看畫面中的數量，也可以聽我的觀察。</p>");animateAction("waving");};
}
function showClue(key){
 const c=CLUES[key];
 if(!state.clues[key]){state.clues[key]=true;gain(8)}
 speech("線索已記錄",c.label,'<p>'+escapeHTML(c.text)+'</p><div class="quote"><b>'+escapeHTML(c.desc)+'</b></div><p class="small">已記入助手手帳。仔細數數物件，就能拼出密碼。</p>');
 moveTo(c.x,"review");active(key);render();
}
function showBox(){
 active("box");moveTo(24,"waiting");
 if(state.unlocked){showData();return}
 speech("密碼盒","可莉的便條",'<p>「嘻嘻！阿貝多哥哥的數據我收好了！按照 <b>星星 → 藍瓶 → 金冊</b> 的順序數數看，就能打開！」</p><form class="password-row" id="passwordForm"><input id="password" type="text" inputmode="numeric" maxlength="3" pattern="[0-9]{3}" autocomplete="off" aria-label="三位數密碼" placeholder="···" required><button class="primary" type="submit">開啟盒子</button></form><div class="feedback" id="boxFeedback" role="status"></div><p class="small">可隨時回去調查，猜錯不用重來。</p>');
 $("passwordForm").onsubmit=e=>{e.preventDefault();if($("password").value===String(CLUES.stars.n)+CLUES.shelf.n+CLUES.notes.n){
 state.unlocked=true;gain(18);render();animateAction("jumping");showData();
 }else{$("boxFeedback").textContent="咔噠……密碼不一致，順序是星圖、藍瓶、金冊。";animateAction("failed")}};
}
function showData(){
 speech("研究數據","阿貝多",'<p>「打開了。這些是舊實驗的合格範圍與優良樣本，從三個變數中找出最接近中心的參數。」</p><div class="hint-list"><div>溫度<b>68–76</b>穩定區間</div><div>元素力濃度<b>54–66</b>穩定區間</div><div>攪拌次數<b>16–20</b>穩定區間</div></div><p>研究員的兩筆極品記錄：<b>(70, 58, 17)</b> 與 <b>(74, 62, 19)</b>。如果取它們的平均，第一個建議實驗值會是哪組？</p><div class="password-row"><button class="secondary" id="answerA">72 / 60 / 18</button><button class="secondary" id="answerB">68 / 54 / 16</button><button class="secondary" id="answerC">76 / 66 / 20</button></div><div class="feedback" id="dataFeedback">'+(state.analyzed?"已完成數據分析。":"")+'</div><button class="primary" id="openBench">前往煉金台</button>');
 $("answerA").onclick=()=>{if(!state.analyzed){state.analyzed=true;gain(12)}$("dataFeedback").textContent="正確！這組中央值是很好的實驗起點，但最終品質仍以模型推論為準。";animateAction("waving");render()};
 for(const id of ["answerB","answerC"])$(id).onclick=()=>{$("dataFeedback").textContent="再試試看，把兩筆樣本的每個變數分別相加除以二。";animateAction("running")};
 $("openBench").onclick=showBench;
}
function showBench(){
 active("bench");moveTo(67,"running");
 if(!state.unlocked){speech("煉金台","阿貝多","<p>「現在還缺乏校準數據。先找到可莉的密碼盒，確定研究資料後再開始。」</p>");return}
 speech("煉金台","阿貝多",'<p>「你可以調整三項參數。模型從過去的虛構實驗樣本學習，會預測這次藥劑的品質；它不像固定配方，只要輸入略有改變，預測機率也可能改變。」</p><p class="quote">不要怕失敗。記下每次結果，比較參數及三種品質的機率，再把最合適的成果提交給騎士團。</p><button class="secondary" id="reviewData">重看研究數據</button>');
 $("reviewData").onclick=showData;
 if(window.innerWidth<851)$("experiment").scrollIntoView({behavior:"smooth",block:"start"});
}
function talk(){
 active(null);animateAction("waving");
 if(state.ending){showEnding();return}
 if(state.unlocked){speech("對話","阿貝多",'<p>「你能從數據裡看到規律，就已經具備研究者的思考方式了。接下來交給你的判斷。」</p><button id="talkData" class="secondary">查看研究資料</button>');$("talkData").onclick=showData}
 else{speech("對話","阿貝多","<p>「星圖、藥瓶架、金色書冊……有趣。可莉的謎語似乎遵循某種順序。別急，我們一個一個找。」</p>")}
}
for(const key of Object.keys(CLUES))$(key).onclick=()=>{if(!state.ending)showClue(key);else showEnding()};
 $("talk").onclick=talk;$("box").onclick=()=>state.ending?showEnding():showBox();$("bench").onclick=()=>state.ending?showEnding():showBench();
for(const key of ["temperature","concentration","stirs"]){$(key).addEventListener("input",e=>{state.params[key]=Number(e.target.value);$(key+"Val").value=e.target.value;save()})}
function showPrediction(r){
 if(!r){$("prediction").className="prediction";$("prediction").textContent="模型將輸出藥劑品質及三類預測機率。";return}
 $("prediction").className="prediction "+r.quality;
 $("prediction").innerHTML='<strong>'+qualityName(r.quality)+'</strong>　模型預測<br><small>三種品質的 Random Forest 票選機率</small>'+["unstable","standard","excellent"].map(k=>{const pct=Math.round(r.probabilities[k]*100);return '<div class="prob-row"><span>'+QUALITY[k]+'</span><div class="prob-bar"><i style="width:'+pct+'%"></i></div><span>'+pct+'%</span></div>'}).join("");
}
$("brew").onclick=async()=>{
 if(busy||!state.unlocked||state.ending||!modelReady)return;
 busy=true;const inputs={...state.params};render();$("prediction").className="prediction";$("prediction").textContent="正在請 Python 模型進行推論……";animateAction("running",true);
 try{
 const response=await fetch("/api/predict",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(inputs)});
 if(!response.ok)throw Error("HTTP "+response.status);
 const r=await response.json();
 if(!Object.hasOwn(QUALITY,r.quality)||!r.probabilities||r.model!=="RandomForestClassifier")throw Error("模型回傳格式不符");
 // Repeated identical experiments are recorded but cannot farm affinity.
 if(!state.records.some(old=>Object.keys(inputs).every(k=>old.inputs[k]===inputs[k]))){
 gain(r.quality==="excellent"?22:r.quality==="standard"?10:-3);
 }
 state.records.push(r);showPrediction(r);
 const remarks={excellent:"「出色的成果，元素力在理想的校準區間內。你的觀察很敏銳。」",standard:"「足以使用，但仍有改進空間。試著調整一項變數，再與這筆資料比較。」",unstable:"「反應出現了不穩定性。不必懊惱，研究正是從理解失敗開始。」"};
 speech("實驗結果","阿貝多","<p>"+remarks[r.quality]+"</p><p class='small'>已記錄這次模型預測。調整參數可再次嘗試，或提交本次成果。</p>");
 animateAction(r.quality==="excellent"?"jumping":r.quality==="standard"?"review":"failed");
 }catch(e){$("prediction").textContent="推論暫時失敗，請稍後重試；未新增任何實驗紀錄。";animateAction("failed");console.error(e)}
 finally{busy=false;render()}
};
$("submit").onclick=()=>{
 if(!state.records.length||state.ending||busy)return;
 const last=state.records.at(-1);
 state.ending=last.quality==="unstable"?"failed":last.quality==="excellent"&&state.affinity>=65?"best":"standard";
 render();showEnding();
};
const ENDINGS={
 best:{title:"白堊之花 · 完美委託",subtitle:"TRUE END / 最佳結局",text:"極品藥劑通過模型評估，騎士團對本次成果十分滿意。阿貝多在研究筆記末頁寫上你的名字：「這是我們共同完成的研究，下次也一起吧。」",anim:"waving"},
 standard:{title:"煉金術的日常",subtitle:"NORMAL END / 普通結局",text:"騎士團接受了這次藥劑。阿貝多將紀錄收進資料夾：「下一次，我們還可以做得更好。謝謝你今天的協助。」",anim:"review"},
 failed:{title:"未完成的配方",subtitle:"BAD END / 失敗結局",text:"藥劑的模型預測為不穩定，騎士團暫不採用。阿貝多替你保留了每筆實驗資料：「失敗也是珍貴的觀察。讓我們從頭開始吧。」",anim:"failed"}
};
function showEnding(){
 if(!state.ending)return;
 const e=ENDINGS[state.ending];
 speech("委託結局","阿貝多",'<div class="endcard" id="ending"><small>'+e.subtitle+'</small><h2>'+e.title+'</h2><p>'+e.text+'</p></div><p class="small">提交品質：'+qualityName(state.records.at(-1).quality)+' · 好感度 '+state.affinity+' / 100 · '+state.records.length+' 次實驗</p><button class="primary" id="endReset">開啟另一輪委託</button>');
 $("endReset").onclick=resetGame;animateAction(e.anim);
}
function resetGame(){state=structuredClone(DEFAULT);busy=false;save();render();showPrediction(null);intro();animateAction("idle")}
$("reset").onclick=()=>{if(busy)return;if(confirm("清除這一輪遊戲進度與實驗紀錄？"))resetGame()};
$("download").onclick=()=>{
 const rows=[["experiment","temperature","concentration","stirs","predicted_quality","p_unstable","p_standard","p_excellent"],...state.records.map((r,i)=>[i+1,r.inputs.temperature,r.inputs.concentration,r.inputs.stirs,r.quality,r.probabilities.unstable,r.probabilities.standard,r.probabilities.excellent])];
 const blob=new Blob(["\ufeff"+rows.map(r=>r.join(",")).join("\n")],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);
 const a=document.createElement("a");a.href=url;a.download="alchemy-experiments.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$("close-modal").onclick=()=>$("modal").close();
$("about").onclick=async()=>{
 $("modal-title").textContent="這不是 if / else：AI 模型報告";$("modal-content").textContent="正在讀取訓練與測試報告……";$("modal").showModal();
 try{
 const m=metricsCache||await fetch("/api/metrics").then(r=>{if(!r.ok)throw Error(r.status);return r.json()});metricsCache=m;
 const pct=v=>(v*100).toFixed(1)+"%";
 $("modal-content").innerHTML='<p>Python / scikit-learn · 120 棵決策樹組成的 Random Forest 分類器。遊戲每次實驗透過 /api/predict 呼叫已訓練模型的 predict 與 predict_proba。</p><div class="metric-grid"><div>資料總數<b>'+m.samples+'</b></div><div>訓練 / 測試<b>'+m.train_samples+' / '+m.test_samples+'</b></div><div>測試準確率<b>'+pct(m.accuracy)+'</b></div><div>Macro-F1<b>'+pct(m.macro_f1)+'</b></div><div>多數類別基準<b>'+pct(m.baseline_accuracy)+'</b></div><div>模型樹數<b>'+m.hyperparameters.n_estimators+'</b></div></div><p>混淆矩陣（列為真實類別，欄為預測）</p><div class="table-wrap"><table><thead><tr><th>真實／預測</th>'+m.classes.map(k=>'<th>'+QUALITY[k]+'</th>').join("")+'</tr></thead><tbody>'+m.confusion_matrix.map((row,i)=>'<tr><th>'+QUALITY[m.classes[i]]+'</th>'+row.map(v=>'<td>'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table></div><p class="small">注意：標籤由教學用虛構規則產生。測試資料未參與訓練，這些分數只代表模型在虛構資料分布的表現，不能當成現實藥劑的有效性。</p>';
 }catch(e){$("modal-content").textContent="模型報告暫時無法載入，請稍後重試。"}
};
// Animation code: exact 12/20 atlas and recovered GIF frame timings.
const canvas=$("pet"),ctx=canvas.getContext("2d");
ctx.imageSmoothingEnabled=false;
let atlas=new Image(),config=null,anim="idle",animAt=0,until=0,loop=false,petX=50,targetX=null,afterMove="idle",last=0,nextPatrol=0,look=null,pointerAt=0;
const ANIMATION_LABELS={"idle":"待機 · 眨眼","running-right":"向右移動","running-left":"向左移動","waving":"揮手","jumping":"跳躍","failed":"失落","waiting":"坐下等待","running":"思考","review":"觀察"};
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function animateAction(s,keep=false){anim=s;animAt=performance.now();loop=keep;const duration=config?.states[s]?.durations.reduce((a,b)=>a+b,0)||1000;until=keep?Infinity:animAt+duration;targetX=null;nextPatrol=animAt+12000}
function moveTo(x,after){targetX=x;afterMove=after;anim=x>=petX?"running-right":"running-left";animAt=performance.now();loop=true;until=Infinity;nextPatrol=animAt+15000}
function frame(now){
 const dt=Math.min(.05,(now-(last||now))/1000);last=now;
 if(targetX!==null){const delta=targetX-petX;const step=dt*22;if(Math.abs(delta)<=step||reducedMotion){petX=targetX;targetX=null;animateAction(afterMove)}else petX+=Math.sign(delta)*step}
 else if(anim!=="idle"&&!loop&&now>=until)animateAction("idle");
 else if(!reducedMotion&&anim==="idle"&&!state.ending&&!busy&&!$("game-shell").hidden&&now>nextPatrol){nextPatrol=now+15000;moveTo(petX>52?39:58,"idle")}
 $("npc").style.left=petX+"%";
 if(config&&atlas.complete&&atlas.naturalWidth){
 const cfg=config.states[anim]||config.states.idle;let row=cfg.row,col=0;
 let elapsed=reducedMotion?0:(now-animAt)%cfg.durations.reduce((a,b)=>a+b,0);
 for(let i=0;i<cfg.durations.length;i++){if(elapsed<cfg.durations[i]){col=i;break}elapsed-=cfg.durations[i]}
 if(anim==="idle"&&look!==null&&now-pointerAt<850&&!reducedMotion){row=9+Math.floor(look/8);col=look%8}
 ctx.clearRect(0,0,192,208);ctx.drawImage(atlas,col*192,row*208,192,208,0,0,192,208);
 $("spriteState").textContent=(row>=9?"視線跟隨":ANIMATION_LABELS[anim]||"待機");canvas.dataset.state=anim;
 }requestAnimationFrame(frame)
}
 $("scene").addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect();const dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height*.46);
 if(Math.hypot(dx,dy)>12){look=(Math.round((Math.atan2(dx,-dy)*180/Math.PI+360)%360/22.5))%16;pointerAt=performance.now()}else look=null});
 $("scene").addEventListener("pointerleave",()=>{look=null});
Promise.all([fetch("/static/animations.json").then(r=>r.json()),new Promise((resolve,reject)=>{atlas.onload=resolve;atlas.onerror=reject;atlas.src="/static/albedo.png"})]).then(([c])=>{config=c;animateAction("idle");requestAnimationFrame(frame)}).catch(e=>{console.error(e);$("spriteState").textContent="素材載入失敗"});
async function health(){try{const r=await fetch("/health");const data=await r.json();modelReady=r.ok&&data.model==="RandomForestClassifier";render();if(!modelReady)setTimeout(health,2500)}catch{setTimeout(health,2500)}}
render();showPrediction(state.records.at(-1));
if(state.ending)showEnding();else if(state.unlocked){speech("繼續委託","阿貝多","<p>「歡迎回來。研究數據已取回，實驗可以繼續了。」</p><button class='primary' id='resumeBench'>繼續煉金</button>");$("resumeBench").onclick=showBench}else intro();
health();

// v2: local nickname entry, visual-novel opening and contextual player guide.
const PROFILE_KEY="whiteChalkAlchemy.assistant.v2";
let playerName="", storyIndex=0;
function readProfile(){try{return (localStorage.getItem(PROFILE_KEY)||"").slice(0,18)}catch{return ""}}
function saveProfile(n){try{localStorage.setItem(PROFILE_KEY,n)}catch{}}
function hasProgress(){return !!(state.unlocked||state.ending||Object.keys(state.clues).length||state.records.length)}
const STORY=[
 {place:"蒙德城・西風騎士團",title:"第一幕｜不尋常的委託",speaker:"旁白",text:()=> "清晨，蒙德城的鐘聲響起。你收到了一封蓋著騎士團印章的委託書，署名是首席煉金術士阿貝多。\n最近騎士團需要一種提升作戰表現的煉金藥劑，卻遲遲無法穩定完成配方。",detail:()=> "你帶著委託書來到他的實驗室，門已經開著。",row:0,col:0},
 {place:"阿貝多的實驗室・晨",title:"第二幕｜遺失的研究數據",speaker:"阿貝多",text:n=> "「"+n+"，你來得剛好。騎士團的委託有了些進展，但藥劑的品質會隨著溫度、元素力濃度與攪拌次數而改變。」\n「原本的數據應該就在研究桌上……嗯？」",detail:()=> "他翻了翻桌上的紙張，只找到一張可莉畫著四芒星的便條。",row:7,col:2},
 {place:"阿貝多的實驗室・密碼盒",title:"第三幕｜可莉的小惡作劇",speaker:"可莉的便條",text:()=> "「阿貝多哥哥的數據我先幫忙收好啦！在我的寶箱裡！如果想拿回去，就先數一數實驗室裡的星星、藍瓶和金色書冊吧。」",detail:()=> "阿貝多無奈地望向角落的木盒：「看來這次的研究，要從一道小謎題開始了。」",row:5,col:2},
 {place:"阿貝多的實驗室・新手任務",title:"第四幕｜開始你的第一場實驗",speaker:"阿貝多",text:n=> "「"+n+"，只要循序漸進就不難。我們先蒐集線索解開盒子，再根據研究數據調整三項參數。模型會預測品質，而不是預先寫好的固定答案。」",detail:()=> "① 點擊畫面中的星圖、藥瓶架、研究桌。\n② 根據手帳順序解開密碼盒並讀取資料。\n③ 在煉金台調整參數，按開始實驗看模型結果。\n④ 比較紀錄，確認最近一次實驗成果後提交騎士團。",row:3,col:2}
];
function pose(row,col){const el=$("entry-pet");el.style.setProperty("--frame-x",100*col/7+"%");el.style.setProperty("--frame-y",100*row/10+"%")}
function updateEntry(){
 $("entry").hidden=false;$("game-shell").hidden=true;
 $("login-card").hidden=false;$("story-card").hidden=true;
 $("player-name").value=playerName||readProfile();
 $("login-start").textContent=hasProgress()?"✦　登入 · 重看序章":"✦　登入 · 開始故事";
 $("login-resume").hidden=!hasProgress();
 $("login-error").textContent="";
 pose(0,0);
 window.scrollTo?.(0,0);
}
function acceptName(){
 const raw=$("player-name").value.trim();
 if(!raw){$("login-error").textContent="請先填寫一個助手名字。";$("player-name").focus();return false}
 playerName=Array.from(raw).slice(0,18).join("");saveProfile(playerName);$("login-error").textContent="";return true
}
function showStory(index){
 storyIndex=Math.max(0,Math.min(STORY.length-1,index));
 const a=STORY[storyIndex];$("login-card").hidden=true;$("story-card").hidden=false;
 $("story-count").textContent=String(storyIndex+1).padStart(2,"0")+" / "+String(STORY.length).padStart(2,"0");
 $("story-place").textContent=a.place;$("story-title").textContent=a.title;$("story-speaker").textContent=a.speaker;
 $("story-text").textContent=a.text(playerName);$("story-detail").textContent=a.detail(playerName);
 $("story-prev").textContent=storyIndex===0?"回登入":"← 上一步";
 $("story-next").textContent=storyIndex===STORY.length-1?"接受委託 · 進入實驗室 →":"繼續 →";
 $("story-skip").hidden=storyIndex===STORY.length-1;
 document.querySelectorAll("#story-progress i").forEach((el,i)=>el.classList.toggle("on",i<=storyIndex));
 pose(a.row,a.col);
}
function enterLab(){
 $("entry").hidden=true;$("game-shell").hidden=false;
 $("player-badge").textContent="助手："+playerName;
 window.scrollTo?.(0,0);
 animateAction("waving");
 if(state.ending)showEnding();else if(state.unlocked)showBench();else intro();
 render();showPrediction(state.records.at(-1));
}
$("login-form").onsubmit=e=>{e.preventDefault();if(acceptName())showStory(0)};
$("login-resume").onclick=()=>{if(acceptName())enterLab()};
$("story-next").onclick=()=>storyIndex===STORY.length-1?enterLab():showStory(storyIndex+1);
$("story-prev").onclick=()=>storyIndex===0?updateEntry():showStory(storyIndex-1);
$("story-skip").onclick=()=>showStory(STORY.length-1);
$("return-entry").onclick=()=>{if(!busy)updateEntry()};
function focusGuide(id){
 const el=$(id);if(!el)return;
 el.scrollIntoView({behavior:"smooth",block:"center"});el.focus?.({preventScroll:true});el.classList.add("story-focus");
 setTimeout(()=>el.classList.remove("story-focus"),2200);
}
function updateGuide(){
 let id="stars",title="",text="";
 if(state.ending){title="委託已完成";text="想看看其他結局？可以重新開始，或下載目前的實驗紀錄。";id="reset"}
 else if(!state.unlocked){
 const remain=["stars","shelf","notes"].filter(k=>!state.clues[k]);
 if(remain.length){id=remain[0];title="新手導航 · "+(4-remain.length)+" / 3 線索";text="點擊場景中發光標示的「"+CLUES[id].label+"」，觀察數量並記入手帳。"}
 else{id="box";title="新手導航 · 破解密碼盒";text="三個數字已找齊，依可莉便條的順序組成密碼，打開盒子。"}
 }else if(!state.analyzed&&!state.records.length){id="box";title="新手導航 · 研究數據";text="打開資料盒再次查看兩筆樣本，計算每個參數的平均值。"}
 else if(!state.records.length){id="temperature";title="新手導航 · 第一場實驗";text="依筆記調整溫度、元素力濃度和攪拌次數，再按「開始實驗」。"}
 else{id="submit";title="新手導航 · 比較實驗與提交";text="查看模型品質與三類機率；可繼續實驗，最後才提交最近一次結果。"}
 $("guide-title").textContent=title;$("guide-text").textContent=text;
 document.querySelectorAll(".hotspot").forEach(el=>el.classList.toggle("guide-target",el.id===id));
 $("guide-action").onclick=()=>focusGuide(id);
}
for(const id of ["stars","shelf","notes","box","talk"]){
 const el=$(id);el.addEventListener("click",()=>{if(window.innerWidth<851)$("interaction").scrollIntoView({behavior:"smooth",block:"start"})})
}
updateEntry();
updateGuide();
