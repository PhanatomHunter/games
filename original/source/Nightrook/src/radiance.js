// RGBA8 volume built by street_radiance.hpp. Sampling in local metres
// keeps sub-texel precision even on a long autonomous flight.
export const probes=`
precision highp sampler3D;
uniform highp sampler3D radiance;
uniform vec3 gridMin;
vec4 lightAt(vec3 p){
 vec3 uv=(p-gridMin)/vec3(88.,76.,88.);
 vec3 edge=abs(uv-.5);
 float coverage=1.-smoothstep(.364,.485,max(max(edge.x,edge.y),edge.z));
 return textureLod(radiance,uv,0.)*coverage;
}
vec3 practical(vec2 k){
 return k.x*vec3(1.,.423,.127)+k.y*vec3(.84,.066,.017);
}
`
