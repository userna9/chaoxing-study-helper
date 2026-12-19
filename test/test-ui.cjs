const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const source=fs.readFileSync('dist/chaoxing-study-helper.user.js','utf8');
function fixture({store=new Map(),session=new Map(),auto=true}={}){
 const {document,window}=parseHTML('<html><head></head><body><li id="dct1" cardid="101" class="active">视频</li><iframe id="iframe"></iframe></body></html>');
 Object.defineProperty(document,'scripts',{get:()=>document.querySelectorAll('script')});
 Object.assign(window,{frames:[],location:{href:'https://mooc1.chaoxing.com/mycourse/studentstudy?courseId=fixture-course&clazzid=fixture-class',pathname:'/mycourse/studentstudy'},getComputedStyle:()=>({visibility:'visible'})});window.top=window;
 const jobs=new Map(),intervals=new Map();let sequence=0;
 const context={window,unsafeWindow:window,document,location:window.location,URL,Map,Set,WeakMap,Date,TextEncoder,Uint8Array,DataView,console,navigator:{onLine:true},
  sessionStorage:{getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},
  localStorage:{getItem:()=>null,setItem(){},removeItem(){}},
  GM_getValue:(k,f)=>store.has(k)?store.get(k):k.startsWith('cx-flow-auto:')?auto:f,GM_setValue:(k,v)=>store.set(k,v),GM_xmlhttpRequest:()=>{throw Error('Unexpected network request')},
  setTimeout:(fn,ms=0)=>{const id=++sequence;jobs.set(id,{fn,ms});return id},clearTimeout:id=>jobs.delete(id),setInterval:(fn,ms)=>{const id=++sequence;intervals.set(id,{fn,ms});return id},clearInterval:id=>intervals.delete(id)
 };
 vm.createContext(context);vm.runInContext(source,context);
 const host=document.getElementById('cx-progress-experiment'),root=host.shadowRoot,bridge=host.__cxRuntime;
 return {document,window,root,bridge,store,session,jobs,intervals,el:id=>root.getElementById(id),async flushShort(){for(let round=0;round<5;round++){const current=[...jobs].filter(([,j])=>j.ms<=2000);for(const [id,job]of current){jobs.delete(id);job.fn();}await new Promise(r=>setImmediate(r));}}};
}
(async()=>{
 const h=fixture();
 assert(h.el('cx-ui-header'));assert.equal(h.el('cx-ui-settings-area').hidden,true);assert.equal(h.el('cx-ui-legacy').hidden,true);
 for(const id of ['flow-auto','flow-background','quiz-auto-enabled','quiz-remote','flow-start','flow-stop','flow-media-mode','jobs','rate','scan','probe','start','stop','diagnose','quiz-scan','quiz-search','quiz-font','quiz-open','quiz-fill','quiz-save','quiz-finish','quiz-submit','quiz-stop','quiz-reset-submit','quiz-bank','quiz-import'])assert.equal(h.root.querySelectorAll('#'+id).length,1,id+' retained once');
 console.log('PASS real assembled panel keeps every original control and handler in one instance while settings are hidden initially');
 h.bridge.media.progress=()=>({title:'A real task title',type:'video',time:125,duration:300,paused:false});h.bridge.ui.refresh();
 assert.equal(h.el('cx-ui-time').textContent,'02:05 / 05:00');assert.equal(h.el('cx-ui-progress').getAttribute('aria-valuenow'),'125');assert.equal(h.el('cx-ui-title').textContent,'A real task title');
 h.bridge.media.progress=()=>null;h.bridge.ui.refresh();assert.equal(h.el('cx-ui-time').textContent,'等待加载');assert.equal(h.el('cx-ui-fill').style.width,'0%');
 console.log('PASS live media progress reaches visible and accessible values and resets when a previous task disappears');
 h.el('cx-ui-run').click();assert.equal(h.bridge.flow.state().userPaused,true);assert.equal(h.bridge.flow.state().enabled,false);assert.equal(h.el('flow-auto').checked,true);
 assert.equal(JSON.parse(h.session.get('cx-flow-v1:fixture-course:fixture-class')).userPaused,true);
 await h.flushShort();assert.equal(h.bridge.flow.state().enabled,false);assert.equal(h.bridge.quiz.auto.state().enabled,true);
 console.log('PASS pause retains auto-run and quiz preferences, cancels work, and is not undone by scheduled detectors');
 const reloaded=fixture({store:h.store,session:h.session});assert.equal(reloaded.bridge.flow.state().enabled,false);assert.equal(reloaded.bridge.flow.state().userPaused,true);assert.match(reloaded.el('cx-ui-run').textContent,/继续学习/);
 reloaded.el('cx-ui-run').click();assert.equal(reloaded.bridge.flow.state().enabled,true);assert.equal(reloaded.bridge.flow.state().userPaused,false);reloaded.bridge.flow.pause();
 console.log('PASS a manually paused course stays paused across a fresh script instance and resumes only on an explicit start');
 h.el('cx-ui-settings').click();assert.equal(h.el('cx-ui-settings-area').hidden,false);h.el('cx-ui-tab-ai').click();assert.equal(h.bridge.ui.state().tab,'ai');assert.equal(h.el('cx-ui-pane-ai').hidden,false);assert(h.el('cx-ui-pane-ai').contains(h.el('cx-ai')));
 const key=new h.window.Event('keydown',{bubbles:true});key.key='ArrowRight';h.el('cx-ui-tab-ai').dispatchEvent(key);assert.equal(h.bridge.ui.state().tab,'records');assert.equal(h.el('cx-ui-tab-records').getAttribute('aria-selected'),'true');
 const escape=new h.window.Event('keydown',{bubbles:true});escape.key='Escape';h.root.dispatchEvent(escape);assert.equal(h.el('cx-ui-settings-area').hidden,true);
 console.log('PASS real settings reparent the private AI component safely, support arrow-key tabs and close on Escape');
 h.el('cx-ui-collapse').click();assert.equal(h.bridge.ui.state().minimized,true);assert.equal(h.store.get('cx-ui-layout-v1').minimized,true);const miniReload=fixture({store:h.store});assert.equal(miniReload.bridge.ui.state().minimized,true);
 miniReload.el('cx-ui-settings').click();assert.equal(miniReload.bridge.ui.state().minimized,false);assert.equal(miniReload.bridge.ui.state().settingsOpen,true);
 console.log('PASS mini mode survives refresh and opening settings restores the full panel');
 h.el('quiz-remote').checked=true;h.el('quiz-remote').dispatchEvent(new h.window.Event('change'));assert.equal(h.store.get('cx-quiz-remote-enabled'),true);
 h.el('flow-background').checked=false;h.el('flow-background').dispatchEvent(new h.window.Event('change'));assert.equal(h.store.get('cx-media-background-v1'),false);
 console.log('PASS moved switches still invoke the original persistent configuration handlers');
 h.el('flow-stop').click();assert.equal(h.bridge.flow.state().enabled,false);assert.equal(h.store.get('cx-flow-auto:fixture-course:fixture-class'),false);assert.equal(h.bridge.quiz.auto.state().enabled,false);
 console.log('PASS full stop retains its original semantics of disabling course auto-run and automatic quizzes');
 assert.equal(h.root.getElementById('ai-settings'),null);assert.equal(h.root.querySelector('input[type="password"]'),null);assert.equal(Object.hasOwn(h.bridge.quiz.connection(),'secret'),false);
 const before=h.intervals.size;assert(before>0);h.window.dispatchEvent(new h.window.Event('pagehide'));assert.equal(h.intervals.size,0);
 console.log('PASS public presentation exposes no API key or private input and disposes periodic work on page exit');
 const connection={schema:2,config:{enabled:true,endpoint:'https://custom.example/api/v1/chat/completions',model:'existing-user-model',jsonMode:true,vision:true,minConfidence:.9,timeout:120},secret:'existing-user-fixture-key',keyOrigin:'https://custom.example',savedAt:12345};
 const original=JSON.stringify(connection),existingStore=new Map([['cx-ai-connection-v2',connection]]),upgrade=fixture({store:existingStore,auto:false});
 assert.equal(JSON.stringify(existingStore.get('cx-ai-connection-v2')),original);
 upgrade.el('cx-ui-settings').click();upgrade.el('cx-ui-tab-ai').click();upgrade.el('cx-ui-tab-records').click();upgrade.el('cx-ui-tab-general').click();upgrade.el('cx-ui-settings').click();
 assert.equal(JSON.stringify(existingStore.get('cx-ai-connection-v2')),original);
 fixture({store:existingStore,auto:false});assert.equal(JSON.stringify(existingStore.get('cx-ai-connection-v2')),original);
 console.log('PASS upgrade, settings navigation and another fresh instance leave every existing endpoint, model, key and advanced AI setting byte-for-byte unchanged');
})();
