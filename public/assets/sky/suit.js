import {MeshPhysicalMaterial,NoColorSpace,DoubleSide} from '../vendor/three.module.js';

// Keep the uploaded UV painting. Use its red, gold, dark textile and lens
// regions to vary the clear coat and glints independently, even at dusk.
export function suit(diffuse,paint){
 if(paint)diffuse.colorSpace=NoColorSpace;
 diffuse.anisotropy=8;
 const m=new MeshPhysicalMaterial({map:diffuse,side:DoubleSide,roughness:.34,
   metalness:.24,clearcoat:.38,clearcoatRoughness:.22,emissiveMap:diffuse});
 m.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec3 ink=diffuseColor.rgb;
     float crimson=smoothstep(.07,.28,ink.r-max(ink.g,ink.b));
     float alloy=smoothstep(.04,.21,ink.g-ink.b)*smoothstep(.2,.46,ink.g)*(1.-smoothstep(.23,.44,ink.r-ink.g));
     float lens=smoothstep(.35,.84,ink.b)*smoothstep(.12,.56,ink.g);
     vec2 thread=vec2(vMapUv.x+vMapUv.y,vMapUv.x-vMapUv.y)*276.;
     float weave=sin(6.283185*thread.x)*sin(6.283185*thread.y);
     weave*=1.-smoothstep(.09,.64,max(fwidth(thread.x),fwidth(thread.y)));
     diffuseColor.rgb*=mix(vec3(.94,1.07,1.34),vec3(1.82,.83,.74),crimson);
     diffuseColor.rgb=mix(diffuseColor.rgb,ink*vec3(1.66,1.46,.95),alloy);
     diffuseColor.rgb*=1.+.115*weave;
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=mix(.43,.275,crimson)-.13*alloy+.05*weave;
   `).replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     metalnessFactor=.17+.22*crimson+.57*alloy;
   `).replace('#include <opaque_fragment>',`
     float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
     float cool=smoothstep(-.45,.65,normal.x);
     vec3 rim=mix(vec3(1.,.35,.10),vec3(.21,.58,1.),cool);
     outgoingLight+=ink*vec3(.38,.22,.14)*crimson+ink*vec3(.52,.39,.18)*alloy;
     outgoingLight+=edge*(.32+.21*crimson+.37*alloy)*rim;
     outgoingLight+=vec3(.56,1.,1.42)*lens*.95;
     #include <opaque_fragment>
   `);
 };
 return m;
}
