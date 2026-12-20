precision highp float;
precision highp int;
#include <atmos>
precision highp sampler2DShadow;
uniform vec3 uEye,uSun,uCar;
uniform sampler2DShadow uWideShadow;
uniform mat4 uWideVP;
uniform sampler2DShadow uRangeShadow;
uniform mat4 uRangeVP;
uniform sampler2DShadow uShadow,uDetailShadow;
uniform mat4 uSunVP,uDetailVP;
uniform float uTime,uQuality;
layout(location=0) out vec4 colour;
layout(location=1) out vec4 geometry;
in vec3 vP,vN;
in vec2 vUv;
flat in int vTag;
float band(float a,float b,float x){return 1.-smoothstep(a,b,abs(x));}
float line(float a,float b,float x){
    float w=clamp(fwidth(x)*.56,.001,.38);
    return 1.-smoothstep(a-w,b+w,abs(x));
}
float shadowMap(highp sampler2DShadow tex,vec3 coord,float radius){
    vec2 k=vec2(radius,radius*.42);
    return .25*(texture(tex,vec3(coord.xy+k.xy,coord.z))+texture(tex,vec3(coord.xy-k.xy,coord.z))+
        texture(tex,vec3(coord.xy+vec2(k.y,-k.x),coord.z))+texture(tex,vec3(coord.xy+vec2(-k.y,k.x),coord.z)));
}
float sunshine(vec3 p,vec3 n){
    vec3 q=(uSunVP*vec4(p+n*.054,1)).xyz*.5+.5;
    float farEdge=2.*max(abs(q.x-.5),abs(q.y-.5));
    vec3 b=(uWideVP*vec4(p+n*.21,1)).xyz*.5+.5;
    float broad=1.;
    float bw=2.*max(abs(b.x-.5),abs(b.y-.5));
    if(uQuality>.5&&bw>.76){
        vec3 s=(uRangeVP*vec4(p+n*.68,1)).xyz*.5+.5;
        float fade=smoothstep(.74,.985,2.*max(abs(s.x-.5),abs(s.y-.5)));
        s.z-=.00037;
        broad=mix(shadowMap(uRangeShadow,s,.00068),1.,fade);
    }
    if(bw<1.){
        b.z-=.00041;
        broad=mix(shadowMap(uWideShadow,b,.00047),broad,smoothstep(.76,.99,bw));
    }
    float farShadow=broad;
    if(farEdge<1.){
        q.z-=.00039;
        farShadow=mix(shadowMap(uShadow,q,.00043),broad,smoothstep(.86,.99,farEdge));
    }
    vec3 t=(uDetailVP*vec4(p+n*.006,1)).xyz*.5+.5;
    float edge=2.*max(abs(t.x-.5),abs(t.y-.5));
    if(edge<1.){
        t.z-=.00021;
        float fine=shadowMap(uDetailShadow,t,.00066);
        return mix(min(fine,farShadow),farShadow,smoothstep(.80,1.,edge));
    }
    return farShadow;
}
vec3 distanceFog(vec3 c,vec3 ray,float d){
    float x=max(0.,d-5.);
    float f=1.-exp(-.0017*x-.0084*sqrt(x));
    float altitude=smoothstep(12.,205.,vP.y);
    float glow=pow(max(0.,dot(ray,uSun)),3.);
    vec3 haze=mix(vec3(.965,.816,.638),vec3(.625,.69,.787),smoothstep(67.,717.,x));
    haze+=glow*vec3(.094,.091,.085);
    haze=mix(haze,airColour(ray,uSun),smoothstep(673.,1620.,x));
    float farFade=smoothstep(1080.,1710.,x);
    return mix(c,haze,mix(f*(1.-.092*altitude),1.,farFade));
}
vec3 environment(vec3 r){
    vec3 c=airColour(r,uSun);
    c=mix(vec3(.511,.346,.231)+.083*r.x,c,smoothstep(-.31,.045,r.y));
    float sun=max(dot(r,uSun),0.);
    return c+.22*pow(sun,15.)+.39*pow(sun,86.);
}
void finish(vec3 c,vec3 n,float kind){
    vec3 r=vP-uEye;
    colour=vec4(distanceFog(c,normalize(r),length(r)),1);
    geometry=vec4(n*.5+.5,kind);
}
