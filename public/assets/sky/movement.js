import {AnimationMixer,LoopOnce,MathUtils,Vector3} from '../vendor/three.module.js';

// Blender's NLA strips supply the timing. The motor owns translation, even
// when an acrobatic clip carries the hips several metres from the origin.
export function choreography(model,body,pivot,pelvis,webs,feet) {
 const clips=new Map(model.animations.map(c=>[c.name.split('@').pop(),c]));
 const mixer=new AnimationMixer(body), actions=new Map();
 for(const [name,cut] of Object.entries(model.moves)){
   const clip=clips.get(cut.clip);
   if(!clip)throw new Error('Missing animation '+cut.clip);
   // A few strips use different ranges of one clip. Give each its own clock.
   const act=mixer.clipAction(clip.clone());
   act.setLoop(LoopOnce,1);act.paused=true;act.clampWhenFinished=true;
   actions.set(name,{act,cut,length:clip.duration,weight:0});
 }
 let current='',age=0,previousHealth=100,hurt=0;
 const center=new Vector3(),foot=new Vector3();
 function select(s,ground){
   if(s.preview)return s.preview;
   const a=s.motor.action;
   if(s.glide)return 'ready';
   if(hurt>0)return 'recoil';
   if(s.burst>0)return 'burst';
   if(s.dodging)return 'vault';
   if(a.move==='point'&&s.zip>.13)return 'webLift';
   if(a.move==='zip'||s.zip>0)return 'zip';
   if(s.attack)return s.combo===2?'slam':'attack';
   if(s.anchor)return a.catchAge<.22?'cast':'swing';
   if(s.mode==='vault'||a.move==='roll')return 'vault';
   if(s.mode==='wall')return 'climb';
   if(s.mode==='swim')return 'perch';
   if(s.mode==='land'&&a.impact>7)return 'land';
   if(ground){
     const pace=s.motor.runSpeed;
     return pace>.38?pace>8?'sprint':pace>2.65?'run':'walk':a.windup?'perch':'ready';
   }
   if(a.dive||s.glide||s.velocity.y < -19)return 'dive';
   if(s.mode==='jump')return 'jump';
   if(a.releaseAge<.58&&a.releaseQuality>.2)return 'somersault';
   return 'air';
 }
 function sample(s,dt,ground){
   hurt=s.health<previousHealth?.26:Math.max(0,hurt-dt);
   previousHealth=s.health;
   const name=select(s,ground);
   const same=name===current;
   if(!same){age=0;current=name}
   const dst=actions.get(name),duration=dst.cut.duration;
   const rate=name==='walk'?MathUtils.clamp(s.speed/4,.74,2.2):1;
   age+=dt*rate;
   let u=age/duration;
   const moving=['walk','run','sprint','climb'].includes(name);
   if(moving)u=(s.stride+.885)%1;
   else if(s.preview)u=s.phase;
   else if(['ready','walk','sprint','perch','attack'].includes(name))u%=1;
   else if(name==='swing'){
     // Settle into a tuck on the upswing, extend through the bottom.
     u=MathUtils.clamp(.41+.24*Math.tanh(s.velocity.y/10)+.095*Math.sin(age*4),0,1);
   }else u=Math.min(.9999,u);
   const blend=1-Math.exp(-dt*(name==='attack'||name==='cast'?26:17));
   let total=0;
   for(const item of actions.values()){
     if(item!==dst&&!item.weight)continue;
     if(!item.weight)item.act.reset().play().paused=true;
     item.weight+=((item===dst?1:0)-item.weight)*blend;
     if(item!==dst&&item.weight<.001){item.act.stop();item.weight=0}
     total+=item.weight;
   }
   if(!total)total=dst.weight=1;
   for(const item of actions.values())if(item.weight)item.act.setEffectiveWeight(item.weight/=total);
   dst.act.time=dst.length*MathUtils.lerp(dst.cut.start,dst.cut.end,u);
   mixer.update(0);
   // Remove root displacement after blending, before solving the grip arm.
   body.position.setScalar(0);
   pivot.worldToLocal(pelvis.getWorldPosition(center));
   const standing=ground&&!s.preview&&!moving;
   let y=-center.y;
   if(standing){
     const floor=Math.min(...feet.map(b=>pivot.worldToLocal(b.getWorldPosition(foot)).y));
     y=MathUtils.clamp(.11-floor-1,-center.y-.65,-center.y+.22);
   }
   body.position.set(-center.x,y,-center.z);
   const silk=['burst','zip','attack','webLift'].includes(name)&&dst.weight>.72;
   for(const mesh of webs)mesh.visible=silk;
   s.moveWeight=dst.weight;
   return name;
 }
 return sample;
}
