// Integer noise in world coordinates. No photographs, sky boxes or texture
// lookups are used by the landscape, clouds, or environment reflections.
float sat(float x){return clamp(x,0.,1.);}
float square(float x){return x*x;}
float hashValue(uint v){
    v^=v>>16u;v*=0x7feb352du;v^=v>>15u;v*=0x846ca68bu;v^=v>>16u;
    return float(v)*(1./4294967296.);
}
uint seed(ivec2 p){return uint(p.x)*1376312589u+uint(p.y)*15731u;}
float n2(vec2 p){
    uint h=seed(ivec2(floor(p)));vec2 t=fract(p);t=t*t*(3.-2.*t);
    return mix(mix(hashValue(h),hashValue(h+1376312589u),t.x),
         mix(hashValue(h+15731u),hashValue(h+1376328320u),t.x),t.y);
}
float n3(vec3 p){
    vec3 f=fract(p);f=f*f*(3.-2.*f);
    ivec3 a=ivec3(floor(p));
    uint h=uint(a.x)+uint(a.y)*15731u+uint(a.z)*789221u;
    return mix(mix(mix(hashValue(h),hashValue(h+1u),f.x),mix(hashValue(h+15731u),hashValue(h+15732u),f.x),f.y),
        mix(mix(hashValue(h+789221u),hashValue(h+789222u),f.x),mix(hashValue(h+804952u),hashValue(h+804953u),f.x),f.y),f.z);
}
const mat2 TWIST=mat2(.815,.579,-.579,.815);
float fbm(vec2 p){
    float a=n2(p)*.528;
    p=TWIST*p*2.17+.83;a+=n2(p)*.267;
    p=TWIST*p*2.28+.62;a+=n2(p)*.134;
    return a+n2(TWIST*p*2.12)*.071;
}
vec3 airColour(vec3 d,vec3 sun){
    float h=max(0.,d.y),glow=max(0.,dot(d,sun));
    vec3 nearHorizon=vec3(.937,.857,.781);
    vec3 sky=mix(vec3(.718,.838,.925),vec3(.317,.589,.856),smoothstep(.018,.46,pow(h,.717)));
    sky=mix(sky,vec3(.145,.387,.681),smoothstep(.37,1.,h));
    sky=mix(nearHorizon,sky,1.-exp(-h*23.4));
    sky+=vec3(.129,.098,.072)*pow(glow,5.)+vec3(.225,.208,.17)*pow(glow,23.);
    return sky;
}
