import {chapters} from './chapters.js';
import {home} from './city.js';

const prompts={
 aid:'Hold T to assist',link:'Hold T to synchronise',scan:'Hold aim to scan',
 seal:'Fire three webs',sneak:'Avoid the moving beam',wings:'F · deploy web wings',
 go:'Enter the marker',fight:'P to track · Fire or R',sand:'Web the rotating core',boss:'Aim and fire at the core'
};
export function campaign(fly,shapes,ctx){
 const start=ctx?[94,460,294]:home;
 if(fly)return [{name:'Free flight',start,steps:[],free:true}];
 // Use actual Sunset City rooftop heights and avoid towers buried in taller blocks.
 const roofs=shapes.filter(b=>b.tag==='building'&&b.roof!==false&&b.w>15&&b.d>15&&b.h>25&&b.h<190&&!b.dynamic);
 const tops=roofs.filter(b=>!roofs.some(c=>c!==b&&Math.abs(c.x-b.x)<c.w/2&&Math.abs(c.z-b.z)<c.d/2&&c.y+c.h/2>b.y+b.h/2+.2));
 const places=Array.from({length:16},(_,i)=>{
   const x=90+Math.sin(i*2.4)*Math.min(260,60+i*18),z=185-i*17;
   const score=b=>(b.x-x)**2+(b.z-z)**2;
   const site=tops.reduce((best,b)=>!best||score(b)<score(best)?b:best,null);
   return site?[site.x,site.y+site.h/2,site.z]:start;
 });
 const summit=[start[0],start[1],start[2]+(ctx?0:6)];
 return chapters.map(([name,place,info,...tasks],i)=>{
   const at=i===0?summit:places[(i-1)%places.length];
   const [x,y,z]=at;
   const entrance=i===0?[x+3.7,y+1,z]:[x,y+1,z];
   const steps=tasks.map((line,j)=>{
     const [kind,...words]=line.split(' ');
     const n=kind==='fight'?Math.min(4,2+Math.floor(i/10)):kind==='sand'||kind==='boss'?1:0;
     const offset=i===0?2:4;
     let point=[x+(j%2?offset:-offset),y+1,z+(j>1?3:-2)];
     if(n)point=[x,y+8,z-15];
     if(kind==='go'||kind==='sneak')point=[x+(j%2?7:-7),y+1,z+5];
     if(kind==='wings')point=[x,y+5,z-28];
     return {kind,at:point,text:words.join(' '),prompt:prompts[kind],r:kind==='wings'?14:kind==='go'?3.5:2.8,
       n,hp:kind==='boss'?9+i%4:kind==='sand'?6:3};
   });
   return {name,info,steps,place,entrance,radius:i?10:2.65,start:i?at:start,
     night:[8,10,13,17,22,24,25,26,27,30,31,32].includes(i)?1:0,number:i+1};
 });
}
