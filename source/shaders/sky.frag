#version 300 es
precision highp float;
precision highp int;
#include <atmos>
in vec2 uv;
uniform mat4 uInv;
uniform vec3 uEye,uSun;
uniform float uTime,uQuality;
layout(location=0) out vec4 colour;
layout(location=1) out vec4 geometry;
void main(){
    vec4 p=uInv*vec4(uv*2.-1.,1,1);
    vec3 d=normalize(p.xyz-uEye*p.w);
    float h=max(.01,d.y);
    vec3 sky=airColour(d,uSun);
    float light=sat(dot(d,uSun));
    if(d.y>.008){
        // Thin high cirrus above the modeled cumulus layer.
        vec2 a=(uEye.xz+d.xz*((1350.-uEye.y)/(h+.15)))*.00071;
        a.x+=uTime*.0048;
        a=TWIST*a;
        vec2 cirrus=a*vec2(1.24,5.6);
        cirrus.y+=fbm(a*3.1)*3.52+fbm(cirrus*1.2)*.63;
        float cloud=smoothstep(.41,.78,fbm(cirrus)*.72+fbm(a*3.42)*.28);
        cloud=mix(cloud,.25*smoothstep(.12,.17,cloud)+.5*smoothstep(.43,.52,cloud)+.25*smoothstep(.72,.78,cloud),.75);
        sky=mix(sky,vec3(1.,.979,.927),cloud*.257*smoothstep(.035,.23,h));
    }
    sky+=vec3(1.,.9,.71)*(.25*pow(light,136.)+.64*pow(light,1302.)+smoothstep(.9998,.99993,light));
    colour=vec4(sky,1);geometry=vec4(.5,.5,1.,0);
}
