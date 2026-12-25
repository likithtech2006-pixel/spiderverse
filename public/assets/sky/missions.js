import {Vector3 as V} from '../vendor/three.module.js';
export {campaign} from './story.js';
const {sin,cos}=Math;
export function missionRun(s,m,fx,start=null){
 const p=s.position,eye=new V(),delta=new V();
 const route={motor:s.motor,mark:0,state:'idle',passed:-Infinity,t:0,course:[]};
 const state={route,phase:'roam',clock:0,hurt:0,impact:0,index:-1,time:0,enemies:[],target:p.clone(),heat:0,
   warning:'',result:'',update,step:null,notice:'',hold:0};
 let age=0,hold=0,delay=0,hot=false,reload=0,charge=0,exposed=0;
 function mark(a){
   state.step=a;state.target.fromArray(a.at);
   route.state='run';route.course=[{x:a.at[0],y:a.at[1],z:a.at[2],r:a.r||5}];
 }
 function stage(index){
   state.phase='active';state.index=index;age=hold=exposed=state.hold=0;
   const a=m.steps[index];
   if(!a){state.step=null;state.result='Mission complete';route.state='idle';return}
   mark(a);
   state.enemies=Array.from({length:a.n},(_,i)=>({p:state.target.clone(),hp:a.hp,web:0,motion:0,fire:3+i*.55,phase:i*2*Math.PI/a.n}));
 }
 if(start!==null)stage(start);
 function update(dt,k,press){
   if(state.result)return;
   const now=state.time+=dt;
   state.hurt=Math.max(0,state.hurt-dt);state.impact=Math.max(0,state.impact-dt);
   route.t=now;age+=dt;state.warning='';delay-=dt;reload-=dt;
   state.heat=Math.max(0,state.heat-dt*23);
   if(state.heat<24)hot=false;
   eye.copy(p);eye.y+=1.35;
   if(!m.free&&state.phase==='roam'&&now>=6){
     state.phase='travel';age=0;
     mark({kind:'travel',at:m.entrance,r:m.radius,text:'Go to '+m.place,prompt:'P · focus on the marker'});
     fx('notify');
   }
   if(state.phase==='travel'&&eye.distanceTo(state.target)<=m.radius){
     stage(0);state.notice=m.info;fx('gate',state.target);
   }
   if(state.phase==='active')state.clock+=dt;
   if(state.clock>6)state.notice='';
   const a=state.step,d=state.target;
   let fired=false;
   let nearest=Infinity;
   const enemies=state.enemies;
   for(const e of enemies){
     e.web=Math.max(0,e.web-dt);
     e.motion+=dt*(e.web>0?.12:1);
     const theta=e.phase+(a.kind==='turret'?0:e.motion*.72);
     e.p.fromArray(a.at);e.p.x+=6*cos(theta);e.p.z+=5*sin(theta);e.p.y+=3*sin(theta*2);

     const range=eye.distanceTo(e.p);
     if(range<nearest){nearest=range;d.copy(e.p)}
     if(e.web>0)continue;
     e.fire-=dt;
     if(e.fire<.7&&range<85)state.warning='Incoming fire · Dodge';
     if(e.fire<=0){
       e.fire=3.8;
       if(range<85&&s.motor.cast(e.p,eye,.06)>=range-.15){
         fx('incoming',e.p,eye);
         if(!s.dodging&&!(s.shield&&delta.subVectors(e.p,eye).dot(s.front)>0)){s.health-=9;state.hurt=.33}
       }
     }
   }
   if(state.phase!=='roam'&&(press.has('KeyP')||k.has('KeyP')))s.focus(d);
   if(s.fly&&k.has('KeyB'))charge+=dt;
   const beam=charge>.65&&!k.has('KeyB')&&reload<=0;
   if(!k.has('KeyB'))charge=0;
   const seeker=s.fly&&press.has('KeyX')&&reload<=0,pulse=!s.fly&&press.has('KeyR')&&reload<=0;
   if(beam||seeker||pulse||(k.has('fire')||press.has('fire'))&&delay<=0&&!hot){
     fired=true;
     delay=s.fly?.145:.205;
     s.combo=s.chain?(s.combo+1)%3:0;
     s.fireHand=s.anchor?-(s.grip||1):s.combo===1?1:-1;
     s.chain=.74;s.attackTime=s.combo===2?.63:.4;
     if(pulse){s.burst=1.24;delay=.62;fx('pulse',eye)}
     if(beam||seeker||pulse)reload=3.5;
     state.heat+=12;hot=state.heat>=100;
     const end=delta.copy(s.front).multiplyScalar(130).add(eye);
     const wall=s.motor.cast(eye,end,.04);
     let hit=false;
     for(const e of enemies){
       delta.subVectors(e.p,eye);
       const length=delta.length();
       if(length>(pulse?38:132)||s.motor.cast(eye,e.p,.04)<length-.1)continue;
       if(!pulse&&!seeker&&delta.normalize().dot(s.front)<(k.has('aim')?.98:.96))continue;
       if(!s.fly)e.web=pulse?1.8:.5;
       state.impact=.22;
       fx('hit',eye,e.p);e.hp-=beam?9:pulse||seeker?3:1;hit=true;
       if(e.hp<=0)fx('destroy',e.p);
       if(!(beam||seeker||pulse))break;
     }
     if(!hit)fx('shot',eye,delta.copy(s.front).multiplyScalar(wall).add(eye));
     state.enemies=enemies.filter(e=>e.hp>0);
   }
   state.cooldown=Math.max(0,reload);
   if(hot)state.warning=s.fly?'Cooling cannons':'Web shooters recharging';

   if(state.phase!=='active')return;
   if(s.health<=0){state.result='Suit offline';return}
   if(p.y<(s.ctx?-24:-3)){state.result='Fell into the harbour';return}
   const range=eye.distanceTo(d),near=range<a.r;
   const ring=route.course[0];
   ring.x=d.x;ring.y=d.y;ring.z=d.z;
   let done=false;
   if(a.n)done=!state.enemies.length;
   else if(a.kind==='wings')done=near&&s.glide;
   else if(a.kind==='sneak'){
     state.light=d.x+7*sin(age*1.35);
     if(Math.abs(p.x-state.light)<1.65&&Math.abs(p.y-d.y)<5){
       exposed+=dt;state.warning='In the searchlight · Move';
       if(exposed>.95)state.result='Detected';
     }else exposed=0;
     done=near&&!exposed;
   }else if(a.kind==='go')done=near;
   else if(a.kind==='seal'){
     if(fired&&range<39&&delta.subVectors(d,eye).normalize().dot(s.front)>.93&&s.motor.cast(eye,d,.04)>=range-.25){
       hold++;fx('hit',eye,d);state.impact=.16;
     }
     state.hold=hold/3;done=hold>=3;
   }else{
     const scan=a.kind==='scan';
     const valid=scan?range<=35&&k.has('aim')&&delta.subVectors(d,eye).normalize().dot(s.front)>.89:
       range<=5&&(k.has('KeyT')||press.has('KeyT'));
     hold=valid?hold+dt:Math.max(0,hold-dt*2);
     state.hold=hold/(scan?1.35:.84);done=state.hold>=1;
   }
   if(done){fx('gate',d);stage(state.index+1)}
 }
 return state;
}
