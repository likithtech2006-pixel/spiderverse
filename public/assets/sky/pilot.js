import * as T from '../vendor/three.module.js';
import {webWings} from './wings.js';
import {strideRig} from './stride.js';
import {suit} from './suit.js';
import {choreography} from './movement.js';
const {sin}=Math;
const v=()=>new T.Vector3(),q=()=>new T.Quaternion();
export function pilot(scene,fly,model,paint=false){
 const root=new T.Group(),pivot=new T.Group(),body=model.scene;
 scene.add(root);root.add(pivot);pivot.add(body);
 pivot.position.y=1;body.position.y=-1;
 const bones=[],mats=new Map(),webs=[];
 body.traverse(o=>{
   if(o.isBone)bones.push(o);
   if(!o.isMesh)return;
   if(!fly&&o.material.name==='SpiderMan_web02'){
     o.frustumCulled=false;o.visible=false;
     o.material=new T.MeshBasicMaterial({map:o.material.map,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.94});
     webs.push(o);return;
   }
   // The upload also contains props from special moves that are scaled far offstage.
   if(!fly&&o.material.name!=='InfinityWar_IronSpiderman01'){o.visible=false;return}
   o.frustumCulled=false;
   if(!fly){
     o.material=suit(o.material.map,paint);
     mats.set(o.material,true);return;
   }
   const m=o.material;if(paint&&m.map)m.map.colorSpace=T.NoColorSpace;m.roughness=.44;m.metalness=.16;
   m.emissiveMap=m.map;m.emissive.setScalar(.09);mats.set(m,m.color.clone());
 });
 const bone=(name)=>bones.find(b=>fly?b.name===name:b.name.includes('Bip001_'+name+'_'));
 const sides=['R','L'];
 const hands=sides.map(side=>bone(fly?'Hand'+side:side+'_Hand'));
 const limbs=sides.map((side,i)=>({
   sign:i?1:-1,hand:hands[i],arm:bone(fly?'Upper'+side:side+'_UpperArm'),
   fore:bone(fly?'Lower'+side:side+'_Forearm'),hip:bone(fly?'Thigh'+side:side+'_Thigh'),
   knee:bone(fly?'Shin'+side:side+'_Calf'),foot:bone(fly?'Foot'+side:side+'_Foot')
 }));
 // The uploader's twist chains are siblings of their deform bones. Apply
 // the same change in parent space to keep cuffs and gloves connected.
 const twists=new Map();
 if(!fly)limbs.forEach((l,i)=>{
   const prefix=sides[i];
   for(const [joint,name] of [[l.arm,'UpArmTwist'],[l.fore,'_ForeTwist'],[l.hip,'ThighTwist']]){
     const twist=bone(prefix+name);
     if(twist?.parent===joint.parent)twists.set(joint,twist);
   }
 });
 const before=q(),delta=q();
 function sync(joint){
   const twist=twists.get(joint);
   if(twist)twist.quaternion.premultiply(delta.copy(joint.quaternion).multiply(before.invert()));
 }
 const sample=fly?null:choreography(model,body,pivot,bone('Pelvis'),webs,limbs.map(l=>l.foot));
 const corrections=new Map();
 for(const limb of limbs)for(const joint of [limb.arm,limb.fore,twists.get(limb.arm),twists.get(limb.fore)]){
   if(joint)corrections.set(joint,joint.quaternion.clone());
 }
 if(!fly){
   for(const b of [bone('Spine'),bone('Neck'),...limbs.flatMap(l=>[l.hip,l.knee,l.foot,l.hand,twists.get(l.hip)])])
     if(b)corrections.set(b,b.quaternion.clone());
 }
 const stride=fly?null:strideRig(model.strides,root,body,bone,limbs,aim,rotate);
 const jets=[];
 if(fly){
   for(const leg of limbs){
     const group=new T.Group();pivot.add(group);
     for(const [r,l,color] of [[.069,.67,'#5ecfff'],[.048,.51,'#fffadd']]){
       const jet=new T.Mesh(new T.ConeGeometry(r,l,10),new T.MeshBasicMaterial({color}));
       jet.rotation.x=Math.PI;jet.position.y=-l/2;group.add(jet);
     }
     jets.push(group);
   }
 }
 let blend=0,opening=0;
 const wings=model.wings?webWings(scene,model.wings,limbs):null;
 const rest=new Map(bones.map(b=>[b,b.quaternion.clone()]));
 const src=v(),dst=v(),point=v(),change=q(),base=q(),unrotate=q(),axis=new T.Vector3(1,0,0);
 // Aim each segment in world space, then transform back into its parent bone's frame.
 function aim(parent,end,dir,weight){
   parent.getWorldPosition(point);end.getWorldPosition(src).sub(point).normalize();
   change.setFromUnitVectors(src,dir.normalize());
   parent.getWorldQuaternion(base);parent.parent.getWorldQuaternion(unrotate).invert();
   before.copy(parent.quaternion);parent.quaternion.slerp(unrotate.multiply(change).multiply(base),weight);sync(parent);
 }
 function rotate(bone,x){
   bone.parent.getWorldQuaternion(unrotate).invert();bone.getWorldQuaternion(base);
   before.copy(bone.quaternion);bone.quaternion.copy(unrotate.multiply(change.setFromAxisAngle(axis.set(1,0,0).applyQuaternion(root.quaternion),x)).multiply(base));sync(bone);
 }
 function pose(t,dt,s){
   root.position.copy(s.position);root.rotation.y=s.yaw;
   const run=s.mode==='ground'||s.mode==='land',speed=Math.min(1,s.speed/7);
   const tilt=fly&&s.air?Math.min(1,s.speed/21):0;
   blend=T.MathUtils.lerp(blend,tilt,1-Math.exp(-dt*9));
   opening+=((s.glide?1:0)-opening)*(1-Math.exp(-dt*(s.glide?12:20)));
   pivot.rotation.set((s.flightTilt||0)+(s.anchor?-.14:0),0,(s.bank||0)+(fly||s.dodging?s.roll:0),'ZXY');
   if(fly)pivot.position.y=1+(s.mode==='hover'?.053*sin(t*3.1):0);
   for(const [m] of mats)m.emissive.setScalar((paint?.42:.09)+sin((s.charge||0)*Math.PI)*.73);
   if(fly){
     for(const [b,quat] of rest)b.quaternion.copy(quat);
     rotate(bone('Helmet'),-Math.min(1.22,(s.flightTilt||0)*.88));
     limbs.forEach((l,i)=>{
       const stride=run?sin(t*12)*l.sign*speed:0;
       rotate(l.hip,-.59*stride-.11*blend);
       rotate(l.knee,Math.max(0,stride)*.75+.12);
       rotate(l.arm,.58*stride+.45*blend);
       rotate(l.fore,-.17);
       if(s.air){
         const spread=.21+.24*(1-blend)+.12*sin(t*2+l.sign);
         aim(l.arm,l.fore,dst.set(l.sign*spread,-1,-.18+.15*(s.bank||0)*l.sign).applyQuaternion(pivot.quaternion).applyQuaternion(root.quaternion),.8);
         aim(l.fore,l.hand,dst.set(l.sign*.22,-1,.09).applyQuaternion(pivot.quaternion).applyQuaternion(root.quaternion),.86);
       }
       const jet=jets[i];jet.visible=s.air;
       l.foot.getWorldPosition(point);jet.position.copy(pivot.worldToLocal(point));jet.position.y-=.09;
       jet.scale.y=(s.boost?1.9:s.mode==='brake'?.35:.57+.38*blend)*(.95+.07*sin(t*45));
     });
   }else{
     for(const [b,quat] of corrections)b.quaternion.copy(quat);
     root.userData.move=sample(s,dt,run);
     for(const [b,quat] of corrections)quat.copy(b.quaternion);
     if(['walk','run','sprint','climb'].includes(root.userData.move))stride(s,root.userData.move,dt,s.moveWeight);
     for(const l of limbs){
       if(s.anchor&&l.sign===Math.sign(s.grip||1)){
         for(const [a,b] of [[l.arm,l.fore],[l.fore,l.hand]]){
           a.getWorldPosition(point);aim(a,b,dst.subVectors(s.anchor,point),.96);
         }
       }else if(opening>.03){
         const target=[l.sign,.11,-.15];
         aim(l.arm,l.fore,dst.set(...target).applyQuaternion(root.quaternion),opening*.96);
         aim(l.fore,l.hand,dst.set(...target).applyQuaternion(root.quaternion),opening*.97);
       }else if(s.attack&&s.burst<=0&&l.sign===s.fireHand){
         aim(l.arm,l.fore,dst.copy(s.front),.75);aim(l.fore,l.hand,dst.copy(s.front),.87);
       }
     }
   }
   wings?.(t,opening);
   if(s.attack&&fly){
     const l=limbs[0];aim(l.arm,l.fore,dst.copy(s.front),.96);aim(l.fore,l.hand,dst.copy(s.front),.96);
   }
 }
 return {root,hands,pose,dye(color){for(const w of webs)w.material.color.setRGB(...color.tint)},head:bone(fly?'Helmet':'Head'),feet:limbs.map(l=>l.foot)};
}
