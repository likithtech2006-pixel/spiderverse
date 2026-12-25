import * as T from '../vendor/three.module.js';
import {buildCity,material,part} from './city.js';
import {minimap,footprints} from './game/routes/minimap.js';
import {spheres} from './game/routes/spheres.js';
import {canyon} from './game/canyon.js';
import {silk} from './silk.js';
import {createLens} from './game/camera.js';
import {pilot} from './pilot.js';
const $=id=>document.getElementById(id),{sin,cos,PI}=Math,V=T.Vector3;
export function world(s,fly,tint,model){
 const ctx=s.ctx;
 const renderer=ctx?.renderer||new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
 const scene=ctx?.scene||new T.Scene(),camera=ctx?.camera||new T.PerspectiveCamera(58,1,.045,1500);
 const city=ctx?null:buildCity(scene,s.shapes),rig=pilot(scene,fly,model,!!ctx);
 if(ctx){
   const sun=new T.DirectionalLight(0xffe2bd,2.45);
   sun.position.set(60,70,-20);
   scene.add(new T.HemisphereLight(0xffeee5,0xd9b6e4,1.86),sun);
   if(!fly){
     const fill=new T.DirectionalLight(0xffe5cc,1.42);
     fill.position.set(-4,4,-5);scene.add(fill);
   }
 }
 const feet=[new V(),new V()],actor={root:rig.root,eyes:new V(),wrists:[new V(),new V()],feet,action:s.motor.action};
 if(ctx){ctx.action=s.motor.action;ctx.actor=actor}
 const accent=material(tint,true),red=material('#ff453d',true),cube=new T.BoxGeometry();
 const cylinder=new T.CylinderGeometry(1,1,1,7),up=new V(0,1,0),tmp=new V(),eye=new V(),desired=new V();
 let quality='auto',sky=null,first=true;
 function resize(){
   const scale=quality==='low'?.68:quality==='high'?1.25:1;
   camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
   if(ctx){const ratio=Math.min(1,Math.sqrt(1660000/(innerWidth*innerHeight)));ctx.resize(Math.round(innerWidth*ratio*scale),Math.round(innerHeight*ratio*scale));return}
   renderer.setPixelRatio(scale*Math.min(devicePixelRatio,1.55,Math.sqrt(2400000/(innerWidth*innerHeight))));
   renderer.setSize(innerWidth,innerHeight,false);
 }
 addEventListener('resize',resize);resize();
 const gate=new T.Group();scene.add(gate);
 part(gate,new T.TorusGeometry(1,.022,8,60),accent,0,0,0);
 part(gate,new T.TorusGeometry(1,.009,6,56,PI*.58),accent,0,0,0,1.08);
 const lights=new T.MeshBasicMaterial({color:tint,transparent:true,opacity:.12,depthWrite:false});
 const light=part(scene,new T.CylinderGeometry(0,5,65,20,1,true),lights,0,33,-50);
 const shield=part(scene,new T.SphereGeometry(1.3,16,10),lights,0,0,0);
 const pod=part(scene,cube,material('#fa7e32'),0,0,0,2.7);
 part(pod,cube,accent,0,0,0,.18,1.05,1.05);
 const lens=fly?null:createLens(camera,s.motor,ctx||{});
 const threads=fly?null:silk(ctx||{scene,u:{wind:{value:.5},lit:{value:1},paint:{value:1},night:{value:0}}},rig,actor,model.impact);
 actor.pace={peak:0};
 const vortex=new T.Group(),grain=new T.Object3D();
 const grit=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.9}),520);
 grit.instanceMatrix.setUsage(T.DynamicDrawUsage);grit.frustumCulled=false;
 for(let i=0;i<grit.count;i++)grit.setColorAt(i,new T.Color([0xbb6729,0xffdb83,0xf79f49,0x894212][i%4]));
 const heart=new T.Mesh(new T.IcosahedronGeometry(1.35,1),new T.MeshStandardMaterial({flatShading:true,emissiveIntensity:1.3}));
 const cage=new T.Mesh(new T.IcosahedronGeometry(1.61,1),new T.MeshBasicMaterial({color:0xfff4be,wireframe:true}));
 vortex.add(grit,heart,cage);scene.add(vortex);
 function swirl(t,enemy,sand){
   vortex.position.copy(enemy.p);
   heart.material.color.set(sand?0xffad36:0x9d4cc7);
   heart.material.emissive.set(enemy.web?0x65eaff:sand?0xb04609:0x631c64);
   cage.rotation.set(t*.56,-t*.85,0);heart.rotation.y=t*1.45;
   grit.rotation.y=-t*1.8;
   for(let i=0;i<grit.count;i++){
     const h=((i*.618+t*.35)%1),r=1.5+3.7*h*h+.57*sin(i),a=13*h+i*2.4;
     grain.position.set(cos(a)*r,(h-.5)*10,sin(a)*r);
     grain.scale.setScalar(.032+.15*(i%11)/10);
     grain.rotation.set(t+i,i+t*.6,t);grain.updateMatrix();grit.setMatrixAt(i,grain.matrix);
   }
   grit.instanceMatrix.needsUpdate=true;
 }
 const bots=Array.from({length:4},()=>{
   const g=model.interceptor.scene.clone(true);scene.add(g);
   g.userData.rotors=['RotorL','RotorR'].map(name=>g.getObjectByName(name));
   if(!fly){
     const net=new T.Mesh(model.impact.scene.getObjectByProperty('isMesh',true).geometry,
       new T.MeshBasicMaterial({color:'#c5efff',transparent:true,side:T.DoubleSide}));
     net.position.z=1.08;net.scale.setScalar(1.87);g.add(net);g.userData.net=net;
   }
   return g;
 });
 const effects=Array.from({length:18},()=>({mesh:part(scene,cylinder,accent,0,0,0,.04,1,.04),life:0}));
 function line(o,a,b){
   o.position.lerpVectors(a,b,.5);o.scale.y=a.distanceTo(b);
   o.quaternion.setFromUnitVectors(up,tmp.subVectors(b,a).normalize());
 }
 let cursor=0;
 function flash(id,a,b){
   if(!a)return;
   if(threads&&(id==='shot'||id==='hit')){threads.fire(s,a,b,id==='hit');return}
   const e=effects[cursor++%effects.length],o=e.mesh;
   e.life=b?.12:.45;e.burst=!b;o.material=id==='incoming'||id==='destroy'?red:accent;
   if(b){
     o.geometry=cylinder;o.scale.set(.04,1,.04);line(o,a,b);
   }else{
     o.geometry=gate.children[0].geometry;o.position.copy(a);o.quaternion.copy(camera.quaternion);
   }
 }
 const radar=minimap($('radar'),footprints(s.shapes),ctx?.waterAt),label=$('distance');
 const orbs=spheres(ctx||{scene});
 const shade=canyon(ctx?.towers||s.shapes,ctx?.canyon);
 const hostiles={spots(out){
   for(const [i,e] of this.enemies.entries()){out[i*2]=e.p.x;out[i*2+1]=e.p.z}
   return this.enemies.length;
 }};
 function track(run){
   const p=s.position,d=run.target;
   hostiles.enemies=run.enemies;
   radar.draw(run.route,camera,run.time,true,hostiles);
   tmp.copy(d).project(camera);
   let x=tmp.x,y=-tmp.y;
   if(tmp.z>1){x=x<0?1:-1;y=0}
   const off=Math.abs(x)>.88||Math.abs(y)>.75;
   label.style.left=50+T.MathUtils.clamp(x,-.85,.85)*50+'%';
   label.style.top=50+T.MathUtils.clamp(y,-.7,.78)*50-5+'%';
   label.textContent=(off?(Math.abs(y)>Math.abs(x)?y>0?'↓ ':'↑ ':x>0?'→ ':'← '):'')+Math.round(p.distanceTo(d))+' m';
 }
 function draw(t,dt,m,run,keys,menu,inspect){
   const p=s.position,aim=keys.has('aim');
   const night=sky??(m.night||0);
   city?.update(t,night,p);
   const studio=menu&&s.studio;
   rig.pose(t,dt,{...s,yaw:menu?Math.PI+(studio?s.studioAngle:0):s.yaw,attack:!menu&&s.attackTime>0});
   rig.head.getWorldPosition(actor.eyes);
   feet.forEach((foot,i)=>{rig.feet[i].getWorldPosition(foot);rig.hands[1-i].getWorldPosition(actor.wrists[i])});
   actor.pace.peak=Math.min(1,Math.max(0,(s.speed-22)/24));
   shield.visible=s.shield;shield.position.copy(p);shield.position.y+=1;
   const glow=!fly&&!menu&&!!run?.step&&!run.step.n;
   if(glow)orbs.draw(camera,run.route);else orbs.hide();
   gate.visible=!glow&&!menu&&!!run?.step&&!run.step.n;
   pod.visible=gate.visible&&run.step.kind==='pod';
   const kind=run?.step?.kind;
   light.visible=kind==='sneak'&&!menu;
   if(light.visible)light.position.set(run.light??run.target.x,run.target.y+32,run.target.z);
   vortex.visible=!menu&&(kind==='sand'||kind==='boss')&&!!run.enemies.length;
   if(vortex.visible)swirl(t,run.enemies[0],kind==='sand');
   if(gate.visible){
     gate.position.copy(run.target);gate.rotation.z=t*1.4;
     gate.rotation.y=Math.atan2(p.x-run.target.x,p.z-run.target.z);
     gate.scale.setScalar(Math.min(8,run.step.r*.79));pod.position.copy(run.target);
   }
   bots.forEach((g,i)=>{
     const e=run?.enemies[i];g.visible=!!e&&!menu&&!vortex.visible;
     if(!g.visible)return;
     g.position.copy(e.p);g.lookAt(p);g.rotateZ(.12*sin(2.5*t+i));
     g.scale.setScalar(run.step.kind==='boss'?2.45:1);
     const {rotors,net}=g.userData;
     rotors[0].rotation.y+=dt*(e.web?4:42);rotors[1].rotation.y-=dt*(e.web?4:42);
     if(net){net.visible=e.web>0;net.material.opacity=Math.min(.99,e.web*5)}
   });
   for(const e of effects){
     e.mesh.visible=(e.life-=dt)>0&&!menu;
     if(e.mesh.visible&&e.burst)e.mesh.scale.setScalar(1+(.45-e.life)*16);
   }
   eye.copy(p);eye.y+=1.32;
   const follow=lens&&!menu&&!inspect&&!aim&&!s.glide;
   if(s.glide)first=true;
   if(follow){
     if(first){lens.reset({yaw:s.angle,pitch:s.pitch});first=false}
     lens.look({dx:s.angle-lens.yaw+s.motor.action.swivel,dy:s.pitch-lens.pitch,zoom:s.zoom,locked:!!document.pointerLockElement});
     s.zoom=0;
     if(s.faceMark){lens.face();s.faceMark=false}
     lens.update(dt,{x:+keys.has('KeyD')-+keys.has('KeyA'),y:+keys.has('KeyW')-+keys.has('KeyS'),
       grip:keys.has('ShiftLeft')||keys.has('KeyE'),dive:s.motor.action.dive},p,run?.step?run.target:null);
     s.angle=lens.yaw;s.pitch=lens.pitch;s.look(0,0);
   }else if(menu){
     first=true;
     const offset=studio||innerWidth<690?0:Math.min(1.28,camera.aspect*.77);
     const zoom=studio?s.studioZoom:0;
     const r=(studio?3.05:3.12)+Math.max(0,.84-camera.aspect)*2.6;
     const distance=T.MathUtils.lerp(r,.91,zoom);
     camera.position.set(p.x+(studio?0:.42+.13*sin(t*.5)),p.y+1.25+zoom*.49,p.z-distance);
     eye.x+=offset;eye.y=p.y+1.02+zoom*.65;
   }else if(inspect){
     eye.y=p.y+1.74;camera.position.set(p.x+.94*sin(s.yaw),eye.y+.06,p.z+.94*cos(s.yaw));
   }else{
     const dist=aim?2.55:s.glide?5.7:4.5+Math.min(2.1,s.speed*.038);
     desired.copy(eye).addScaledVector(s.front,-dist);
     desired.y+=aim?.2:.59;
     const length=s.motor.cast(eye,desired,.22);
     camera.position.copy(eye).addScaledVector(tmp.subVectors(desired,eye).normalize(),Math.max(.095,length-.06));
     if(aim){
       // Put the reticle through the chest ray while clearing the near shoulder.
       tmp.set(1,0,0).applyAxisAngle(up,s.angle);
       desired.copy(camera.position).addScaledVector(tmp,.79);
       const space=s.motor.cast(camera.position,desired,.14);
       camera.position.addScaledVector(tmp,Math.max(0,space-.05));
     }
     eye.addScaledVector(s.front,aim?28:7);
     if(aim)eye.y+=.03;
   }
   if(!follow){
   camera.fov=T.MathUtils.lerp(camera.fov,menu?49:inspect?44:aim?42:60+Math.min(19,s.speed*.26),1-Math.exp(-dt*8));
   camera.updateProjectionMatrix();camera.lookAt(eye);if(!menu&&!inspect)camera.rotateZ((s.bank||0)*.18);camera.updateMatrixWorld();
   }
   if(ctx){
     const flight=follow?lens.flight:menu?0:Math.min(1,s.speed/36);
     ctx.u.dusk.value=night;
     ctx.u.night.value=night+(1-night)*(menu?0:shade(p,s.velocity,dt));
     ctx.u.focus.value=follow?lens.focus:camera.position.distanceTo(p);
     ctx.u.vision.value=flight;
     ctx.u.wind.value=Math.min(1,.5+.28*flight+.13*sin(t*.97+p.x*.052)+.09*cos(t*1.59+p.z*.037));
   }
   if(menu)threads?.reset();else threads?.step(t,dt,s,camera);
   if(ctx){
     ctx.u.time.value=t;
     ctx.render(t,dt,p,actor);
   }else renderer.render(scene,camera);
   if(!menu&&run?.step)track(run);
   else if(!menu&&run)radar.draw(run.route,camera,run.time,false);
 }
 return {draw,flash,threads,lens,reset(){first=true;threads?.reset();for(const e of effects)e.life=0},
   quality(value){quality=value;resize()},sky(value){sky=+value}};
}
