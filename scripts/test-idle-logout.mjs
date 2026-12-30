import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const src=fs.existsSync(new URL('../src/utils/idleLogout.ts',import.meta.url))?'../src':'../src/reference';
const mod={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(new URL(src+'/utils/idleLogout.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:mod.exports,module:mod,Date,encodeURIComponent,atob});
const {createIdleLogout,IDLE_TIMEOUT_MS:T}=mod.exports;
assert.equal(T,24*60*60*1000);
class Target {
 listeners=new Map(); visibilityState='visible';
 addEventListener(name,cb){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name).add(cb)}
 removeEventListener(name,cb){this.listeners.get(name)?.delete(cb)}
 emit(name,props={}){for(const cb of [...(this.listeners.get(name)||[])])cb({type:name,isTrusted:true,...props})}
 count(){return [...this.listeners.values()].reduce((n,v)=>n+v.size,0)}
}
function makeJwt(expMs){
 const payload=Buffer.from(JSON.stringify({exp:Math.floor(expMs/1000)})).toString('base64url');
 return 'hdr.'+payload+'.sig';
}
function setup(shared=new Map(),project='test'){
 let time=100000000000,seq=0,out=0;const timers=new Map(); const win=new Target(),doc=new Target();
 const storage={getItem:k=>shared.get(k)??null,setItem:(k,v)=>shared.set(k,v),removeItem:k=>shared.delete(k)};
 win.setTimeout=(fn,delay)=>{const id=++seq;timers.set(id,{fn,due:time+delay});return id};win.clearTimeout=id=>timers.delete(id);
 const idle=createIdleLogout({project,onTimeout:()=>{out++},window:win,document:doc,storage,now:()=>time});
 function tick(delta,run=true){time+=delta;if(run){let count=0;for(;;){const t=[...timers].find(([,v])=>v.due<=time);if(!t)break;timers.delete(t[0]);t[1].fn();assert.ok(++count<30)}}}
 const login=(id=1,token='synthetic')=>{storage.setItem('token',token);storage.setItem('user',JSON.stringify({id}));idle.start(true)};
 return {idle,win,doc,storage,shared,login,tick,get out(){return out},get time(){return time},get timers(){return timers.size}};
}
let checks=0;function test(label,fn){fn();checks++;console.log('PASS',label)}
test('anonymous does not start',()=>{const f=setup();f.idle.start();f.tick(T);assert.equal(f.out,0);assert.equal(f.timers,0)});
test('exact 24 hour boundary without renewal',()=>{const f=setup();f.login();f.tick(T-1);assert.equal(f.out,0);f.tick(1);assert.equal(f.out,1);f.tick(T);assert.equal(f.out,1);assert.equal(f.doc.count(),0)});
test('follows JWT exp strictly',()=>{const f=setup();f.login(1,makeJwt(f.time+12*3600*1000));f.tick(12*3600*1000-1);assert.equal(f.out,0);f.tick(1);assert.equal(f.out,1)});
for(const name of ['pointerdown','pointermove','mousedown','mousemove','touchstart','touchmove','keydown','input','change','wheel'])test(name+' never extends fixed 24h deadline',()=>{const f=setup();f.login();f.tick(T-1);f.doc.emit(name);assert.equal(f.out,0);f.tick(1);assert.equal(f.out,1)});
test('focus/visibility do not reset clock',()=>{const f=setup();f.login();f.tick(T-1);f.win.emit('focus');f.doc.emit('visibilitychange');f.tick(1);assert.equal(f.out,1)});
test('expired page resumes from bfcache',()=>{const f=setup();f.login();f.tick(T+1,false);f.win.emit('pageshow');assert.equal(f.out,1)});
test('normal reinitialization is idempotent',()=>{const f=setup();f.login();const count=f.doc.count();f.tick(T-1);f.idle.start();assert.equal(f.doc.count(),count);assert.equal(f.timers,1);f.tick(1);assert.equal(f.out,1)});
test('reload preserves remaining deadline',()=>{const f=setup();f.login();f.tick(T-100);f.idle.stop();f.idle.start();f.tick(100);assert.equal(f.out,1)});
test('new login has fresh 24h window',()=>{const f=setup();f.login();f.tick(T-1);f.idle.start(true);f.tick(T-1);assert.equal(f.out,0);f.tick(1);assert.equal(f.out,1)});
test('manual logout cleanup preserves announcement preference',()=>{const f=setup();f.login();f.storage.setItem('announcement-snooze:v1:test:id%3A1','20000');f.idle.stop(true);f.tick(T);assert.equal(f.out,0);assert.equal(f.doc.count(),0);assert.equal(f.win.count(),0);assert.equal(f.storage.getItem('announcement-snooze:v1:test:id%3A1'),'20000')});
test('external logout cancels timer',()=>{const f=setup();f.login();f.storage.removeItem('token');f.win.emit('storage',{key:'token'});f.tick(T);assert.equal(f.out,0);assert.equal(f.timers,0)});
test('users isolated',()=>{const f=setup();f.login();f.tick(T-1);f.storage.setItem('user',JSON.stringify({id:2}));f.win.emit('storage',{key:'user'});f.tick(1);assert.equal(f.out,0);f.tick(T-1);assert.equal(f.out,1)});
test('future/malformed timestamp does not disable deadline',()=>{for(const value of ['broken','Infinity','1000000000000000','-1']){const f=setup();f.storage.setItem('token','synthetic');f.storage.setItem('user','{"id":1}');f.storage.setItem('user-session-deadline:v1:test:id%3A1',value);f.idle.start();f.tick(T);assert.equal(f.out,1)}});
test('write-denied storage retains in-memory deadline',()=>{const f=setup();f.storage.setItem('token','synthetic');f.storage.setItem('user','{"id":1}');f.storage.setItem=()=>{throw Error('denied')};f.idle.start();f.tick(T-1);assert.equal(f.out,0);f.tick(1);assert.equal(f.out,1)});
test('clock rollback has finite deadline',()=>{const f=setup();f.login();f.tick(-50000);f.win.emit('focus');f.tick(T);assert.equal(f.out,1)});
const entry=fs.readFileSync(new URL(src+'/main.ts',import.meta.url),'utf8');assert.ok(entry.includes('onTimeout: performLogout'));assert.ok(entry.includes('detail?.fresh === true'));
const login=fs.readFileSync(new URL(src+'/components/LoginForm.vue',import.meta.url),'utf8');assert.equal((login.match(/detail: { fresh: true }/g)||[]).length,1);assert.ok(!entry.includes('AUTO_LOGOUT_DURATION'));assert.ok(entry.includes("window.addEventListener('logout'"));
console.log(checks,'fixed-24h session checks and entry wiring passed');
