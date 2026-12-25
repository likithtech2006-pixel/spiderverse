import {icon,ring} from './game/input/ink.js';
const $=id=>document.getElementById(id);
export function input(s,fly,isRunning,pause){
 const keys=new Set(),press=new Set(),taps=new Map(),held=new Set();
 const view=$('view');
 let touch=null,gamepad=new Set();
 function down(code){
   if(!isRunning()||keys.has(code))return;
   if(['Escape','Slash','Tab','KeyN'].includes(code)){pause(code==='Tab'?'board':code==='KeyN'?'map':'');return}
   if(code==='KeyH'){$('hud').hidden=!$('hud').hidden;$('ink').hidden=$('hud').hidden;return}
   if(/^Key[WASD]$/.test(code)){
     const now=performance.now();
     if(now-taps.get(code)<270)press.add('dodge');
     taps.set(code,now);
   }
   keys.add(code);press.add(code);
 }
 const up=code=>keys.delete(code);
 const normal=c=>c==='ShiftRight'?'ShiftLeft':c==='ControlRight'?'ControlLeft':c;
 addEventListener('keydown',e=>{
   if(!isRunning()||e.metaKey||e.altKey)return;
   if(['KeyN','Tab','Space','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
   if(!e.repeat)down(normal(e.code));
 });
 addEventListener('keyup',e=>up(normal(e.code)));
 addEventListener('blur',()=>{if(isRunning())pause()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&isRunning())pause()});
 view.oncontextmenu=e=>e.preventDefault();
 function lock(){
   try{view.requestPointerLock?.()?.catch(()=>{})}catch{}
 }
 view.onpointerdown=e=>{
   if(!isRunning())return;
   if(e.pointerType==='touch'){touch=e.pointerId;view.setPointerCapture(touch);return}
   if(!document.pointerLockElement)lock();
   down(e.button===2?'aim':'fire');
 };
 addEventListener('mouseup',e=>up(e.button===2?'aim':'fire'));
 view.onpointerup=view.onpointercancel=e=>{if(touch===e.pointerId)touch=null};
 view.onpointermove=e=>{
   if(isRunning()&&(e.pointerType!=='touch'||touch===e.pointerId)){
     const speed=keys.has('aim')?.0014:.003;
     s.look(Math.max(-110,Math.min(110,e.movementX))*speed,Math.max(-110,Math.min(110,e.movementY))*speed);
   }
 };
 view.onwheel=e=>{if(!fly&&isRunning()){s.zoom+=Math.sign(e.deltaY)*.48;e.preventDefault()}};
 const stick=$('joystick'),moves=['KeyA','KeyD','KeyW','KeyS'];
 function steer(e){
   const rect=stick.getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
   const length=Math.max(1,Math.hypot(x,y)/43);
   stick.querySelector('i').style.transform='translate('+x/length+'px,'+y/length+'px)';
   [-x,x,-y,y].forEach((v,i)=>v>13?down(moves[i]):up(moves[i]));
 }
 stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)};
 stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))steer(e)};
 stick.onlostpointercapture=()=>{moves.forEach(up);stick.querySelector('i').style.transform=''};
 const mode=matchMedia('(pointer:coarse)').matches?'touch':'keys';
 $('ink').classList.add(mode);
 stick.insertAdjacentHTML('afterbegin',ring);
 $('pause').innerHTML=ring+icon('pause');$('atlas').innerHTML=ring+icon('map');
 const binds=[['KeyP','Track'],['fire','Fire'],['aim','Aim'],
  ...(fly?[['KeyF','Flight'],['KeyQ','Shield'],['KeyB','Beam'],['KeyX','Seek']]:[['KeyF','Wings'],['KeyT','Assist'],['KeyR','Burst']]),
  ['ShiftLeft',fly?'Boost':'Swing','grip'],['Space',fly?'Climb':'Jump or zip','jump'],
  [fly?'ControlLeft':'KeyQ',fly?'Descend':'Dive','dive']];
 const more=document.createElement('div');more.className='tools';$('holds').append(more);
 for(const [code,name,glyph] of binds){
   const b=document.createElement('button');
   b.setAttribute('aria-label',name);
   if(glyph){b.dataset.hold=glyph;b.innerHTML=ring+icon(glyph)}
   else b.textContent=name;
   b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);b.classList.add('down');down(code)};
   b.onpointermove=e=>{if(b.hasPointerCapture(e.pointerId)&&['ShiftLeft','aim','fire'].includes(code))s.look(e.movementX*.005,e.movementY*.005)};
   b.onlostpointercapture=()=>{b.classList.remove('down');up(code)};
   (glyph?$('holds'):more).append(b);
 }
 function poll(dt){
   const dx=+keys.has('ArrowRight')-+keys.has('ArrowLeft'),dy=+keys.has('ArrowDown')-+keys.has('ArrowUp');
   if(dx||dy)s.look(dx*dt*2.3,dy*dt*1.7);
   const pad=navigator.getGamepads?.()?.[0];if(!pad&&!gamepad.size)return;
   held.clear();
   if(pad){
     const [x,y,u,v]=pad.axes;
     [-x,x,-y,y].forEach((n,i)=>{if(n>.28)held.add(moves[i])});
     s.look(Math.abs(u)>.13?u*dt*2.7:0,Math.abs(v)>.13?v*dt*2.1:0);
     ['Space',fly?'ControlLeft':'KeyQ','KeyT','KeyF','dodge','KeyP','ShiftLeft','fire','KeyN','Escape','KeyR','aim'].forEach((c,i)=>{if(pad.buttons[i]?.pressed)held.add(c)});
   }
   for(const c of gamepad)if(!held.has(c))up(c);
   for(const c of held)if(!gamepad.has(c))down(c);
   gamepad=new Set(held);
 }
 return {keys,press,mode,poll,lock,clear(){press.clear();keys.clear();taps.clear();gamepad.clear();touch=null}};
}

import {decode} from './foley-bank.js';
export function audio(){
 let ctx,master,enabled=true,variant=0;
 const clips=new Map();
 function init(){
   if(!window.AudioContext||!enabled)return;
   if(!ctx){
     ctx=new AudioContext();master=ctx.createGain();master.gain.value=.72;
     master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
   }
   ctx.resume().catch(()=>{});
 }
 function play(name,vol=1,rate=1,delay=0,duration=2){
   const src=ctx.createBufferSource(),level=ctx.createGain();
   if(!clips.has(name))clips.set(name,decode(ctx,name));
   src.buffer=clips.get(name);src.playbackRate.value=rate;
   const t=ctx.currentTime+delay,end=t+Math.min(duration,src.buffer.duration/rate);
   level.gain.setValueAtTime(vol,t);
   level.gain.setValueAtTime(vol,Math.max(t,end-.045));
   level.gain.linearRampToValueAtTime(0,end);
   src.connect(level).connect(master);src.start(t);src.stop(end);
 }
 function effect(id){
   if(!ctx||!enabled)return;
   const r=.94+Math.random()*.12;
   switch(id){
     case 'shot':case 'catch':case 'zip':case 'pulse':case 'hit':
       play('snap'+(variant++%3),.58,1.58*r,0,.16);
       play('hiss',.21,1.7*r,.015,.12);
       play('whoosh',id==='shot'?.2:.42,id==='zip'?.92:1.45,.035,.39);
       if(id==='hit'||id==='catch')play('body',.38,1.42,.075);
       if(id==='pulse')play('snap1',.48,1.38,.11);
       break;
     case 'wings':play('rush',.6,1.12);play('puff',.43,.83,.04);break;
     case 'fold':case 'release':play('puff',.31,1.5*r);break;
     case 'step':case 'cling':play('body',.15,id==='step'?1.26*r:1.65*r,0,.105);break;
     case 'land':play('body',.64,.92*r);play('puff',.31,1.05);break;
     case 'lift':case 'roll':play('whoosh',.35,1.6*r);break;
     case 'incoming':play('plate',.4,1.3);break;
     case 'destroy':play('break',.49);play('impact',.32,.93,.04);break;
     case 'lose':play('crush',.5,.86);break;
     case 'notify':case 'gate':play('lock',.36,1.33);break;
     case 'win':play('catch',.54);play('rush',.45,.8,.085);break;
   }
 }
 $('sound').onclick=()=>{
   enabled=!enabled;$('sound').textContent=enabled?'Sound on':'Sound off';
   if(enabled){init();effect('gate')}else ctx?.suspend();
 };
 return {init,effect};
}
