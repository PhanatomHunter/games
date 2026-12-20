#version 300 es
precision highp float;
precision highp int;
#include <atmos>
in vec2 vUv,pressure;
out vec4 colour;
void main(){
    float x=vUv.x,r=abs(x),slip=pressure.y;
    float ripple=n2(vUv*vec2(12.,31.));
    float grain=n2(vUv*vec2(47.,85.));
    float stroke=r+.093*(ripple-.5);
    float shoulder=smoothstep(.72,.97,stroke);
    float angle=mix(.37,-.36,step(.52,r));
    float y=vUv.y*4.54+step(.0,x)*.41+angle*r;
    float lug=abs(fract(y)-.5);
    float w=clamp(fwidth(y),.024,.36);
    float stamp=1.-smoothstep(.245-w,.245+w,lug);
    float seam=1.-smoothstep(.031,.088,abs(r-.54));
    float lane=1.-smoothstep(.009,.073,r);
    float imprint=stamp*(1.-seam)*(1.-lane);
    float rut=mix(.153+.194*imprint,.335,slip);
    float lip=smoothstep(.77,.88,stroke)*(1.-smoothstep(.88,.998,stroke));
    float k=rut*(.84+.14*ripple+.31*grain)*(1.-shoulder);
    k+=.095*lip*sign(x);
    // RGB is applied multiplicatively, preserving moving shadows in the tread.
    colour=vec4(.61-vec3(.81,1.02,1.21)*pressure.x*k,.61);
}
