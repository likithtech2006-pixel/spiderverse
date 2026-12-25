import {controller} from './sim.js';
import {campaign,missionRun} from './missions.js';
import {input,audio} from './input.js';
import {GLTFLoader} from '../vendor/GLTFLoader.js';
import {sheet} from './menu.js';
import {world} from './scene.js';
const $=id=>document.getElementById(id);
const fly=false,title='Iron Spider',tint='#65fff7';
document.documentElement.style.setProperty('--tone',tint);
document.title=title+' · Sunset City';$('title').textContent=title;
const lite=new URLSearchParams(location.search).get('lite')==='1';
function progress(n){
 $('loadbar').value=100*n;
 $('loadtext').textContent='Building Sunset City · '+Math.round(100*n)+'%';
}
const [ctx,model,moves,impact,interceptor,strides,wings]=await Promise.all([lite?null:import('./sunset/city.js').then(o=>o.sunset($('view'),progress)),
 new GLTFLoader().loadAsync('./spider.glb'),
 fly?null:fetch('./moves.json').then(r=>r.json()),fly?null:new GLTFLoader().loadAsync('./impact.glb'),new GLTFLoader().loadAsync('./interceptor.glb'),fly?null:fetch('./stride.json').then(r=>r.json()),new GLTFLoader().loadAsync('./wings.glb')]);
if(!fly){
   for(const key of ['run','sprint','climb'])moves[key]={...moves.walk,duration:key==='climb'?.66:key==='run'?.54:.43};
 }
 Object.assign(model,{moves,impact,interceptor,strides,wings});
const sound=audio(),s=controller(fly,sound.effect,ctx),view=world(s,fly,tint,model);
const levels=campaign(fly,s.shapes,ctx);
let chapter=0,recent='';
let run=null,active=false,inspect=false,elapsed=0,acc=0,last=0,checkpoint=null;
let saved={};
try{
 const data=JSON.parse(localStorage.getItem('pvsl-story-v2'));
 if(data?.times&&Number.isInteger(data.chapter)&&levels[data.chapter]){
   saved=data.times;chapter=data.chapter;
 }
}catch{}
const mapping=[
 ['WASD','Move'],['Mouse','Look'],['Left / Right click','Attack / Aim'],
 ['Shift / E','Sprint on foot, swing in air / Cast web'],['Space','Jump, zip or climb in flight'],['F','Open or fold web wings · 8 seconds'],['Ctrl / Q','Descend / Dive'],['R','Double web burst'],['C + WASD','Walk'],['W into a wall','Climb, release to cling'],['Shift / Space on wall','Climb fast / Kick off'],['Wheel','Camera distance'],
 ['Double-tap WASD','Dodge'],['P','Track objective'],['T / V','Assist or synchronise / Close-up'],['N / Tab','Map / Best times'],['Arrows','Look'],['H','Hide or show HUD'],['Esc / Slash','Pause'],
 ['Gamepad','Sticks to move and look, A to jump, LT to accelerate, RT to fire, RB to track, Y for wings, X to assist']
];
for(const [key,action] of mapping){
 const b=document.createElement('b'),span=document.createElement('span');b.textContent=key;span.textContent=action;$('controls').append(b,span);
}
const controls=input(s,fly,()=>active,pause),{keys,press}=controls;
const menu=sheet({s,view,levels,saved,controls,begin,getRun:()=>run,level,hasCheckpoint:()=>!!checkpoint});
function fx(id,a,b){
 sound.effect(id);view.flash(id,a,b);
 if(menu.state.haptics&&['hit','incoming','gate'].includes(id))navigator.vibrate?.(18);
}
let previewAt=0;
if(!fly){
 $('reel').hidden=false;
 const names={walk:'Walk',run:'Run',sprint:'Sprint',climb:'Wall climb',cast:'Cast',swing:'Swing',zip:'Zip',burst:'Double web',webLift:'Web lift',dive:'Dive',somersault:'Flip',vault:'Vault',slam:'Slam',land:'Land'};
 for(const [key,name] of Object.entries(names)){
   $('studioPose').add(new Option(name,key));
   const b=document.createElement('button');b.textContent=name;
   b.onclick=()=>{
     s.preview=s.preview===key?null:key;previewAt=elapsed;
     for(const item of $('moves').children)item.setAttribute('aria-pressed',String(item===b&&!!s.preview));
   };
   $('moves').append(b);
 }
 $('reel').ontoggle=()=>{if(!$('reel').open&&!s.studio){s.preview=null;for(const b of $('moves').children)b.removeAttribute('aria-pressed')}};
}
function level(){return levels[chapter]}
function brief(){
 run=null;checkpoint=null;inspect=false;$('reel').open=false;s.reset(level().start);
 $('title').textContent=title;$('story').hidden=$('chapter').hidden=true;
 $('launch').textContent='Play';$('retry').hidden=$('checkpoint').hidden=true;
}
brief();
$('openStudio').hidden=false;
$('studioPose').hidden=fly;
const studio=$('studio'),spin=$('spin');
let previousX=0,auto=true;
function toggleStudio(show){
 s.studio=show;$('sheet').hidden=show;studio.hidden=!show;
 $('panel').classList.toggle('studio-open',show);
 $('studioPose').value=show?s.preview||'':'';
 s.studioAngle=0;s.studioZoom=0;$('zoom').value='0';
 if(!show){s.preview=null;for(const b of $('moves').children)b.removeAttribute('aria-pressed')}
 (show?$('backToMission'):$('openStudio')).focus();
}
$('openStudio').onclick=()=>toggleStudio(true);
$('backToMission').onclick=()=>toggleStudio(false);
$('studioPose').onchange=e=>{s.preview=e.target.value||null;previewAt=elapsed};
$('zoom').oninput=e=>s.studioZoom=Number(e.target.value);
spin.onclick=()=>{auto=!auto;spin.setAttribute('aria-pressed',String(auto))};
studio.onpointerdown=e=>{
 if(e.target!==studio)return;
 if(auto)spin.click();
 previousX=e.clientX;studio.setPointerCapture(e.pointerId);
};
studio.onpointermove=e=>{
 if(!studio.hasPointerCapture(e.pointerId))return;
 s.studioAngle+=(e.clientX-previousX)*.012;previousX=e.clientX;
};
addEventListener('keydown',e=>{
 if(!s.studio)return;
 if(e.code==='Escape'){e.preventDefault();toggleStudio(false)}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   if(e.target===$('zoom')||e.target===$('studioPose'))return;
   if(auto)spin.click();s.studioAngle+=e.code==='ArrowLeft'?-.15:.15;
 }
});
function begin(resume=false,fromCheck=false){
 sound.init();
 if(!resume){
   inspect=false;recent='';s.studio=false;view.reset();$('reel').open=false;
   const m=level();
   const cp=fromCheck&&checkpoint;
   s.reset(cp?cp.at:m.start);
   
   run=missionRun(s,m,fx,cp?cp.index:null);
   if(cp)s.focus(run.target);
   else checkpoint=null;
 }
 $('ink').hidden=false;active=true;acc=0;last=performance.now();
 $('panel').hidden=true;$('hud').hidden=false;$('alert').textContent='';
 window.focus();
 if(matchMedia('(pointer:fine)').matches)controls.lock();
}
function pause(panel=''){
 if(!active)return;
 active=false;document.exitPointerLock?.();controls.clear();
 $('hud').hidden=true;
 if(!run.result){menu.show(panel);return}
 $('ink').hidden=true;$('panel').hidden=false;$('panel').scrollTop=0;
 const win=run.result==='Mission complete';
 $('title').textContent=win?'Victory':'Try again';
 $('chapter').hidden=$('story').hidden=false;
 $('chapter').textContent=win?'Story complete':run.result;
 $('story').textContent=win?'All '+levels.length+' missions complete. Your times are saved on this device.':level().info;
 $('launch').textContent=win?'Play again':'Retry';
 $('retry').hidden=true;$('checkpoint').hidden=win||!checkpoint;
 if(!win)sound.effect('lose');
}
function complete(){
 const m=level();
 saved[m.name]=Math.min(saved[m.name]||Infinity,run.clock);
 const next=(chapter+1)%levels.length;
 try{localStorage.setItem('pvsl-story-v2',JSON.stringify({times:saved,chapter:next}))}catch{}
 sound.effect('win');
 if(!next){pause();return}
 recent=m.name+' completed · '+run.clock.toFixed(1)+' s';
 chapter=next;checkpoint=null;s.health=s.energy=100;
 run=missionRun(s,level(),fx);
}
$('launch').disabled=false;
$('launch').onclick=()=>{
 if(run?.result==='Mission complete'){chapter=0;brief()}
 begin();
};
$('pause').onclick=()=>pause();$('atlas').onclick=()=>pause('map');$('retry').onclick=()=>begin();$('checkpoint').onclick=()=>begin(false,true);
function tick(dt){
 controls.poll(dt);if(!active)return;
 if(press.has('KeyV'))inspect=!inspect;
 if(['KeyW','KeyA','KeyS','KeyD','Space','KeyF'].some(code=>keys.has(code)))inspect=false;
 if(run.step&&keys.has('KeyP'))s.focus(run.target);
 s.step(run.time,dt,keys,press);
 const index=run.index;
 run.update(dt,keys,press);press.clear();
 if(run.result==='Mission complete'){complete();return}
 if(run.result){pause();return}
 if(run.phase==='active'&&run.index!==index&&run.step)checkpoint={at:s.position.toArray(),index:run.index};
}
function hud(){
 const m=level(),secs=Math.floor(run.clock),a=run.step;
 const live=run.phase==='active';
 const clock=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
 $('mission').textContent=a?String(chapter+1).padStart(2,'0')+' / '+levels.length+'   ·   '+m.name:'Sunset City';
 $('objective').textContent=a?.text||'Free roam';
 $('timer').textContent=a?(live?clock+'  ·  '+(run.index+1)+'/'+m.steps.length+'  ·  ':'')+a.prompt+
   (run.hold?'  '+Math.round(run.hold*100)+'%':'')+(run.enemies.length?'  ·  '+run.enemies.length+' hostile':''):'F · Web wings     E · Swing';
 $('health').value=s.health;$('energy').value=s.energy;
 $('speed').textContent=Math.round(s.speed*3.6)+' km/h · '+(s.glide?'glide':s.mode);
 $('skill').textContent=s.glide?'Web wings · '+s.wingTime.toFixed(1)+' s':s.wingWait>0?'Wings ready in '+s.wingWait.toFixed(1)+' s':
   run.impact>0?'Web hit':run.cooldown>0?'Web burst · '+run.cooldown.toFixed(1)+' s':
   s.anchor?'Web tension · '+Math.round(s.motor.action.tension*100)+'%':run.enemies.length?'Heat · '+Math.round(run.heat)+'%':'';
 $('alert').textContent=run.warning||run.notice||(run.time<4?recent:'');
 $('aim').classList.toggle('hit',run.impact>0);
 $('aim').classList.toggle('targeted',!!run.enemies.length&&keys.has('aim'));
 $('hud').classList.toggle('damage',run.hurt>0);
 $('aim').hidden=inspect;$('distance').hidden=inspect||!a;
}
let count=0,at=0;
function frame(now){
 const dt=Math.max(0,Math.min((now-last)/1000,.12));last=now;elapsed+=dt;
 if(active){
   acc+=dt;
   while(acc>=1/60&&active){tick(1/60);acc-=1/60}
   if(active)hud();
 }
 if(s.studio&&auto)s.studioAngle+=dt*.53;
 if(s.preview){
   s.phase=((elapsed-previewAt)/Math.max(.9,moves[s.preview].duration*1.4))%1;
   s.stride=s.phase;
 }
 if(!$('pauseCard').open)view.draw(active?run.time:elapsed,dt,level(),run,keys,!active,inspect&&active);
 if(!$('loading').hidden){$('loading').hidden=true;$('brief').hidden=false}
 if(!at)at=now;
 if(++count>=75){$('fps').textContent=Math.round((count-1)*1000/(now-at))+' FPS';count=0;at=0}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
