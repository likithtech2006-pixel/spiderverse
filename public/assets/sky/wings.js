import * as T from '../vendor/three.module.js';

// The Blender membrane is a triangular coordinate field, not a rigid prop.
// Its ends follow the posed shoulder, hand and hip every rendered frame.
export function webWings(scene,model,limbs){
 const shape=model.scene.getObjectByProperty('isMesh',true).geometry;
 const material=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
   vertexShader:`varying vec2 silk; void main(){
     silk=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:`varying vec2 silk;
    void main(){
      vec2 grid=silk*vec2(5.,7.);
      vec2 d=abs(fract(grid-.5)-.5)/max(fwidth(grid),vec2(.0001));
      float thread=1.-smoothstep(.36,1.35,min(d.x,d.y));
      float tip=1.-smoothstep(.0,.055,1.-silk.y);
      float line=max(tip,thread);
      gl_FragColor=vec4(mix(vec3(.10,.41,.69),vec3(1.21,1.42,1.55),line),.34+.62*line);
    }`});
 const faces=limbs.map(l=>{
   const m=new T.Mesh(shape.clone(),material);scene.add(m);m.visible=false;m.frustumCulled=false;
   m.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
   return {m,l};
 });
 const base=new T.Vector3(),arm=base.clone(),side=base.clone(),normal=base.clone(),p=base.clone();
 return function update(t,opening){
   for(const {m,l} of faces){
     m.visible=opening>.025;if(!m.visible)continue;
     const positions=m.geometry.attributes.position,src=shape.attributes.position;
     l.arm.getWorldPosition(base);
     l.hand.getWorldPosition(arm).sub(base).multiplyScalar(1.15*opening);
     l.hip.getWorldPosition(side).sub(base).multiplyScalar(1.29);
     normal.crossVectors(arm,side).normalize().multiplyScalar(l.sign);
     for(let i=0;i<src.count;i++){
       const x=src.getX(i),y=src.getZ(i),z=src.getY(i);
       const wind=.025*Math.sin(t*17+y*15)*x*y*4;
       p.copy(base).addScaledVector(arm,x).addScaledVector(side,y).addScaledVector(normal,(z+wind)*opening);
       positions.setXYZ(i,p.x,p.y,p.z);
     }
     positions.needsUpdate=true;
   }
 };
}
