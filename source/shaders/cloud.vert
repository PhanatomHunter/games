#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=3) in vec4 aColour;
layout(location=4) in vec2 aAnchor;
uniform vec3 uEye;
uniform mat4 uVP;
uniform float uTime;
out vec3 vLocal,vRay,vNormal;
out vec2 vLight;
void main(){
    const float PERIOD=13440.;
    vec2 shift=vec2(3.13,1.33)*uTime;
    vec2 base=aAnchor+shift-uEye.xz;
    vec2 move=shift-PERIOD*floor(base/PERIOD+.5);
    vec3 world=aPosition+vec3(move.x,0.,move.y);
    vLocal=aPosition;
    vRay=world-uEye;
    vNormal=aNormal;
    vLight=aColour.rg;
    gl_Position=uVP*vec4(uEye+vRay*.198,1.);
}
