// 真实 Vue/Antd + 本机浏览器，接口全部使用合成数据；不加载环境配置或访问业务服务。
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { parse, compileScript, compileTemplate, compileStyle } from '@vue/compiler-sfc'
import { readFile, writeFile, mkdtemp, realpath, rm, stat, mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
let styles = ''
const mock = `
const now=Date.now(), day=new Date(now+28800000).toISOString().slice(0,10);
const options=[{id:'card',type:'card',value:5},{id:'points',type:'points',value:7},{id:'time',type:'time',value:24}];
const rally={backgroundUrl:'/api/activity-backgrounds/'+'a'.repeat(64)+'.jpg',id:1,type:'guild_rally',title:'秋日公会集结',description:'合成测试活动',startAt:now-86400000,endAt:now+86400000,enabled:true,status:'active',quota:{days:7,points:5,maxPerRole:1},rewards:[{id:'g2',label:'集结二人礼',kind:'guild',threshold:2,options}],guilds:[{accountId:11,nickname:'山间听雨',unionId:'9',unionName:'青山妖盟',participants:1,allocationCount:0,canAllocate:true}],rewardStates:[],signIn:{signedToday:false,totalDays:0,canSignIn:false}};
const signin={backgroundUrl:'/api/activity-backgrounds/'+'a'.repeat(64)+'.jpg',id:2,type:'sign_in',title:'秋日签到',description:'每天来领取签到礼',startAt:now-86400000,endAt:now+86400000,enabled:true,status:'active',quota:null,rewards:[{id:'daily',label:'每日签到礼',kind:'daily',threshold:0,options},{id:'s1',label:'累计一天礼',kind:'cumulative',threshold:1,options}],guilds:[],rewardStates:[{rewardId:'daily',day,eligible:false,claimed:false},{rewardId:'s1',eligible:false,claimed:false}],signIn:{signedToday:false,totalDays:0,canSignIn:true}};
export const state=window.activityFixture={activities:[rally,signin],claims:[],calls:[],summary:true,summaryMode:'legacy',summaryError:0,listError:0,recharge:0,dailyEnabled:false,rechargeEnabled:true,failNext:false,accounts:[{id:11,nickname:'山间听雨',serverName:'测试服',expireTime:new Date(now+86400000).toISOString()}]};
const copy=v=>JSON.parse(JSON.stringify(v));const response=data=>({data:{success:true,data:copy(data)}});
export default {
 async get(url,opts){state.calls.push({method:'GET',url});
 if(url==='/api/activities'){if(state.listError)throw Object.assign(Error('合成列表失败'),{response:{status:state.listError}});const result=response({activities:state.activities,accounts:state.accounts,hasPending:state.summary});if(state.holdNextList){state.holdNextList=false;await new Promise(resolve=>state.releaseList=resolve);delete state.releaseList}return result}
 if(url==='/api/activities/summary'){if(state.summaryError)throw Object.assign(Error('合成摘要失败'),{response:{status:state.summaryError}});return response({hasPending:state.summary,...(state.summaryMode==='legacy'?{}:{activeTypes:state.summaryMode==='invalid'?null:state.activeTypesOverride??[...new Set(state.activities.filter(a=>a.enabled&&a.status==='active').map(a=>a.type))]}),...(state.summaryMode==='modern'?{visibleTypes:state.visibleTypesOverride??[...new Set(state.activities.filter(a=>(a.enabled&&a.status==='active')||((a.type==='guild_rally'||a.type==='sign_in')&&a.status==='ended')).map(a=>a.type))]}:{})})}
 if(url==='/api/activities/claims')return response({records:state.claims,total:state.claims.length});
 if(url.endsWith('/allocate/status')){if(state.holdSync){state.holdSync=false;await new Promise(resolve=>state.releaseSync=resolve);delete state.releaseSync}return response({completed:!!state.allocationCompleted,ready:!!state.guildReady,message:state.guildReady?'已读取公会：新同步妖盟':'等待角色上线并同步最新公会信息',guild:{unionId:'99',unionName:'新同步妖盟'}})}
 if(url.startsWith('/api/game-accounts/')&&url.endsWith('/player_record'))return {data:{success:true,data:{isOnline:!!state.roleOnline}}};
 if(url==='/api/activities/admin/list')return response(state.activities.map(a=>({...a,canDelete:a.endAt<=Date.now(),status:a.endAt<=Date.now()?'ended':a.status})));
 if(url==='/api/points/balance')return {data:{points:95}};
 if(url==='/api/lottery/info')return {data:{dailyEnabled:state.dailyEnabled,rechargeEnabled:state.rechargeEnabled,rechargeLotteryCount:state.recharge}};
 if(url==='/api/lottery/admin/prizes')return {data:{prizes:[]}};
 if(url==='/api/lottery/accounts')return {data:{accounts:[]}};
 if(url==='/api/lottery/records')return {data:{records:[],total:0}};
 throw Error('Unexpected GET '+url);
 },async post(url,body){state.calls.push({method:'POST',url,body:copy(body)});
 if(state.failNext){state.failNext=false;throw Error('合成网络超时')}
 if(url.startsWith('/api/game-accounts/')&&(url.endsWith('/start')||url.endsWith('/stop'))){if(url.endsWith('/start')&&state.startFailure)return {data:{success:false,message:'角色授权已过期，请先重新认证'}};state.roleOnline=url.endsWith('/start');return {data:{success:true}}}
 if(url==='/api/activities/admin/backgrounds'){state.uploaded=body.image;return response({url:'/api/activity-backgrounds/'+'a'.repeat(64)+'.jpg'})}
 if(url==='/api/activities/admin'){state.created=copy(body);return response({id:3})}
 const a=state.activities.find(a=>a.id===Number(url.split('/')[3]));
 if(url.endsWith('/allocate/prepare')){const g=a.guilds[0];g.preparation||={id:a.id*100,accountId:g.accountId,firstDays:1,paidPoints:g.firstPoints,remainingDays:a.quota.days-1,remainingPoints:a.quota.points-g.firstPoints,createdAt:Date.now(),completed:false};g.canAllocate=false;g.requiresGuildSync=true;return response({preparation:g.preparation})}
 if(url.endsWith('/allocate/complete')){if(state.completeFailure)throw Error('点数不足，首日进度保留');state.allocationCompleted=true;const g=a.guilds[0];delete g.preparation;Object.assign(g,{canAllocate:false,canPrepare:false,requiresGuildSync:false,allocationCount:1,participants:1,unionName:'新同步妖盟',reason:'本期分配次数已用完'});return response({participationId:99,allocationCount:1})}
 if(url.endsWith('/allocate')){Object.assign(a.guilds[0],{participationId:21,participants:2,allocationCount:1,canAllocate:false,reason:'本期分配次数已用完'});a.rewardStates=[{rewardId:'g2',participationId:21,accountId:11,eligible:true,claimed:false}];return response({newBalance:95})}
 if(url.endsWith('/sign-in')){Object.assign(a.signIn,{signedToday:true,totalDays:1,canSignIn:false});a.rewardStates.forEach(r=>r.eligible=true);return response({signedToday:true,totalDays:1})}
 if(url.endsWith('/claim')){const reward=a.rewards.find(r=>r.id===body.rewardId), option=reward.options.find(o=>o.id===body.optionId);a.rewardStates.filter(r=>r.rewardId===reward.id&&(!body.day||r.day===body.day)&&(!body.participationId||r.participationId===body.participationId)).forEach(r=>r.claimed=true);const record={id:state.claims.length+1,activityId:a.id,title:a.title,rewardLabel:reward.label,type:option.type,value:option.value,createdAt:Date.now(),...(option.type==='card'?{cardCode:'FLKTESTTEST12345'}:{}),...(option.type==='time'?{targetNickname:'山间听雨'}:{})};state.claims.unshift(record);return response(record)}
 throw Error('Unexpected POST '+url);
 },async put(url,body){state.calls.push({method:'PUT',url,body:copy(body)});return response({id:Number(url.split('/').pop())})},
 async delete(url){state.calls.push({method:'DELETE',url});const id=Number(url.split('/').pop()),a=state.activities.find(a=>a.id===id);if(a.endAt>Date.now())throw Error('活动尚未到期');state.activities=state.activities.filter(a=>a.id!==id);return response({id,deleted:true})}
};`
const bundle = await build({absWorkingDir:root,bundle:true,write:false,outfile:'activities.js',format:'iife',platform:'browser',alias:{'@':path.join(root,'src')},
 define:{'process.env.NODE_ENV':'"development"',__VUE_OPTIONS_API__:'true',__VUE_PROD_DEVTOOLS__:'false',__VUE_PROD_HYDRATION_MISMATCH_DETAILS__:'false'},
 stdin:{resolveDir:root,loader:'ts',contents:`
 import {createApp,h,ref,nextTick} from 'vue';import Antd,{message} from 'ant-design-vue';import 'ant-design-vue/dist/reset.css';
 import Welfare from './src/features/activities/ActivityWelfare.vue';import Admin from './src/features/activities/ActivityAdmin.vue';
 import WelfarePage from './src/pages/WelfarePage.vue';
 import WelfareNavLabel from './src/features/activities/WelfareNavLabel.vue';
 import {activitiesApi} from './src/features/activities/api';
 import {useWelfareNotifications,refreshWelfareNotifications} from './src/features/activities/useWelfareNotifications';
 const user={id:1,role:'admin',points:100,permissions:{welfare_panel:true}};
 localStorage.setItem('user',JSON.stringify(user));localStorage.setItem('token','synthetic-preview');
 const mode=ref('guild_rally'), controller=ref();
 const app=createApp({setup(){const n=useWelfareNotifications();return()=>h('main',{class:mode.value==='page'?'full-page':''},[h('span',{id:'notification',style:'position:absolute;left:-10000px'},n.hasPending.value?'有待办':'无待办'),h('div',{id:'welfare-nav-preview',style:'height:36px;padding:4px 16px'},h(WelfareNavLabel,{active:n.hasActiveActivities.value})),h(mode.value==='admin'?Admin:mode.value==='page'?WelfarePage:Welfare,{key:mode.value,ref:controller,...(mode.value==='admin'?{token:'synthetic-admin'}:mode.value==='page'?{}:{type:mode.value})})])}});
 app.use(Antd).mount('#app');window.activityTest={async mode(value){mode.value=value;await nextTick()},get vm(){return controller.value?.$?.setupState},refresh:refreshWelfareNotifications,summary:()=>activitiesApi.summary(),clearMessages:()=>message.destroy()};
 `},plugins:[{name:'activity-fixture',setup(builder){
 builder.onResolve({filter:/(utils\/axios|\.\/axios)$/},()=>({path:'axios',namespace:'fixture'}));
 builder.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:mock,loader:'js'}));
 builder.onLoad({filter:/\.vue$/},async args=>{
 const {descriptor,errors}=parse(await readFile(args.path,'utf8'),{filename:args.path});assert.deepEqual(errors,[]);
 const id='data-v-'+path.basename(args.path).replace(/\W/g,'').toLowerCase();const script=compileScript(descriptor,{id,genDefaultAs:'__sfc__'});
 const template=compileTemplate({id,filename:args.path,source:descriptor.template.content,compilerOptions:{bindingMetadata:script.bindings}});assert.deepEqual(template.errors,[]);
 for(const style of descriptor.styles){const source=style.src?await readFile(path.resolve(path.dirname(args.path),style.src),'utf8'):style.content;const result=compileStyle({source,id,scoped:style.scoped});assert.deepEqual(result.errors,[]);styles+=result.code}
 return {contents:script.content+'\n'+template.code.replace('export function render','function render')+'\n__sfc__.render=render;__sfc__.__scopeId='+JSON.stringify(id)+';export default __sfc__',loader:'ts',resolveDir:path.dirname(args.path)};
 });}}]});
const js=bundle.outputFiles.find(f=>f.path.endsWith('.js')).text;
const css=(bundle.outputFiles.find(f=>f.path.endsWith('.css'))?.text||'')+styles;
const server=createServer(async(req,res)=>{if(/^\/images\/activities\/[a-z-]+\.png$/.test(req.url)){res.setHeader('Content-Type','image/png');res.end(await readFile(path.join(root,'public',req.url)));return}if(req.url.startsWith('/api/activity-backgrounds/')){res.setHeader('Content-Type','image/png');res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2kAAAAASUVORK5CYII=','base64'));return}if(req.url==='/app.js'){res.setHeader('Content-Type','text/javascript');res.end(js)}else if(req.url==='/style.css'){res.setHeader('Content-Type','text/css');res.end(css)}else if(req.url==='/'){res.setHeader('Content-Type','text/html;charset=utf-8');res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><style>body{margin:0;background:#f7f9fc}main{max-width:1100px;margin:auto;padding:16px}main.full-page{max-width:none;padding:0}</style></head><body><div id="app"></div><script src="/app.js"></script></body></html>')}else{res.statusCode=404;res.end()}});
let executable;for(const candidate of [process.env.ACTIVITIES_TEST_BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean)){try{if((await stat(candidate)).isFile()){executable=candidate;break}}catch{}}
assert.ok(executable,'需安装 Edge/Chrome 或设置 ACTIVITIES_TEST_BROWSER');
const tempRoot=await realpath(tmpdir()),profile=await mkdtemp(path.join(tempRoot,'activities-browser-'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
let child,socket,nextId=0;const pending=new Map(),exceptions=[];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const command=(method,params={})=>new Promise((resolve,reject)=>{const id=++nextId,timeout=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method))},15000);pending.set(id,{resolve,reject,timeout});socket.send(JSON.stringify({id,method,params}))});
async function evaluate(expression){const r=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
async function waitFor(expression){for(let i=0;i<160;i++){if(await evaluate(expression))return;await sleep(50)}throw Error('未满足浏览器断言: '+expression)}
async function click(text){await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.replace(/\\s/g,'')===${JSON.stringify(text)}&&!b.disabled);if(!b)throw Error('未找到按钮: '+${JSON.stringify(text)});b.click()})()`);await sleep(150)}
async function capture(name){const i=process.argv.indexOf('--screenshots');if(i<0)return;await evaluate('activityTest.clearMessages()');await sleep(350);await mkdir(process.argv[i+1],{recursive:true});const metrics=await command('Page.getLayoutMetrics');const result=await command('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width:metrics.cssContentSize.width,height:metrics.cssContentSize.height,scale:1}});await writeFile(path.join(process.argv[i+1],name+'.png'),Buffer.from(result.data,'base64'))}
async function layout(width,name){await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await sleep(150);assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'页面不能横向溢出 '+width);await capture(name+'-'+width)}
try{
 let stderr='';child=spawn(executable,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--window-size=1280,900','about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});child.stderr.on('data',c=>stderr=(stderr+c.toString()).slice(-20000));
 let port;for(let i=0;i<100;i++){port=stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//)?.[1];if(port)break;if(child.exitCode!==null)throw Error(stderr);await sleep(100)}assert.ok(port);
 const targets=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{socket.addEventListener('open',r,{once:true});socket.addEventListener('error',j,{once:true})});
 socket.addEventListener('message',({data})=>{const r=JSON.parse(data);if(r.method==='Runtime.exceptionThrown')exceptions.push(r.params.exceptionDetails);const p=pending.get(r.id);if(!p)return;clearTimeout(p.timeout);pending.delete(r.id);r.error?p.reject(Error(JSON.stringify(r.error))):p.resolve(r.result)});
 await command('Runtime.enable');await command('Page.navigate',{url:base});await waitFor("!!window.activityTest?.vm && document.body.innerText.includes('青山妖盟')");
 await evaluate(`window.historySign={...structuredClone(activityFixture.activities.find(a=>a.type==='sign_in')),id:801,title:'十一月签到 · 历史奖励',startAt:Date.parse('2026-11-01T00:00:00+08:00'),endAt:Date.parse('2026-12-01T00:00:00+08:00'),status:'ended',enabled:true,rewards:[{id:'daily',label:'每日签到礼',kind:'daily',threshold:0,options:[{id:'points',type:'points',value:7},{id:'card',type:'card',value:5}]},{id:'s2',label:'累计两天礼',kind:'cumulative',threshold:2,options:[{id:'time',type:'time',value:24}]}],signIn:{today:'2026-12-01',days:['2026-11-29','2026-11-30'],totalDays:2,signedToday:false,canSignIn:false},rewardStates:[{rewardId:'daily',day:'2026-11-29',achieved:true,eligible:true,claimed:false},{rewardId:'daily',day:'2026-11-30',achieved:true,eligible:true,claimed:false},{rewardId:'s2',achieved:true,eligible:true,claimed:false}]};activityFixture.activities=[structuredClone(historySign)];activityFixture.summaryMode='modern';activityFixture.summary=true;activityFixture.dailyEnabled=false;activityFixture.rechargeEnabled=false;activityTest.mode('page');activityTest.refresh()`);
 await waitFor("document.querySelectorAll('.signin-history-toggle').length===1");
 assert.deepEqual(await evaluate("[...document.querySelectorAll('.welfare-tabs [role=tab]')].map(t=>t.textContent)"),['签到活动']);
 assert.equal(await evaluate("!!document.querySelector('.welfare-new')"),false);
 assert.equal(await evaluate("document.querySelectorAll('.signin-calendar').length"),0,'历史默认折叠');
 assert.match(await evaluate("document.querySelector('.signin-history-toggle').textContent"),/还有 3 份签到奖励未领取/);
 for(const width of [1280,390,320])await layout(width,'signin-history-collapsed');
 await evaluate("document.querySelector('.signin-history-toggle').click()");
 await waitFor("!!document.querySelector('.signin-calendar')");
 assert.equal(await evaluate("document.querySelector('.signin-cta').disabled"),true);
 assert.match(await evaluate("document.querySelector('.calendar-footer').textContent"),/本期签到已结束/);
 assert.equal(await evaluate("document.querySelector('[data-date=\"2026-11-28\"]').disabled"),true);
 for(const width of [1280,390,320])await layout(width,'signin-history-expanded');
 await evaluate("document.querySelector('[data-date=\"2026-11-29\"]').click()");
 await waitFor("!!document.querySelector('.ant-modal-content')");
 await click('确认领取');
 await waitFor("document.querySelector('.signin-history-toggle').textContent.includes('还有 2 份')");
 assert.equal(await evaluate("document.querySelector('[data-date=\"2026-11-29\"]').disabled"),true);
 assert.equal(await evaluate("activityFixture.calls.filter(c=>c.method==='POST'&&c.url.endsWith('/claim')).at(-1).body.day"),'2026-11-29');
 // 历史累计奖励实际打开原领奖弹窗；无有效角色时不能确认时长。
 await evaluate("activityFixture.accounts=[];window.dispatchEvent(new Event('activitiesChanged'))");
 await waitFor("!!document.querySelector('.calendar-milestones button:not(:disabled)')");
 await evaluate("document.querySelector('.calendar-milestones button:not(:disabled)').click()");
 await waitFor("!!document.querySelector('.ant-modal-content')");
 assert.match(await evaluate("document.querySelector('.ant-modal-content').textContent"),/暂无可领取角色/);
 assert.equal(await evaluate("[...document.querySelectorAll('.ant-modal-footer button')].find(b=>b.textContent.includes('确认领取')).disabled"),true);
 await click('取消');
 await evaluate("activityFixture.activities[0].enabled=false;activityFixture.activities[0].rewardStates.forEach(s=>s.eligible=false);activityTest.refresh();window.dispatchEvent(new Event('activitiesChanged'))");
 await waitFor("document.querySelector('.signin-history-toggle').textContent.includes('已暂停领奖')");
 assert.equal(await evaluate("document.querySelector('[data-date=\"2026-11-30\"]').disabled"),true);
 assert.equal(await evaluate("document.querySelector('.calendar-milestones button').disabled"),true);
 // 恢复、领完和旧摘要兼容；历史不冒充当期活动。
 await evaluate("activityFixture.activities[0].enabled=true;activityFixture.activities[0].rewardStates.forEach(s=>{s.eligible=true;s.claimed=true});activityFixture.summary=false;activityTest.refresh();window.dispatchEvent(new Event('activitiesChanged'))");
 await waitFor("document.querySelector('.signin-history-toggle').textContent.includes('签到奖励已全部领取')");
 assert.equal(await evaluate("document.querySelector('.signin-history-toggle').getAttribute('aria-expanded')"),'true','刷新保持展开');
 for(const summaryMode of ['legacy','active-only','invalid']) {
  await evaluate(`activityFixture.summaryMode=${JSON.stringify(summaryMode)}`);
  assert.deepEqual(await evaluate('activityTest.summary()'),{hasPending:false,activeTypes:[],visibleTypes:['sign_in']});
 }
 await evaluate("activityFixture.summaryMode='modern';activityFixture.visibleTypesOverride=[];activityFixture.activeTypesOverride=[]");
 assert.deepEqual(await evaluate('activityTest.summary()'),{hasPending:false,activeTypes:[],visibleTypes:[]});
 await evaluate("delete activityFixture.visibleTypesOverride;delete activityFixture.activeTypesOverride;activityFixture.summaryError=403");
 const denied=await evaluate("(async()=>{const before=activityFixture.calls.filter(c=>c.url==='/api/activities').length;try{await activityTest.summary()}catch(e){return {status:e.response.status,extra:activityFixture.calls.filter(c=>c.url==='/api/activities').length-before}}})()");
 assert.deepEqual(denied,{status:403,extra:0});
 await evaluate("activityFixture.summaryError=0;activityFixture.activities=[];activityTest.refresh();window.dispatchEvent(new Event('activitiesChanged'))");
 await waitFor("document.querySelectorAll('.welfare-tabs [role=tab]').length===0");
 assert.equal(await evaluate("activityFixture.calls.filter(c=>c.method==='POST'&&c.url.endsWith('/sign-in')).length"),0);
 assert.equal(await evaluate("activityFixture.calls.filter(c=>c.method==='POST'&&c.url.endsWith('/claim')).length"),1);
 assert.deepEqual(exceptions,[]);
 console.log('PASS 历史签到真实页面：页签/new隔离、默认折叠/展开、每日补领、累计时长资格、暂停/领完/删除、旧摘要/鉴权兼容、1280/390/320布局');
}finally{
 if(socket?.readyState===WebSocket.OPEN){try{await command('Browser.close')}catch{}socket.close()}
 if(child&&child.exitCode===null){await Promise.race([new Promise(r=>child.once('exit',r)),sleep(3000)]);if(child.exitCode===null)child.kill()}
 for(const p of pending.values())clearTimeout(p.timeout);server.closeAllConnections();await new Promise(r=>server.close(r));
 const resolved=await realpath(profile);assert.equal(path.dirname(resolved).toLowerCase(),tempRoot.toLowerCase());assert.ok(path.basename(resolved).startsWith('activities-browser-'));await rm(resolved,{recursive:true,force:true,maxRetries:6,retryDelay:300});
}
