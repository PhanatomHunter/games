#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D uColor,uGeometry;
uniform highp sampler2D uDepth;
uniform vec2 uPixel,uClip;
uniform float uQuality,uInk;
out vec4 result;
float depth(vec2 s){
    return uClip.x*uClip.y/(uClip.y-texture(uDepth,s).x*(uClip.y-uClip.x));
}
float luma(vec3 c){return dot(c,vec3(.256,.66,.084));}
void main(){
    vec3 c=texture(uColor,uv).xyz;
    vec4 o=texture(uGeometry,uv);
    float kind=o.a;
    float z=depth(uv);
    float vehicle=smoothstep(.83,.97,kind);
    float near=1.-smoothstep(15.,86.,z);
    float w=clamp(.00096/uPixel.y,.74,1.9);
    vec2 dx=vec2(uPixel.x*w,0),dy=vec2(0,uPixel.y*w);
    vec4 a=texture(uGeometry,uv+dx),b=texture(uGeometry,uv-dx);
    vec4 f=texture(uGeometry,uv+dy),g=texture(uGeometry,uv-dy);
    float pa=depth(uv+dx),pb=depth(uv-dx),pf=depth(uv+dy),pg=depth(uv-dy);
    float d0=min(min(pa,pb),min(pf,pg));
    float zdis=max(abs(pa+pb-2.*z),abs(pf+pg-2.*z))/max(.0001,z);
    float dis=smoothstep(.0035,.012,zdis);
    float dn=max(length(a.xyz+b.xyz-2.*o.xyz),length(f.xyz+g.xyz-2.*o.xyz));
    float fold=smoothstep(.18,.53,dn);
    float contour=max(max(abs(a.w-o.w),abs(b.w-o.w)),max(abs(f.w-o.w),abs(g.w-o.w)));
    float truck=max(max(max(a.w,b.w),max(f.w,g.w)),kind);
    float nearCar=step(.9,truck);
    float steep=smoothstep(.01,.08,zdis);
    // Keep the line of a distant mesa readable, but age the ink toward
    // violet with distance. Soil does not get an outline at each triangle.
    float sceneZ=min(z,d0);
    float atm=smoothstep(52.,660.,sceneZ);
    float foliage=1.-smoothstep(.009,.042,abs(kind-.27));
    float panorama=1.-smoothstep(.001,.022,min(kind,min(min(a.w,b.w),min(f.w,g.w))));
    float rim=smoothstep(.023,.076,contour)*panorama;
    float rock=smoothstep(.153,.27,truck);
    float cut=smoothstep(.012,.038,zdis);
    float facet=smoothstep(.156,.42,dn);
    float edge=max(cut*.63,facet*.58)*mix(.044,.98,rock);
    edge=max(edge,steep*(.42+.37*rock));
    edge=max(edge,smoothstep(.081,.183,contour)*.77);
    edge=max(edge,rim*.83);
    edge=max(edge,foliage*.54*fold);
    edge*=mix(.34,1.,smoothstep(.168,.363,truck));
    if(truck<.343)edge*=1.-.721*smoothstep(12.,110.,sceneZ);
    if(truck<.205)edge*=mix(.53,1.,smoothstep(.152,.17,truck));
    edge=max(edge,rim*.72);
    edge*=mix(1.,.37,atm)*(1.-smoothstep(790.,1530.,sceneZ));
    float ink=max((.56*dis+.52*fold)*.79,smoothstep(.26,.44,contour)*.97);
    ink=max(ink,steep*.88);
    edge=mix(edge,ink,nearCar);
    // Contact shading using a rotating ring of neighbouring depth samples.
    float occlusion=0.;
    if(uQuality>.1&&z<62.&&kind>.07){
        float px=clamp(.115/max(.05,z),.0025,.027);
        vec2 r=vec2(.947,.316);
        vec2 v=px*vec2(uPixel.x/uPixel.y,1.);
        for(int i=0;i<8;i++){
            float t=(float(i)+.5)*.125;
            vec2 sampleUV=uv+r*v*t;
            float dz=z-depth(sampleUV);
            occlusion+=smoothstep(.018,.105,dz)*(1.-smoothstep(.12,.49,dz));
            r=mat2(-.737,.676,-.676,-.737)*r;
        }
        c*=1.-occlusion*mix(.028,.047,vehicle)*near;
    }
    vec3 worldInk=mix(vec3(.167,.079,.061),vec3(.453,.324,.334),atm);
    vec3 black=mix(worldInk,vec3(.048,.039,.038),nearCar);
    float alpha=clamp(edge*uInk,0.,.99);
    c=mix(c,min(black,c*.78),alpha);
    vec3 glow=vec3(0);
    for(int i=0;i<4;i++){
        vec2 axis=i==0?dx:i==1?-dx:i==2?dy:-dy;
        vec3 q=texture(uColor,uv+axis*5.).rgb;
        glow+=q*smoothstep(.858,.99,luma(q));
    }
    c+=glow*vec3(.033,.028,.017);
    vec2 p=uv-.5;
    c*=1.035-.38*dot(p,p)*dot(p,p);
    c=(c-.5)*1.039+.5;
    c=mix(vec3(luma(c)),c,1.025);
    result=vec4(c,1.);
}
