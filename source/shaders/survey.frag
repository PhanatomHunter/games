#version 300 es
precision highp float;
precision highp int;
in vec3 vP,vN;
in vec2 vUv;
flat in int vTag;
in float vDetail;
uniform float uSpacing;
uniform float uMini;
uniform vec2 uPixel;
out vec4 colour;
float iso(float x,float width){
    float w=min(.495,max(.0001,fwidth(x)*width));
    return 1.-smoothstep(.04*w,w,abs(fract(x+.5)-.5));
}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
    if(vTag!=0&&vTag!=1&&vTag!=4)discard;
    bool cliff=vTag!=0;
    vec3 n=normalize(vN);
    if(n.y<0.)n=-n;
    float slope=1.-n.y;
    float altitude=vP.y+534.;
    float ridge=dot(n,normalize(vec3(.63,.68,.75)));
    float high=smoothstep(515.,655.,altitude);
    vec3 sand=mix(vec3(.863,.745,.517),vec3(.983,.84,.558),vDetail);
    vec3 plain=mix(vec3(.865,.792,.597),sand,vUv.y);
    vec3 rock=mix(vec3(.773,.543,.357),vec3(.533,.342,.266),high);
    vec3 c=mix(plain,rock,smoothstep(.12,.89,high*.71+5.31*slope+vUv.x*.37));
    float delta=altitude/uSpacing;
    float contour=iso(delta,.93);
    float major=iso(delta*.2,1.36);
    float visible=1.-smoothstep(.47,1.,fwidth(delta));
    if(cliff){
        c=mix(vec3(.265,.192,.159),vec3(.592,.404,.277),smoothstep(.31,.83,n.y));
        c*=.872+ridge*.386;
        c+=.08*contour*visible;
    }else{
        c*=.766+.335*ridge;
        c=mix(c,vec3(.39,.263,.155),.37*contour*visible);
        c=mix(c,vec3(.293,.192,.115),.56*major);
    }
    float grid=max(iso(vP.x*.01,.82),iso(vP.z*.01,.82));
    float strong=max(iso(vP.x*.002,1.17),iso(vP.z*.002,1.17));
    c=mix(c,vec3(.163,.204,.153),.15*grid+.23*strong);
    if(uMini>.5){
        c=clamp((c-.52)*1.19+.5,0.,1.);
        c=mix(c,vec3(.38,.22,.133),.24*contour*visible);
        colour=vec4(c,1.);return;
    }
    c+=.035*(grain(gl_FragCoord.xy)-.5);
    vec2 edge=(gl_FragCoord.xy*uPixel-.5)*2.;
    c*=1.-.278*smoothstep(.59,1.53,length(edge));
    colour=vec4(c,1.);
}
