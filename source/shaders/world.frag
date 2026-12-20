#version 300 es
#include <common>
in vec3 vColor;
in float vDetail;
uniform vec3 uForward;
uniform vec3 uWheelPos[4];
uniform sampler2D uRootMap;
uniform vec3 uRootFrame;
uniform float uVisited;

float ridge(float x,float w){return 1.-smoothstep(.0,w,abs(x));}
// Distance between the two closest Voronoi features, used only for small
// rock fissures. Warping the stone coordinates breaks up the cell boundaries.
vec2 cracks(vec2 p){
    ivec2 q=ivec2(floor(p));vec2 t=fract(p);
    float a=8.,b=9.,edge=0.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        ivec2 k=ivec2(i,j);uint h=seed(q+k);
        vec2 d=vec2(k)+vec2(hashValue(h),hashValue(h+2761981u))*.858+.071-t;
        float m=dot(d,d);
        if(m<a){b=a;a=m;edge=d.y;}
        else if(m<b)b=m;
    }
    return vec2(sqrt(b)-sqrt(a),edge);
}
vec3 sandstone(vec3 p,vec3 n,float size,float d){
    bool mesa=vTag==1;
    vec3 absN=abs(n);
    vec2 q=absN.y>.73?p.xz:absN.x>absN.z?p.zy:p.xy;
    float s=mesa?min(.63,4.64/max(6.,size)):1./(min(1.6,size*.38)+.28);
    vec3 v=p*s;
    float layer=fbm(v.xz*.59);
    float broad=fbm(v.xz*.75+v.y*vec2(.77,.28));
    float split=n2(vec2((v.x-v.z)*3.,v.y*.236));
    float y=v.y*.86+layer*.52+.143*n3(v*1.94);
    float erosion=fbm(q*s*vec2(2.2,.75)+.67*split);
    float patina=fbm(vec2(y*3.7,(v.z+v.x)*.253));
    float tint=floor((patina*.52+erosion*.25+.23*broad)*6.)/6.;
    float seams=fract(y*.78+.25*patina);
    vec3 shade=mix(vec3(.531,.229,.176),vec3(1.054,.726,.455),tint);
    if(!mesa)shade=mix(vec3(.76,.433,.283),vec3(1.10,.79,.54),tint);
    shade*=.967+.073*smoothstep(.43,.492,erosion);
    shade+=vec3(.11,.071,.036)*smoothstep(.52,.69,split)*smoothstep(.38,.55,broad);
    float banding=1.-smoothstep(.002,.039,seams);
    shade*=1.-banding*.52*(1.-absN.y)*smoothstep(.305,.492,erosion);
    if(mesa){
        // Long ink fissures and a broken light lip carved into a bed of
        // alternating sandstone. Keep the rock stratum independent of the mesh.
        vec2 layers=vec2(q.x*s*1.64,y*.69);
        float eroded=fbm(layers*vec2(3.67,.382)+.28*patina);
        float planes=smoothstep(.571,.606,eroded);
        float cleft=fract(layers.x*.89+.189*eroded+.267*broad+.079*patina);
        float key=smoothstep(.35,.56,split+.17*patina);
        float segment=band(.006,.034,cleft-.17)*key*step(.2,erosion);
        shade*=1.-(.173*planes+.419*segment+.165*band(.008,.064,cleft-.62)*key)*(1.-absN.y);
        float strata=band(.002,.024,seams-.102);
        shade+=vec3(.157,.136,.094)*(strata+.43*step(.62,patina))*(1.-absN.y);
        float hatch=fract(q.x*s*31.+q.y*s*15.3+.44*eroded);
        shade*=1.-.21*(1.-smoothstep(.055,.161,hatch))*smoothstep(.53,.72,erosion)*(1.-smoothstep(115.,201.,d));
    }
    if(d<(mesa?360.:126.)){
        float k=1.-smoothstep(mesa?173.:64.,mesa?360.:126.,d);
        vec2 cell=q*s*vec2(1.58,2.24);
        vec2 c=cracks(cell+.137*vec2(erosion,patina)+.025*fbm(cell*8.71));
        float dw=max(.002,fwidth(c.x)*.68);
        float width=.009+.022*smoothstep(.54,.78,layer);
        float ink=1.-smoothstep(width-dw,width+dw,c.x);
        float rim=(1.-smoothstep(.0,.032+dw,c.x))*step(.0,c.y);
        float erosionMask=smoothstep(.395,.644,erosion)*k;
        shade+=vec3(.216,.169,.097)*rim*erosionMask;
        shade*=1.-ink*.84*erosionMask;
        float brush=fbm(q*s*vec2(16.,39.));
        shade*=1.+(brush-.5)*.17*k;
        shade-=.11*smoothstep(.68,.8,brush)*k;
        if(vTag==4){
            float w=clamp(fwidth(vUv.x),.00041,.047);
            float seam=(1.-smoothstep(0.,w*1.24,vUv.x))*(.5+.4*split);
            float tip=(1.-smoothstep(w*1.24,w*3.,vUv.x))*smoothstep(.19,.57,n.y);
            shade+=vec3(.19,.157,.106)*tip*(.35+.65*erosionMask);
            shade*=1.-seam*.39*vUv.y;
        }
    }
    return shade;
}

vec3 sand(vec3 p,vec3 n,float shade,float dist){
    vec2 q=p.xz;
    float bedrock=vUv.x,soil=vUv.y,dune=vDetail;
    float weather=fbm(q*.018);
    float variation=fbm(q*.087);
    float grain=fbm(q*.915+variation);
    vec2 across=TWIST*q;
    float streak=fbm(across*vec2(.224,1.87)+variation*.94);
    float value=.13*grain+.27*variation+.44*weather+.16*streak;
    vec3 base=mix(vec3(.732,.479,.311),vec3(1.06,.866,.608),smoothstep(.21,.72,value));
    base=mix(base,vec3(.944,.674,.379),.78*dune);
    base=mix(base,vec3(.762,.531,.384),.46*(1.-soil));
    float brush=grain*.4+streak*.6;
    base+=vec3(.076,.072,.053)*(smoothstep(.492,.525,brush)*.62+smoothstep(.644,.69,brush)*.36);
    base-=vec3(.074,.057,.035)*(1.-smoothstep(.268,.375,brush));
    float slope=1.-n.y;
    float rock=smoothstep(.26,.59,bedrock+.069*grain+.2*(variation-.46)+slope*2.18)*(1.-dune*.93);
    float detail=1.-smoothstep(12.,108.,dist);
    if(rock>.005)base=mix(base,sandstone(p,n,9.,dist)*.936,rock);
    float ndl=dot(n,uSun);
    if(detail>.0){
        // Wind-swept capillary ridges, moving wisps of sand and mineral flecks.
        float k=1.-smoothstep(.02,.16,fwidth(across.y));
        vec2 axis=vec2(.39,.92);
        float t=dot(q,axis)*3.98+fbm(q*.71)*1.58+variation*3.7+.12*fbm(q*3.1);
        float crest=sin(t*6.283);
        float rut=(.5*crest+.5);
        float amplitude=(.026+.093*soil+.071*dune)*smoothstep(.22,.72,variation)*k;
        base+=amplitude*(.54*crest-.61*pow(rut,5.));
        float wind=fbm(across*vec2(.64,4.68)+vec2(-.102*uTime,4.3*variation));
        float flow=smoothstep(.593,.835,wind)*detail;
        base+=vec3(.056,.047,.024)*flow;
        float sharp=fbm(q*vec2(31.,42.));
        float dots=n2(q*53.);
        base*=1.+detail*(.129*(sharp-.5)+.046*(dots-.5));
        base-=.20*smoothstep(.73,.84,sharp)*detail;
        base+=.123*smoothstep(.72,.94,dots)*detail*max(0.,ndl);
        // Clusters of embedded gravel with a lit rim. Close objects cast
        // their own geometry shadows in addition to these tiny mineral veins.
        vec2 grit=q*vec2(5.,6.8);
        vec2 uv=fract(grit)-.5;
        float h=hashValue(seed(ivec2(floor(grit))));
        vec2 dv=uv+vec2(fract(h*943.),fract(h*285.))*.47-.235;
        float r=length(dv*vec2(1.14,.763))-.13*h;
        float size=(1.-smoothstep(3.,29.,dist))*smoothstep(.62,.99,h)*(1.-dune*.81);
        base-=vec3(.173,.139,.091)*(1.-smoothstep(-.06,.043,r))*size;
        base+=.201*(1.-smoothstep(-.085,.003,r))*smoothstep(.0,.077,dv.y)*size;
    }
    vec3 sunlit=vec3(1.097,1.052,.994);
    vec3 dark=vec3(.347,.321,.437);
    float luma=.25*max(0.,ndl)+.20*smoothstep(.02,.075,ndl)+.16*smoothstep(.34,.39,ndl)+.14*smoothstep(.51,.548,ndl)+.145*smoothstep(.651,.69,ndl)+.116*smoothstep(.816,.847,ndl)+.067*smoothstep(.966,.993,ndl);
    base*=mix(dark,sunlit,luma*shade)*vColor.r;
    vec3 fromCar=p-uCar;
    float groundRange=dot(fromCar.xz,fromCar.xz);
    if(groundRange<289.){
        vec2 texel=(p.xz-uRootFrame.xz)*uRootFrame.y;
        float contact=textureLod(uRootMap,texel,0.).r*(1.-smoothstep(121.,289.,groundRange));
        base*=1.-vec3(.86,.97,1.)*contact;
    }
    if(dot(fromCar,fromCar)<27.){
        vec3 d=normalize(vec3(uForward.x,0.,uForward.z));
        vec2 planar=vec2(dot(fromCar,cross(vec3(0,1,0),d)),dot(fromCar,d));
        float contact=1.-smoothstep(.12,1.52,length(planar*vec2(.79,.455)));
        float falloff=1.-smoothstep(1.35,2.75,abs(fromCar.y));
        base*=1.-contact*falloff*vec3(.48,.54,.56);
        for(int i=0;i<4;i++){
            vec3 r=p-uWheelPos[i];
            base*=1.-.64*(1.-smoothstep(.06,.63,length(r.xz)))*(1.-smoothstep(.62,1.04,abs(r.y)));
        }
    }
    return base;
}
void main(){
    vec3 n=normalize(vN),toEye=normalize(uEye-vP);
    float d=length(vP-uEye);
    int m=vTag;
    if((m>=22&&m<=30)||m==3){
        // Remove foliage between the lens and the roof when backing under a tree.
        vec3 aim=uCar+vec3(0.,.51,0.)-uEye;
        float reach=length(aim);
        float t=dot(vP-uEye,aim)/max(.0001,reach*reach);
        float gap=length((vP-uEye)-aim*t);
        if(m==3||m==22||m==25){
            if(d<.8||(reach>3.&&t>0.&&t<.72&&gap<.33+1.05*t))discard;
        }else if(d<.37||(reach>3.&&t>0.&&t<.77&&gap<.53+1.57*t))discard;
    }
    if(m!=0&&m!=3&&m!=24&&m!=25&&dot(n,toEye)<0.)n=-n;
    float day=dot(n,uSun);
    float shade=sunshine(vP,n);
    vec3 c=vColor;
    float tag=.53;
    if(m==0){
        c=sand(vP,n,shade,d);tag=.11;
    }else if(m==1||m==4||m==5){
        vec3 tex=m==5?vec3(.925,.702,.515):sandstone(vP,n,vDetail,d);
        vec3 key=mix(vec3(.411,.351,.493),vec3(.606,.528,.61),smoothstep(-.44,-.42,day));
        key+=vec3(.23,.234,.18)*smoothstep(.061,.086,day)+vec3(.176,.162,.135)*smoothstep(.449,.478,day)+.195*smoothstep(.716,.742,day);
        key=mix(vec3(.332,.299,.412),key,shade);
        vec3 ambient=vec3(.082,.063,.076)*(1.-max(day,0.))*(.79-.61*n.y);
        c=c*tex*key+ambient;
        c+=.116*max(0.,n.y)*smoothstep(.62,.94,day)*shade;
        tag=m==1?.37:m==5?.175:.63;
    }else if(m==22){
        c*=.78+.35*smoothstep(.16,.32,abs(day));
        c*=.56+.44*shade;
        c+=vec3(.102,.091,.056)*smoothstep(.49,.88,vUv.y)*shade;
        tag=.148;
    }else if(m==23){
        c*=.79+.18*step(-.12,day)+.22*step(.41,day);
        c*=.71+.29*shade;
        if(vDetail>.022&&d<52.){
            vec2 q=vUv*vec2(19.,1.48);
            q.x+=.94*fbm(q*vec2(.24,.79));
            float grain=fbm(q);
            float lines=n2(q*vec2(2.7,1.82));
            float deep=smoothstep(.53,.65,grain+.31*(lines-.55));
            float split=.73*smoothstep(.61,.69,grain)+.27*step(.653,lines);
            float opacity=(1.-smoothstep(20.,48.,d))*smoothstep(.023,.095,vDetail);
            c=mix(c,c*(1.16-deep*.29-.46*split)+vec3(.114,.08,.056)*step(grain,.31),opacity);
        }
        tag=.32;
    }else if(m==24){
        // A common soft normal on neighbouring leaflets gives coherent
        // ink-and-gouache shadows, even when viewed from underneath.
        float light=day*.57+.43*n.y;
        float leafGroup=n3(vP*vec3(3.61,5.14,3.71));
        float mid=smoothstep(-.28,-.13,light+.37*(leafGroup-.48));
        float sun=smoothstep(.31,.41,light+.34*(leafGroup-.5));
        float fleck=smoothstep(.59,.68,.47*leafGroup+.32*vDetail+.21*vUv.y);
        vec3 leafShadow=vec3(.383,.399,.42);
        c=min(c,vec3(.56,.577,.349));
        c*=mix(leafShadow,vec3(.552,.56,.59),mid)+shade*(.051+.225*sun);
        c+=vec3(.047,.042,.016)*sun*shade;
        c+=vec3(.068,.062,.035)*fleck*(.31+.69*shade);
        c+=vec3(.032,.025,.012)*shade*smoothstep(.68,.82,vUv.y);
        tag=.228;
    }else if(m==25){
        // Light the spray, not every face, to keep distant leaves quiet.
        float light=.64*day+.36*n.y+.19*(vDetail-.5);
        float body=smoothstep(-.16,.04,light);
        float lit=smoothstep(.35,.49,light);
        float tips=smoothstep(.59,.82,vUv.y);
        float face=smoothstep(-.22,.17,vUv.x)*(1.-smoothstep(6.,22.,d));
        c*=vec3(.53,.56,.61)+.16*body+shade*(.14+.21*lit);
        c+=shade*lit*(vec3(.065,.058,.024)+tips*vec3(.079,.073,.039));
        c+=vec3(.031,.036,.019)*face*(.47+.53*shade);
        tag=.223;
    }else if(m==3){
        float sunFace=abs(day);
        c*=.53+.27*step(.235,sunFace)+.294*step(.58,sunFace)+.18*step(.8,sunFace);
        c*=.65+.35*shade;
        c+=.116*step(.78,vUv.y)*vec3(1.,.846,.524);
        c*=1.-.27*band(.014,.062,vUv.x-.5);
        tag=.27;
    }else if(m>=31){
        c*=.47+.26*step(.06,day)+.26*step(.58,day);
        tag=.48;
    }else if(m==29||m==30){
        vec3 signal=mix(vec3(1.,.316,.035),vec3(.126,.852,.664),uVisited);
        if(m==29){
            vec2 f=vUv;
            vec3 cream=vec3(1.,.964,.815);
            vec3 ink=vec3(.133,.113,.126);
            c=signal;
            float tile=mod(floor(f.x*5.)+floor((f.y-.14)*15.),2.);
            if(f.y<.14)c=mix(ink,cream,tile);
            if(f.y>.86)c=ink;
            if(f.y>.90&&f.y<.93)c=cream;
            if(f.y>.16&&f.y<.18)c=ink;
            float chevron=f.y+.16*abs(f.x-.5);
            if(abs(chevron-.51)<.046||abs(chevron-.67)<.046)c=cream;
            if(f.x<.073||f.x>.962||f.y>.978)c=ink;
            c*=.76+.22*shade+.133*smoothstep(.26,.43,day);
        }else c=signal*(1.23+.32*sin(uTime*5.6))+.16;
        tag=.75;
    }else if(m==9){
        c=vColor*1.14;
    }else{
        c*=vec3(.74,.714,.715)+.13*n.y+.219*smoothstep(-.06,.07,day)+.135*max(0.,day);
        c*=.73+.27*shade;
        if(m==8||m==10){
            vec3 r=reflect(-toEye,n);
            c=mix(c,environment(r),m==8?.22:.38);
            c+=.39*pow(max(dot(r,uSun),0.),69.);
        }
    }
    finish(c,n,tag);
}
