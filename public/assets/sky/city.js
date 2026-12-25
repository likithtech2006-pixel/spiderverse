import * as T from '../vendor/three.module.js';
const {sin,cos,PI}=Math;
export const home=[0,36,13];
export function plan(){
 const shapes=[{x:0,y:-.5,z:0,w:620,d:640,h:1,grip:false,tag:'street'}];
 const tower=(x,z,w,d,h,i)=>shapes.push({x,y:h/2,z,w,d,h,grip:true,tag:'building',i});
 tower(0,22,19,22,36,2);
 for(let x=-6;x<6;x++)for(let z=-7;z<=7;z++){
   const n=(x+7)*31+(z+8)*73,k=Math.sin(74*n)*.5+.5;
   if((x===3||x===4)&&z%4===0)continue;
   tower((x+.5)*50,z*42,26+5*k,26+3*Math.cos(n),
      24+Math.floor(k*47)+(Math.abs(x+.5)<1?28:0)+(n%11===0?45:0),n%5);
 }
 return shapes;
}
const cube=new T.BoxGeometry(),dome=new T.IcosahedronGeometry(.5,1);
export const material=(color,glow=false)=>glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.56,metalness:.22});
export function part(parent,geo,mat,x,y,z,w=1,h=w,d=w){
 const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
}
function facade(index){
 const cvs=document.createElement('canvas');cvs.width=512;cvs.height=1024;
 const c=cvs.getContext('2d');
 const wall=['#845548','#aa9a89','#55677a','#927067','#324659'][index];
 c.fillStyle=wall;c.fillRect(0,0,512,1024);
 for(let i=0;i<16;i++){
   const y=i*64;
   c.fillStyle='#0003';c.fillRect(0,y,512,6);c.fillStyle='#ffffff49';c.fillRect(0,y+6,512,2);
   for(let j=0;j<8;j++){
     const x=j*64+(index%2?8:3),w=index%2?48:58;
     c.fillStyle='#1e2b3a';c.fillRect(x,y+10,w,48);
     const b=c.createLinearGradient(x,y,x+12,y+44);
     const lit=sin(i*3.4+j*81+index)> .71;
     b.addColorStop(0,lit?'#ffe5ac':'#9cb3be');b.addColorStop(1,lit?'#bd764c':['#394251','#39475d','#243247'][j%3]);
     c.fillStyle=b;c.fillRect(x+3,y+15,w-6,40);
     c.fillStyle='#162432b0';c.fillRect(x+w/2,y+11,2,45);
     if((j+i)%5===1){c.fillStyle='#f4e3cb88';c.fillRect(x+3,y+14,w-6,21)}
     c.fillStyle='#fff3';c.fillRect(x-1,y+58,w+2,2);
   }
 }
 const t=new T.CanvasTexture(cvs);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 return new T.MeshStandardMaterial({map:t,roughness:.42,metalness:.14});
}
export function buildCity(scene,shapes){
 const batches=new Map(),dummy=new T.Object3D(),facades=Array.from({length:5},(_,i)=>facade(i));
 const mats=new Map();
 const block=(color,x,y,z,w,h,d,geo=cube,tilt=0)=>{
   if(!mats.has(color))mats.set(color,color.isMaterial?color:material(color));
   const mat=mats.get(color),key=mat.uuid+geo.uuid;
   if(!batches.has(key))batches.set(key,{geo,mat,parts:[]});
   dummy.rotation.set(0,0,tilt);dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
   batches.get(key).parts.push(dummy.matrix.clone());
 };
 const white='#ddd6c3',roof='#686978',metal='#344559';
 const sun=new T.DirectionalLight(0xffe0b2,3.3);scene.add(sun,sun.target);
 const sky=new T.HemisphereLight(0xfff2df,0xa9bbd6,1.8);scene.add(sky);
 scene.background=new T.Color('#aacdde');scene.fog=new T.FogExp2('#e3c9ba',.00335);
 const horizon=new T.Mesh(new T.SphereGeometry(1150,48,20),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,uniforms:{night:{value:0}},
   vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 ray;uniform float night;void main(){
     vec3 n=normalize(ray);float h=max(n.y,0.);
     vec3 c=mix(vec3(1.,.65,.45),vec3(.16,.48,.8),smoothstep(0.,.55,h));
     c+=vec3(1.,.68,.43)*pow(max(0.,dot(n,normalize(vec3(.42,.27,-1.)))),25.)*1.4;
     gl_FragColor=vec4(mix(c,vec3(.013,.034,.094),night),1.);
     #include <colorspace_fragment>
   }`
 }));scene.add(horizon);
 block('#384350',0,-.6,0,620,1.2,640);
 block('#2e8693',0,-2.2,0,2050,1,2050);
 for(const s of shapes.slice(1)){
   const {x,z,y,w,h,d,i}=s;
   block(facades[i],x,y,z,w,h,d);
   block('#aaa397',x,.11,z,w+5,.22,d+5);
   block(roof,x,h+.04,z,w+.22,.09,d+.22);
   for(const k of [-1,1]){
     block(white,x+k*w*.5,h-.3,z,.33,.7,d+.42);
     block(white,x,h-.3,z+k*d*.5,w,.7,.36);
     block(metal,x+k*w*.48,y,z+d*.501,.5,h,.42);
     if(x!==0)block(roof,x+k*5,h+.38,z,4,.75,3);
   }
   if(h>80){
     block(metal,x,h+4,z,.34,8,.34);
     block('#ff7343',x,h+8.15,z,.6,.6,.6,dome);
   }
   if(x!==0)for(const k of [-1,1]){
     block('#52392e',x+k*(w/2+1.25),1.75,z, .24,3.5,.24);
     block(i%2?'#629263':'#82ac68',x+k*(w/2+1.25),4,z,3.5,4,3.5,dome);
   }
 }
 for(let x=-300;x<=300;x+=50)for(let z=-310;z<315;z+=10)block('#d6b273',x,.018,z,.16,.03,4);
 for(let z=-273;z<290;z+=42)for(let x=-300;x<=300;x+=50){
   for(let j=-4;j<=4;j++)block(white,x+j*1.1,.02,z+5,.52,.04,2.4);
   block(metal,x+6,3,z+6,.12,6,.12);block(white,x+5,6,z+6,2.1,.16,.18);
 }
 for(const k of [-1,1]){
   block(metal,k*257,13,-371,64,1.8,16);
   block(metal,k*152,13,-371,150,1.8,16);
   for(const z of [-377,-365]){
     block('#ad5941',k*152,30,z,4,66,4);
     for(let j=0;j<=30;j++){
       const x=j*10-150;
       if(k===1)block('#bb6c48',x,36+26*(x/150)**2,z,.34,44*(x/150)**2+44,.34);
     }
   }
 }
 block(metal,0,13,-371,160,1.8,16);
 // Distinct silhouettes beyond the playable waterfront.
 for(let i=0;i<140;i++){
   const a=i*2.4,h=58+Math.sin(i*3.7)*42,r=505+i%9*27;
   block('#8b8e9e',r*sin(a),h/2,r*cos(a),30,h,36);
 }
 for(const {geo,mat,parts} of batches.values()){
   const mesh=new T.InstancedMesh(geo,mat,parts.length);
   parts.forEach((p,i)=>mesh.setMatrixAt(i,p));mesh.receiveShadow=true;scene.add(mesh);
 }
 const cars=Array.from({length:58},(_,i)=>{
   const car=new T.Group();scene.add(car);
   part(car,cube,material(['#d79038','#d6d2c9','#213550','#58676c'][i%4]),0,.6,0,1.8,.8,4.2);
   part(car,cube,material('#314767'),0,1.14,.12,1.61,.55,2.3);
   part(car,cube,material('#ffddaa',true),0,.68,2.1,1.72,.16,.05);
   return car;
 });
 const tram=new T.Group();scene.add(tram);
 for(let i=0;i<3;i++){
   part(tram,cube,material('#ce5528'),0,1.55,i*9.6,2.5,2.96,9);
   part(tram,cube,material('#193549'),0,1.86,i*9.6,2.53,1.34,9.02);
   part(tram,cube,material('#e9dbbc'),0,3.09,i*9.6,2.6,.23,9.2);
 }
 return {tram,update(t,night,at){
   horizon.position.copy(at);horizon.material.uniforms.night.value=night;
   sun.position.set(140,180,-106);sun.intensity=3.3-night*2.84;sky.intensity=1.85-night*1.24;
   scene.fog.color.set(night?'#283e67':'#e3c9ba');
   tram.position.set(-50,0,268-(t*12)%540);
   cars.forEach((o,i)=>{let k=i%2?1:-1;
     o.position.set(((i*7)%11-5)*50+k*2.85,0,k*((i*85+t*(8+i%6))%610-305));
     o.rotation.y=k===1?0:PI;o.visible=o.position.distanceToSquared(at)<34000;
   });
 }};
}
