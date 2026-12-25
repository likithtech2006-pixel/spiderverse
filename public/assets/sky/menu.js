import {markup,key} from './game/input/menu.js';
import {icon,head} from './game/input/ink.js';
import {webs,swatch} from './game/fiber/webs.js';
const $=id=>document.getElementById(id);

function atlas(canvas,s,run){
 const g=canvas.getContext('2d'),span=s.ctx?2700:830;
 g.fillStyle='#20425e';g.fillRect(0,0,640,640);
 g.translate(320,320);g.scale(640/span,640/span);
 for(const b of s.shapes){
   if(!(b.w*b.d>30))continue;
   g.fillStyle=b.tag==='building'?'#f6cb8c':b.tag==='bridge'?'#fde2ac':'#6e8a94';
   g.save();g.translate(b.x,b.z);g.rotate(-(b.yaw||0));g.fillRect(-b.w/2,-b.d/2,b.w,b.d);g.restore();
 }
 const p=s.position,t=run.step?run.target:p,r=span/70;
 g.strokeStyle='#fff6da';g.lineWidth=r*.32;g.setLineDash([r*.7,r*.45]);
 g.beginPath();g.moveTo(p.x,p.z);g.lineTo(t.x,t.z);g.stroke();g.setLineDash([]);
 for(const [pos,color] of [[t,'#ff5669'],[p,'#40ffee']]){
   g.fillStyle=color;g.strokeStyle='#1c1733';g.beginPath();g.arc(pos.x,pos.z,r,0,7);g.fill();g.stroke();
 }
}
export function sheet({s,view,levels,saved,controls,begin,getRun,level,hasCheckpoint}){
 const card=$('pauseCard'),page=$('page'),fly=s.fly;
 const state={fly,assist:!fly,quality:'auto',haptics:false};
 const device={pulse:!!navigator.vibrate,fullscreen:!!document.fullscreenEnabled};
 let color=webs[0],panel='',sky=null;
 if(view.lens)view.lens.assist=state.assist;
 const tips=[['WASD','Move'],['Shift',fly?'Boost':'Sprint'],[fly?'F':'E',fly?'Take off':'Hold to swing'],['Space',fly?'Climb':'Jump'],['Q',fly?'Shield':'Dive'],['F','Wings'],['P','Track'],['Esc','Menu']];
 $('tips').innerHTML=tips.map(([k,v])=>'<span>'+key(k)+v+'</span>').join('');
 const row=(text,value)=>'<div class="record"><b>'+text+'</b><span>'+value+'</span></div>';
 function render(next=''){
   panel=next;
   Object.assign(state,{sound:$('sound').textContent==='Sound on',fullscreen:!!document.fullscreenElement,night:sky??!!level().night,checkpoint:hasCheckpoint()});
   const run=getRun();
   if(!panel){
     page.innerHTML=markup({state,mode:controls.mode,device});
     const n=page.querySelectorAll('.settings button:not([hidden])').length;
     page.querySelector('.settings').style.setProperty('--n',n);
     if(!fly)page.querySelector('.swatch').style.background=swatch(color);
     else page.querySelector('[data-do="toggleAssist"]').hidden=true;
   }else{
     const title={entry:fly?'Flight':'Web colour',board:'Best times',map:'City map',controls:'Controls',missions:'Story log'}[panel];
     page.innerHTML='<div class="page">'+head('pause-title',title)+'<div class="subpage"></div></div>';
     const content=page.querySelector('.subpage');
     if(panel==='controls'||(panel==='entry'&&fly))content.innerHTML='<div class="bindings">'+$('controls').innerHTML+'</div>';
     if(panel==='entry'&&!fly)content.innerHTML='<div class="actions">'+webs.map(w=>'<button data-color="'+w.id+'" aria-pressed="'+(w===color)+'"><i class="swatch" style="background:'+swatch(w)+'"></i>'+w.name+'</button>').join('')+'</div>';
     const unlocked=levels.filter(l=>saved[l.name]||l===level()&&run.step);
     if(panel==='board')content.innerHTML='<h3>On this device</h3>'+(unlocked.filter(l=>saved[l.name]).map(l=>row(l.name,Number(saved[l.name]).toFixed(2)+' s')).join('')||'Complete a mission to save your time.');
     if(panel==='missions')content.innerHTML=unlocked.map(l=>row(l.name,l===level()&&run.step?run.step.text:'Complete')).join('')||'Explore the city while you wait for a call.';
     if(panel==='map'){
       content.innerHTML='<canvas width="640" height="640" aria-label="Sunset City route"></canvas>'+(run.step?row('Cyan · You','Coral · Target')+row(level().name,Math.round(s.position.distanceTo(run.target))+' m')+'<button class="missionRow" data-do="face">'+icon('map')+'Face objective and resume</button>':row('Cyan · You','Free roam'));
       atlas(content.querySelector('canvas'),s,run);
     }
   }
   card.scrollTop=0;page.querySelector('button')?.focus({preventScroll:true});
 }
 function show(panel){$('ink').hidden=false;render(panel);card.showModal()}
 function close(){card.close()}
 function resume(){close();begin(true)}
 card.oncancel=e=>{e.preventDefault();panel?render():resume()};
 addEventListener('keydown',e=>{
   if(!card.open||e.repeat||e.defaultPrevented)return;
   if(e.code==='KeyR'&&!panel){close();begin()}
   else if(e.code==='KeyN'&&panel==='map'){resume()}
 });
 page.onclick=async e=>{
   const b=e.target.closest('button');if(!b)return;
   const d=b.dataset,cmd=d.do;
   if(d.panel)return render(d.panel);
   if(d.act==='back')return render();
   if(d.color){color=webs.find(w=>w.id===d.color);view.threads.dye(color);return render('entry')}
   if(cmd==='resume')return resume();
   if(cmd==='exit'){close();$('exit').click();return}
   if(cmd==='reset'||cmd==='checkpoint'){close();begin(false,cmd==='checkpoint');return}
   if(cmd==='board')return render('board');
   if(cmd==='face'){s.focus(getRun().target);return resume()}
   if(cmd==='toggleNight'){sky=!state.night;view.sky(sky)}
   if(cmd==='toggleSound')$('sound').click();
   if(cmd==='toggleAssist')view.lens.assist=state.assist=!state.assist;
   if(cmd==='toggleHaptics'){state.haptics=!state.haptics;if(state.haptics)navigator.vibrate?.(24)}
   if(cmd==='quality'){
     state.quality={auto:'high',high:'low',low:'auto'}[state.quality];view.quality(state.quality);
   }
   if(cmd==='fullscreen'){
     try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{device.fullscreen=false}
   }
   render();page.querySelector('[data-do="'+cmd+'"]')?.focus();
 };
 return {show,state};
}
