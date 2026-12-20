#version 300 es
precision highp float;
precision highp int;
#include <atmos>
uniform highp sampler2D uDepth;
uniform highp sampler2DShadow uShadow,uWideShadow;
uniform mat4 uSunVP,uWideVP;
uniform vec2 uPixel,uClip;
uniform vec3 uEye,uLook,uSun,uWind;
uniform float uTime;
in vec3 vRay;
flat in vec4 vState,vSphere;
out vec4 colour;
// Evaluate sunlight inside the visible part of a plume. Sampling the centre
// of an entire cloud makes it flash when that point crosses a single blade.
float sunlight(vec3 p){
    vec3 q=(uSunVP*vec4(p,1.)).xyz*.5+.5;
    float edge=max(abs(q.x-.5),abs(q.y-.5));
    float fine=1.;
    if(edge<.495)fine=texture(uShadow,q-vec3(0.,0.,.00075));
    if(edge<=.41)return fine;
    vec3 w=(uWideVP*vec4(p,1.)).xyz*.5+.5;
    float outer=max(abs(w.x-.5),abs(w.y-.5));
    float wide=mix(texture(uWideShadow,w-vec3(0.,0.,.00075)),.88,smoothstep(.42,.495,outer));
    return mix(fine,wide,smoothstep(.41,.495,edge));
}
void main(){
    vec3 ray=normalize(vRay);
    float r=vSphere.w,age=vState.x,op=vState.y,key=vState.z;
    // Analytic entry and exit through a 3D ellipsoid. Clip the exit by
    // the opaque surface, including the underbody and individual tyres.
    bool blowing=key<0.,splash=vState.w<0.;
    vec3 wind=normalize(vec3(uWind.x,0.,uWind.z)+vec3(.001,0.,0.));
    mat3 axes=transpose(mat3(wind,vec3(0,1,0),vec3(wind.z,0.,-wind.x)));
    vec3 axis=vec3(1.,1./abs(vState.w),blowing?2.9:1.);
    vec3 rel=(axes*(uEye-vSphere.xyz))*axis/r;
    vec3 dr=(axes*ray)*axis/r;
    float scale=inversesqrt(dot(dr,dr));
    dr*=scale;
    float t=-dot(rel,dr);
    vec3 c=rel+dr*t;
    float b=1.-dot(c,c);
    if(b<=.0||t+1.<=0.)discard;
    float thick=sqrt(b);
    float z=texture(uDepth,gl_FragCoord.xy*uPixel).r;
    float limit=uClip.x*uClip.y/(uClip.y-z*(uClip.y-uClip.x))/dot(ray,uLook);
    float nearT=max((t-thick)*scale,.33);
    float farT=min((t+thick)*scale,limit);
    if(farT<=nearT)discard;
    float depth=(farT-nearT)/r;
    vec3 local=rel+dr*(nearT*.59+farT*.41)/scale;
    vec3 p=local*1.41+vec3(key,-age*1.17,age*.74);
    if(blowing)p=local*vec3(.94,1.96,2.38)+vec3(key-.34*uTime,key*.65+age*.54,.18*uTime);
    float turbulence=n3(p)*.565+n3(p*2.69+1.73)*.291+n3(p*5.4+13.)*.144;
    float density=depth*smoothstep(.061,.61,turbulence+.20*b-.13);
    density*=.28+.72*smoothstep(.05,.67,b+turbulence*.67-.36);
    float light=sat(.409+.33*local.y+.24*dot(axes*uSun,local)+.26*turbulence);
    float tone=.32*smoothstep(.19,.29,light)+.4*smoothstep(.45,.536,light)+.28*smoothstep(.68,.762,light);
    vec3 dust=mix(vec3(.608,.349,.184),vec3(1.,.883,.663),tone*.78+.22*light);
    dust=mix(dust,vec3(.977,.842,.645),age*.49);
    float fade=(1.-smoothstep(.23,1.,age))*smoothstep(.51,1.81,farT);
    if(splash){
        float fragments=n3(p*12.5);
        float clod=smoothstep(.41,.48,turbulence+fragments*.29);
        dust=mix(vec3(.265,.142,.096),vec3(.98,.729,.468),tone*.76+.24*fragments);
        density*=.46+.69*clod;
        fade*=1.-smoothstep(.48,.98,age);
    }else if(blowing){
        float streak=n3(p*vec3(2.22,5.7,9.15)+vec3(-.34*uTime,0.,0.));
        float ripple=smoothstep(.29,.73,.63*streak+.66*turbulence);
        density*=(.48+1.02*ripple)*min(4.,.51/vState.w);
        fade=smoothstep(.62,3.5,nearT);
        fade*=1.-smoothstep(.003,.114,ray.y)*smoothstep(.997,1.,z);
        dust=mix(vec3(.76,.493,.297),vec3(1.,.912,.692),.69*tone+.31*streak);
    }
    float alpha=(1.-exp(-density*op*.61))*fade;
    if(alpha<.001)discard;
    vec3 start=uEye+ray*nearT,segment=ray*(farT-nearT);
    float shade=.3*sunlight(start+segment*.17)+.4*sunlight(start+segment*.48)
               +.3*sunlight(start+segment*.79);
    dust*=mix(vec3(.546,.524,.596),vec3(1.021,1.,.956),shade);
    colour=vec4(dust,alpha);
}
