import {Vector3,Mesh,MeshBasicMaterial,DoubleSide,MathUtils} from '../vendor/three.module.js';
import {createFiber} from './game/fiber.js';
import {createNib} from './game/fiber/nib.js';
import {webs} from './game/fiber/webs.js';

// Swingverse's two persistent reels are separate from rapid combat shots.
// Use its projected stroke shader for both so threads stay legible at speed.
export function silk(ctx,rig,actor,impact){
 const fiber=createFiber(ctx),ink=createNib(ctx,640),scene=ctx.scene;
 const geom=impact.scene.getObjectByProperty('isMesh',true).geometry;
 const pool=Array.from({length:12},()=>{
   const mesh=new Mesh(geom,new MeshBasicMaterial({side:DoubleSide,transparent:true,depthWrite:false}));
   mesh.visible=false;scene.add(mesh);
   return {mesh,end:new Vector3(),age:2};
 });
 const point=new Vector3(),offset=new Vector3(),up=new Vector3(0,1,0);
 let color,index=0;
 function dye(choice){
   color=choice;fiber.dye(choice);rig.dye(choice);
   for(const shot of pool)shot.mesh.material.color.setRGB(...choice.tint);
 }
 dye(webs[0]);
 function fire(s,a,b,hit){
   const shot=pool[index++%pool.length];
   shot.end.copy(b);shot.age=0;
   shot.side=s.fireHand===1?0:1;
   shot.impact=hit||a.distanceTo(b)<129.96;
   shot.mesh.position.copy(b);shot.mesh.lookAt(a);
   shot.mesh.rotateZ(index*2.39);
   shot.flight=MathUtils.clamp(.024+a.distanceTo(b)*.001,.055,.14);
 }
 function reset(){
   fiber.reset();ink.flush();
   for(const shot of pool){shot.age=2;shot.mesh.visible=false}
 }
 function step(t,dt,s,camera){
   fiber.step(t,Math.min(.05,dt),s.motor,actor,camera);
   ink.face.copy(actor.eyes);
   for(const shot of pool){
     if(shot.age>=.72)continue;
     shot.age+=dt;
     const {end,mesh,age,flight}=shot, hand=actor.wrists[shot.side];
     const since=age-flight;
     mesh.visible=shot.impact&&since>=0&&age<.72;
     if(mesh.visible){
       mesh.scale.setScalar(.06+.92*(1-Math.exp(-32*since))+.12*Math.sin(32*since)*Math.exp(-6*since));
       mesh.material.opacity=1-MathUtils.smoothstep(age,.32,.72);
     }
     if(since>.095)continue;
     const reach=Math.min(1,age/flight),alpha=1-MathUtils.smoothstep(since,.01,.095);
     offset.subVectors(end,hand).cross(up).normalize();
     ink.begin();
     for(let i=0;i<=26;i++){
       const u=i/26,wave=Math.sin(Math.PI*u)*Math.min(.34,.026*hand.distanceTo(end));
       point.lerpVectors(hand,end,u*reach)
         .addScaledVector(offset,wave*Math.sin(17*u-age*33)*(1.08-reach))
         .addScaledVector(up,wave*(.32+Math.cos(17*u-age*33)*(1-reach)));
       ink.point(point,.014,color.tint,alpha,.87,.48,19*u);
     }
     ink.end();
   }
   ink.flush();
 }
 return {fire,step,dye,reset};
}
