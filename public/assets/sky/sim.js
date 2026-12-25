import {Vector3 as V,MathUtils} from '../vendor/three.module.js';
import {createMotor} from './game/motor.js';
import {home,plan} from './city.js';

const {clamp}=MathUtils,{sin,cos,PI}=Math;
const edges=[['x',-298,1],['x',298,-1],['z',-310,1],['z',310,-1]];
export function controller(fly,signal=()=>{},ctx=null){
 const shapes=ctx?.shapes||plan(),train={tag:'tram',x:-50,y:1.6,z:278,w:2.6,h:3.2,d:28,vz:-12};
 const bridge={x:0,z:-371,y:13,w:578,h:1.8,d:16,tag:'pier',grip:true};
 const limits=edges.map(e=>[...e]);
 const motor=createMotor(ctx||{shapes:[...shapes,bridge],edges:limits,movers(t){
   train.z=277.6-(t*12)%540;return [train];
 }}),p=motor.position,v=motor.velocity;
 const front=new V(),right=new V(),thrust=new V(),s={fly,ctx,shapes,limits,motor,position:p,velocity:v,front,step,reset,look,focus};
 let landing,rollTime,rollDir,drained;
 function reset(pos=home){
   limits[2][1]=pos[2]<-320?-384:-310;motor.reset(pos,PI);
   Object.assign(s,{air:false,armor:1,mask:true,energy:100,health:100,roll:0,boost:false,glide:false,
     yaw:PI,angle:0,pitch:.12,mode:'ground',anchor:null,grip:1,speed:0,dodging:false,shield:false,attackTime:0,burst:0,combo:0,chain:0,zip:0,fireHand:-1,zoom:0,preview:null,stride:0,faceMark:false,wingTime:0,wingWait:0,bank:0,flightTilt:0});
   landing=drained=false;s.charge=0;rollTime=0;look(0,0);
 }
 function look(dx,dy){
   s.angle-=dx;s.pitch=clamp(s.pitch+dy,-1.45,1.45);
   front.set(-sin(s.angle)*cos(s.pitch),-sin(s.pitch),-cos(s.angle)*cos(s.pitch));
   right.set(cos(s.angle),0,-sin(s.angle));
 }
 function focus(at){
   const x=at.x-p.x,y=at.y-p.y-1.35,z=at.z-p.z;
   s.angle=Math.atan2(-x,-z);s.pitch=Math.atan2(-y,Math.hypot(x,z));look(0,0);
 }
 const dest=new V(),near=[],normal=new V(),carry=new V(),turn=new V();
 function closeWings(t){
   s.glide=false;s.wingWait=3;s.wingTime=0;
   carry.copy(v);motor.reset(p,s.yaw,t);v.copy(carry);
   s.mode=motor.action.mode;signal('fold');
 }
 function deploy(t){
   const launch=s.mode==='ground'||s.mode==='land'||s.mode==='wall';
   carry.copy(v);motor.reset(p,s.yaw,t);v.copy(carry);
   s.anchor=null;s.grip=0;s.glide=true;s.wingTime=8;
   if(launch)v.y=13;
   else v.y=clamp(v.y*.3,-7,7);
   signal('wings');
 }
 function flight(t,dt,x,y,k){
   const boosting=s.boost;
   s.boost=fly&&!landing&&k.has('ShiftLeft')&&!drained&&y>0;
   const brake=y<0,climb=+k.has('Space')-+k.has('ControlLeft');
   if(fly){
     if(!boosting&&s.boost)signal('boost');
     // Accelerate into a turn, bank into the new velocity and then level out.
     thrust.copy(front).multiplyScalar(Math.max(0,y)).addScaledVector(right,x*(y>0?.68:1));
     thrust.clampLength(0,1).multiplyScalar(s.boost?58:28);
     thrust.y+=climb*21;
     if(landing)thrust.set(0,-Math.min(15,4+v.length()*.69),0);
     turn.subVectors(thrust,v).multiplyScalar(1-Math.exp(-(brake?9:landing?6:y>0?4.2:5.5)*dt));
     v.add(turn.clampLength(0,dt*(brake?118:s.boost?90:68)));
     if(!landing&&!climb&&!x&&!y&&v.length()<.22)v.setScalar(0);
   }else{
     const airspeed=clamp(Math.hypot(v.x,v.z)+front.y*-7,brake?12:24,44);
     thrust.copy(front);thrust.y=0;thrust.normalize().addScaledVector(right,x*.65).normalize();
     thrust.multiplyScalar(brake?12:Math.max(airspeed,y>0?35:26));
     thrust.y=clamp(-2.1+front.y*16+climb*6,-21,6);
     v.lerp(thrust,1-Math.exp(-dt*3.75));
   }
   const desiredYaw=Math.hypot(v.x,v.z)>4&&!brake?Math.atan2(v.x,v.z):s.angle+PI;
   const delta=Math.atan2(sin(desiredYaw-s.yaw),cos(desiredYaw-s.yaw));
   s.yaw+=delta*(1-Math.exp(-dt*7.6));
   s.bank+= (clamp(.8*delta-.36*x,-.74,.74)-s.bank)*(1-Math.exp(-dt*6));
   const pitch=Math.atan2(-v.y,Math.max(5,Math.hypot(v.x,v.z)));
   const lean=landing||brake?0:fly?clamp(Math.hypot(v.x,v.z)/22,0,1)*(1.38+.73*pitch):1.23+.72*pitch;
   s.flightTilt+=(lean-s.flightTilt)*(1-Math.exp(-dt*6));
   if(rollTime>0)v.addScaledVector(right,rollDir*88*dt);
   // Use the same oriented buildings, moving platforms and sloped decks as the swing motor.
   const geo=motor.geo;
   geo.update(t,p,dt);
   let remain=dt,touch=false;
   for(let i=0;i<4&&remain>1e-6;i++){
     dest.copy(p).addScaledVector(v,remain);
     const pad=1+remain*v.length();
     geo.query(p.x-pad,p.z-pad,p.x+pad,p.z+pad,near,p.y-pad,p.y+2+pad);
     let hit=null;
     for(const box of near){
       if(!box.player)continue;
       const h=geo.sweep(box,p,dest,.41,1.75);
       if(h&&(!hit||h.t<hit.t))hit=h;
     }
     if(!hit){p.copy(dest);break}
     normal.set(hit.nx,hit.ny,hit.nz);
     p.lerp(dest,hit.t).addScaledVector(normal,.001);
     v.addScaledVector(normal,-Math.min(0,v.dot(normal)));
     touch||=hit.ny>.6;
     remain*=1-hit.t;
   }
   const ground=ctx?(p.z< -135&&p.z> -662?-21.9:-19.2):0;
   p.x=clamp(p.x,ctx?-928:-298,ctx?952:298);p.z=clamp(p.z,ctx?-1271:-310,ctx?1217:310);p.y=clamp(p.y,ground,ctx?645:195);
   if(!fly){
     s.mode='glide';motor.yaw=s.yaw;s.wingTime=Math.max(0,s.wingTime-dt);
     if(!s.wingTime||touch||p.y===ground)closeWings(t);
     return;
   }
   s.mode=landing?'landing':s.boost?'boost':brake?'brake':v.length()<2?'hover':'cruise';
   if(landing&&(p.y===ground||touch)){
     s.air=landing=s.boost=false;motor.reset(p,s.yaw,t);signal('land');s.mode='ground';
   }
 }
 function step(t,dt,k,press){
   for(const key of ['attackTime','burst','chain','zip'])s[key]=Math.max(0,s[key]-dt);
   const x=+k.has('KeyD')-+k.has('KeyA'),y=+k.has('KeyW')-+k.has('KeyS'),shift=k.has('ShiftLeft');
   if(fly&&press.has('KeyT')){s.charge=1;signal('suit')}
   s.charge=Math.max(0,(s.charge||0)-dt*.55);
   s.wingWait=Math.max(0,s.wingWait-dt);
   if(!fly){
     const toggle=press.has('KeyF')||press.has('KeyG');
     if(s.glide&&(toggle||k.has('KeyE')||k.has('KeyQ')||shift))closeWings(t);
     else if(toggle&&!s.wingWait&&!s.glide)deploy(t);
   }
   if(press.has('KeyF')&&fly){
     if(s.air)landing=!landing;
     else {s.air=true;v.y=18;signal('lift')}
   }
   if(press.has('dodge')&&rollTime<=0&&s.energy>=12){
     s.energy-=12;rollTime=.56;rollDir=x||1;signal('roll');
     if(!s.air){v.addScaledVector(right,rollDir*17);v.y=Math.max(4,v.y)}
   }
   rollTime=Math.max(0,rollTime-dt);
   s.dodging=rollTime>.14;s.roll=rollTime>0?rollDir*2*PI*(1-rollTime/.56):0;
   s.shield=fly&&k.has('KeyQ')&&!drained&&s.armor>.95;
   if(s.air||s.glide)flight(t,dt,x,y,k);
   else{
     s.bank*=Math.exp(-dt*8);s.flightTilt*=Math.exp(-dt*9);
     const jump=press.has('Space');
     const grounded=['ground','land','wall','vault'].includes(s.mode);
     const grip=!fly&&(k.has('KeyE')||shift&&!grounded);
     const priorMode=s.mode;
     motor.step(t,dt,{x,y,run:shift,walk:k.has('KeyC'),jump:k.has('Space'),jumpDown:jump,grip,dive:!fly&&(k.has('KeyQ')||k.has('ControlLeft')),aim:k.has('aim')},s.angle,s.pitch);
     const a=motor.action,oldStride=s.stride;
     if((a.move==='zip'||a.move==='point')&&a.moveAge<=dt)s.zip=.36;
     if(a.anchor&&!s.anchor)signal('catch');
     if(!a.anchor&&s.anchor)signal('release');
     if(a.move==='zip'&&a.moveAge<=dt)signal('zip');
     if(jump)signal('lift');
     if(a.mode==='land'&&s.mode!=='land')signal('land');
     if(a.mode==='ground'||a.mode==='land'){
       const pace=motor.runSpeed;
       const stride=1.31+MathUtils.smoothstep(pace,1.85,5.8)*1.65+MathUtils.smoothstep(pace,5.8,11.8)*1.48;
       s.stride=(s.stride+dt*pace/stride)%1;
     }else if(a.mode==='wall'){
       if(priorMode!=='wall')s.stride=0;
       s.stride=(s.stride+dt*Math.min(2.85,v.length()/1.58))%1;
     }
     if((a.mode==='ground'||a.mode==='wall')&&Math.floor(s.stride*2)!==Math.floor(oldStride*2))signal(a.mode==='wall'?'cling':'step');
     s.yaw=motor.yaw;s.mode=a.mode;s.anchor=a.anchor;s.grip=a.hand;
   }
   s.energy=clamp(s.energy+dt*((s.boost?-22:0)+(s.shield?-15:0)+(!s.boost&&!s.shield?13:0)),0,100);
   if(s.energy<=0)drained=true;else if(s.energy>22)drained=false;
   s.speed=v.length();
 }
 reset();return s;
}
