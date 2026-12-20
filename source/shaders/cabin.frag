#version 300 es
precision highp float;
precision highp int;
in vec3 vP,vN,vColor;
in vec2 vUv;
in float vDetail;
flat in int vTag;
uniform vec3 uEye,uSun;
uniform float uRpm,uSpeed,uRoll,uPitch,uGear,uRange,uYaw;
uniform vec4 uLift,uContact;
uniform sampler2D uRear;
layout(location=0) out vec4 colour;
layout(location=1) out vec4 geometry;

const vec3 YELLOW=vec3(1.,.586,.148),RED=vec3(.984,.254,.087),WHITE=vec3(.962,.954,.813);
const vec3 DARK=vec3(.035,.063,.072);
float fill(float r){return 1.-smoothstep(-.015,.018,r);}
float rect(vec2 p,vec2 halfSize){vec2 s=abs(p)-halfSize;return max(s.x,s.y);}
float line(vec2 a,vec2 b,vec2 p){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));}
int segments(int n){
    const int masks[15]=int[15](63,6,91,79,102,109,125,7,127,111,118,56,80,64,94);
    return masks[clamp(n,0,14)];
}
float digit(vec2 pos,int v){
    int bits=segments(v);
    vec2 q=pos*vec2(2.25,2.);
    float d=2.;
    if((bits&1)!=0)d=min(d,rect(q-vec2(0,.87),vec2(.65,.103)));
    if((bits&2)!=0)d=min(d,rect(q-vec2(.69,.426),vec2(.103,.348)));
    if((bits&4)!=0)d=min(d,rect(q-vec2(.69,-.426),vec2(.103,.348)));
    if((bits&8)!=0)d=min(d,rect(q-vec2(0,-.87),vec2(.65,.103)));
    if((bits&16)!=0)d=min(d,rect(q-vec2(-.69,-.426),vec2(.103,.348)));
    if((bits&32)!=0)d=min(d,rect(q-vec2(-.69,.426),vec2(.103,.348)));
    if((bits&64)!=0)d=min(d,rect(q,vec2(.65,.097)));
    return 1.-smoothstep(-.037,.059,d);
}
vec3 speedometer(vec2 p){
    vec3 c=DARK;
    int v=int(min(999.,uSpeed+.5));
    vec2 q=(p-vec2(.5,.444))/vec2(.269,.438);
    float value=digit(q-vec2(v>=100?1.19:v>=10?.595:0.,0),v%10);
    if(v>=10)value+=digit(q+vec2(v>=100?0.:.595,0.),(v/10)%10);
    if(v>=100)value+=digit(q+vec2(1.19,0.),v/100);
    c=mix(c,WHITE,value);
    c+=vec3(.042,.044,.043)*sin(p.y*97.);
    c=mix(c,YELLOW,digit((p-vec2(.109,.829))/vec2(.122,.167),uGear<0.?12:uRange>.5?11:14));
    if(uGear>0.)c=mix(c,YELLOW,digit((p-vec2(.246,.829))/vec2(.122,.167),int(abs(uGear))));
    c=mix(c,YELLOW,digit((p-vec2(.759,.829))/vec2(.122,.167),4));
    c=mix(c,YELLOW,digit((p-vec2(.893,.829))/vec2(.122,.167),uRange>.5?11:10));
    return c;
}
vec3 dial(vec2 p){
    bool rpm=vDetail<.5;
    float r=length(p);
    float a=atan(p.x,p.y);
    float t=(a+2.32)/4.64;
    vec3 c=vec3(.057,.061,.062)+.046*(p.y+.54);
    if(t>=-.007&&t<=1.007){
        vec3 col=rpm&&t>.81?RED:WHITE;
        float s=abs(fract(30.*t+.5)-.5);
        bool large=abs(fract(t*6.+.5)-.5)<.06;
        if(r>(large?.72:.838)&&r<.955&&s<(large?.116:.063))c=col;
        if(r>.958)c=col*.61;
    }
    float v=rpm?uRpm/6000.:uSpeed/120.;
    float b=clamp(v,.0,1.)*4.64-2.32;
    vec2 n=vec2(sin(b),cos(b));
    if(line(-n*.17,n*.864,p)<.028)c=RED;
    c=mix(c,vec3(.65,.62,.53),fill(r-.111));
    c=mix(c,vec3(.142,.124,.109),fill(r-.076));
    return c;
}
vec3 level(vec2 uv){
    float a=-uRoll;
    vec2 q=(uv-.5)*vec2(2.22,2.);
    vec2 t=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
    t.y+=clamp(uPitch*1.38,-.71,.71);
    vec3 c=DARK;
    float r=length(q);
    if(r<.827){
        c=mix(vec3(.462,.252,.106),vec3(.128,.32,.415),smoothstep(-.016,.016,t.y));
        if(abs(t.y)<.016)c=WHITE;
        if(abs(t.x)<.25&&abs(fract(t.y*4.+.5)-.5)<.046)c=WHITE*.8;
        if(abs(q.y)<.027&&abs(q.x)<.627&&abs(q.x)>.156)c=YELLOW;
        if(abs(length(q)-.082)<.023)c=YELLOW;
    }
    if(r>.855&&r<.96&&abs(fract(atan(q.x,q.y)*5.73+.5)-.5)<.077)c=WHITE;
    if(abs(q.x)<.034&&abs(q.y)>.80)c=YELLOW;
    int deg=int(min(99.,abs(uRoll)*57.296+.5));
    if(q.x<-.54&&q.y<-.633)c=DARK;
    float digits=digit((q+vec2(.929,.828))/.23,deg/10)+digit((q+vec2(.702,.828))/.23,deg%10);
    c=mix(c,deg>32?RED:WHITE,digits);
    return c;
}
vec3 travel(vec2 uv){
    vec2 p=fract(uv*2.);
    int k=(uv.y<.5?2:0)+(uv.x>.5?1:0);
    bool onGround=uContact[k]>.5;
    float t=clamp((uLift[k]+.325)/.603,0.,1.);
    vec3 c=DARK;
    if(abs(p.x-.49)<.268&&abs(p.y-.5)<.398){
        c=(p.y-.11<.78*t)?(onGround?YELLOW:RED):vec3(.172,.202,.215);
        if(fract(p.y*12.)<.123)c*=.46;
    }
    if(abs(p.y-.53)<.014&&abs(p.x-.5)<.43)c=WHITE;
    if(abs(uv.x-.5)<.012||abs(uv.y-.5)<.01)c=vec3(.24,.29,.31);
    return c;
}
void main(){
    vec3 n=normalize(vN),v=normalize(uEye-vP);
    if(dot(v,n)<0.)n=-n;
    vec3 color=vColor;
    int tag=vTag;
    if(tag==15)color=speedometer(vUv);
    else if(tag==16){
        if(length(vUv-.5)>.50)discard;
        color=dial(vUv*2.-1.);
    }else if(tag==17)color=level(vUv);
    else if(tag==18){
        vec2 q=vec2(1.-vUv.x,vUv.y);
        if(abs(vDetail)>.5){
            if(dot(abs(vUv-.5),vec2(.60,1.))>.763)discard;
            q.x=q.x*.18+(vDetail<0.?0.:.82);
        }
        color=texture(uRear,q).rgb*vec3(.82,.889,.928);
        color+=vec3(.022,.037,.051)*smoothstep(.64,.85,vUv.y+.13*vUv.x);
    }
    else if(tag==20)color=travel(vUv);
    else if(tag!=14){
        float rim=pow(1.-max(0.,dot(n,v)),3.);
        color*=.67+.25*step(.0,dot(n,uSun))+.1*n.y;
        if(tag==13||tag==21)color+=vec3(.12,.111,.092)*step(.38,n.y)+rim*.25;
        if(tag==19)color+=.013*fract(dot(floor(vP*280.),vec3(.173,.769,.239)))+.075*rim;
    }
    colour=vec4(color,1);geometry=vec4(n*.5+.5,tag==18?.56:.95);
}
