#version 300 es
precision highp float;
uniform mat4 uVP,uBody;
uniform vec3 uEye,uRight,uUp;
uniform float uBrake;
out vec2 vUv;
flat out vec3 lamp;
flat out float zCentre;
flat out vec2 centre;
void main(){
    int index=gl_InstanceID/2;
    bool rear=index==2;
    vec3 pos=index==0?vec3(.565,1.41,2.139):rear?vec3(.852,1.662,-2.199):vec3(.455,2.41,.578);
    pos.x*=gl_InstanceID%2==0?1.:-1.;
    vec3 world=(uBody*vec4(pos,1)).xyz;
    vec3 d=normalize(uEye-world);
    float face=dot(d,mat3(uBody)*vec3(0.,0.,rear?-1.:1.));
    float amount=smoothstep(.25,.87,face);
    lamp=rear?vec3(.91,.114,.041)*(.048+uBrake*.56):vec3(1.,.831,.416)*(index==0?.274:.18);
    lamp*=amount;
    vUv=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
    vec4 origin=uVP*vec4(world,1.);
    centre=.5+.5*origin.xy/origin.w;
    zCentre=origin.w;
    float size=rear?.358:index==0?.578:.327;
    gl_Position=uVP*vec4(world+size*(uRight*vUv.x+uUp*vUv.y),1.);
}
