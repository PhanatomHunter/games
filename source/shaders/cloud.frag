#version 300 es
precision highp float;
precision highp int;
#include <atmos>
in vec3 vLocal,vRay,vNormal;
in vec2 vLight;
uniform vec3 uSun;
uniform float uTime;
layout(location=0) out vec4 colour;
layout(location=1) out vec4 geometry;
void main(){
    vec3 ray=normalize(vRay),n=normalize(vNormal);
    float far=length(vRay);
    if(far>6240.)discard;
    float fray=n3(vLocal*.038+uTime*.0081);
    float d=dot(n,uSun);
    float b=dot(ray,uSun);
    float light=vLight.x*.71+.19*d+.12*fray+.035*vLight.y;
    float shade=.34*smoothstep(-.03,.03,light)+.42*smoothstep(.11,.17,light)+.24*smoothstep(.285,.316,light);
    float silver=smoothstep(.75,1.,b)*.31+smoothstep(.57,.89,1.+dot(n,ray))*.07;
    vec3 c=mix(vec3(.68,.738,.824),vec3(1.,.987,.962),shade);
    c+=vec3(.105,.108,.12)*smoothstep(.115,.33,vLight.x);
    c=mix(c,vec3(1.,.987,.932),silver);
    float a=(1.-smoothstep(3870.,6180.,far))*(.91-.1*smoothstep(1320.,4530.,far));
    colour=vec4(mix(airColour(ray,uSun),min(c,vec3(1)),a),1.);
    geometry=vec4(.5,.5,1.,0.);
}
