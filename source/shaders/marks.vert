#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec2 track;
layout(location=2) in vec3 imprint;
uniform mat4 uVP;
uniform float uClock;
out vec2 vUv;
out vec2 pressure;
void main(){
    gl_Position=uVP*vec4(position,1.);
    vUv=track;
    float fade=(1.-smoothstep(42.,77.,uClock-imprint.y))*(1.-smoothstep(38.,85.,gl_Position.w));
    pressure=vec2(imprint.x*fade,imprint.z);
}
