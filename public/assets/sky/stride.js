import {MathUtils,Vector3} from '../vendor/three.module.js';
const {lerp,smoothstep,clamp}=MathUtils;
const {sin,cos,PI,sqrt}=Math,TAU=PI*2;

// Sample the cyclic Blender contact guides. The two sides advance on one
// continuous clock. Changes of pace never restart a step or swap feet.
function sample(path,phase,out){
 const f=(phase%1)*path.length,i=Math.floor(f);
 const a=path[i],b=path[(i+1)%path.length];
 return out.set(0,lerp(a[0],b[0],f-i),lerp(a[1],b[1],f-i));
}
export function strideRig(guides,root,body,bone,limbs,aim,rotate){
 const v=()=>new Vector3(),target=v(),pole=v(),origin=v(),joint=v(),end=v(),line=v(),dir=v(),tip=v(),other=v();
 const spine=bone('Spine'),neck=bone('Neck');
 for(const limb of limbs){
   limb.toe=bone((limb.sign===1?'L':'R')+'_Toe0');
   limb.finger=bone((limb.sign===1?'L':'R')+'_Finger2');
 }
 // Law-of-cosines solution with a stable knee or elbow plane. Clamp the
 // target before solving so an unreachable contact cannot stretch the mesh.
 function solve(a,b,c,weight){
   a.getWorldPosition(origin);b.getWorldPosition(joint);c.getWorldPosition(end);
   const l=origin.distanceTo(joint),r=joint.distanceTo(end);
   root.localToWorld(target);pole.applyQuaternion(root.quaternion);
   line.subVectors(target,origin);
   const distance=clamp(line.length(),Math.abs(l-r)+.012,l+r-.006);
   line.normalize();pole.addScaledVector(line,-pole.dot(line)).normalize();
   const along=(l*l-r*r+distance*distance)/(2*distance);
   dir.copy(line).multiplyScalar(along).addScaledVector(pole,sqrt(Math.max(0,l*l-along*along)));
   aim(a,b,dir,weight);
   b.getWorldPosition(joint);aim(b,c,dir.subVectors(target,joint),weight);
 }
 function reach(s,name,dt,weight){
   const climb=name==='climb',phase=s.stride||0,angle=TAU*phase;
   const speed=s.preview?({walk:1.8,run:5.7,sprint:11.8,climb:3.4}[name]):s.motor.runSpeed;
   const run=smoothstep(speed,2,5.6),sprint=smoothstep(speed,6.4,11.8);
   const bounce=cos(2*(angle-(.25-.13*run)*TAU));
   // The source walk is a crouched run. Straighten the spine when walking,
   // lean into acceleration and shift the hips back to clear the facade.
   const hip=climb?.92+.028*cos(2*angle):1.012-.066*run-.034*sprint-(.022+.054*run)*bounce;
   body.position.y+=(hip-1)*weight;
   body.position.z-=(climb?.25:.05+.055*run)*weight;
   body.position.x+=sin(angle)*(.032-.018*run)*weight;
   rotate(spine,weight*(climb?-.27:-.48+.25*run+.19*sprint));
   rotate(neck,weight*(climb?-.36:.24*(1-run)-.06*sprint));
   for(const l of limbs){
     const side=l.sign,u=(phase+(side>0?.5:0))%1;
     const lift=Math.max(0,-sin(TAU*u));
     if(climb){
       sample(guides.foot,u,target);target.x=side*(.22+.115*lift);
       pole.set(side,0,.26);
     }else{
       sample(guides.walk,u,target).lerp(sample(guides.run,u,other),run);
       target.lerp(sample(guides.sprint,u,other),sprint);
       target.x=side*(.108-.035*run+.024*lift);
       pole.set(.125*side,0,1);
     }
     const behind=-target.z;
     solve(l.hip,l.knee,l.foot,weight);
     const rock=climb?.84:-.59-.95*run*smoothstep(behind,.07,.59);
     tip.set(side*.1,sin(rock),cos(rock)).applyQuaternion(root.quaternion);
     aim(l.foot,l.toe,tip,weight);
     if(climb){
       sample(guides.palm,u+.5,target);
       target.x=side*(.30+.11*Math.max(0,sin(TAU*u)));
       pole.set(side,-.46,-.77);
       solve(l.arm,l.fore,l.hand,weight);
       aim(l.hand,l.finger,tip.set(side*.22,1,.27).applyQuaternion(root.quaternion),weight*.86);
     }else{
       const pump=-cos(TAU*(u+.08)),forward=Math.max(0,pump);
       target.set(side*(.265+.035*run-.09*forward*run),
         hip+.032+run*(.18+.24*forward)+.074*Math.abs(pump),
         .12+.19*run+pump*(.25+.215*run+.045*sprint));
       pole.set(side*.39,-.76,-1);
       solve(l.arm,l.fore,l.hand,weight*.87);
     }
   }
 }
 return reach;
}
