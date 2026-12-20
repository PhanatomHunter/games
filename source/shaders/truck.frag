#version 300 es
#include <common>
in float vAO;
in vec3 vLocal;
uniform sampler2D uPaint,uRM;
uniform float uBrake,uCabin,uRpm,uSpeed,uScout;
void main(){
    int mat=vTag%8;
    int group=vTag/8;
    vec3 n=normalize(vN),v=normalize(uEye-vP);
    float facing=max(0.,dot(n,v));
    float edge=1.-facing;
    vec3 reflection=reflect(-v,n);
    float day=dot(n,uSun);
    float lit=sunshine(vP,n);
    float ao=.52+.48*sqrt(vAO);
    float k=day*lit;
    vec3 base=texture(uPaint,vUv).rgb;
    if(uScout>.5&&base.r>base.g*1.3&&base.r>base.b*1.5)base=mix(vec3(.12,.19,.10),vec3(.72,.68,.39),clamp(base.r*1.05,0.,1.));
    vec2 rm=texture(uRM,vUv).rg;
    vec3 env=environment(reflection);
    float rough=rm.x,metal=rm.y;
    float lamp=max(0.,dot(reflection,uSun));
    vec3 c;
    if(mat==1){
        if(uCabin>.5)discard;
        // Deep tinted laminated glass with a reflected horizon and a hard sky band.
        vec3 dark=mix(vec3(.10,.135,.159),vec3(.191,.215,.247),ao);
        float high=smoothstep(.34,.57,reflection.y);
        float stripe=smoothstep(.90,.93,sin(dot(reflection,vec3(2.3,8.,1.6))));
        float reflectionBand=smoothstep(.28,.46,abs(reflection.x)*.48+reflection.z*.46);
        c=dark*(.69+.19*n.y)+env*vec3(.271,.268,.214)*(.37+high*.84+.72*edge);
        float glint=dot(reflection,vec3(.97,.14,-.43));
        c+=.057*stripe+.045*smoothstep(.48,.53,edge)+.58*pow(lamp,94.)*(.11+.89*lit);
        c+=.084*reflectionBand+.064*band(.025,.04,glint-.43);
        c*=.83+.17*lit;
    }else if(mat>1){
        if(mat==2||mat==3)c=vec3(1.,.445,.064)*(.71+.18*lit+.11*day)+.21*pow(edge,3.);
        else if(mat==4||mat==5)c=mix(vec3(1.,.76,.414),vec3(1.,.982,.849),.52+.48*facing)+.13*pow(lamp,32.);
        else c=mix(vec3(.59,.066,.033),vec3(1.,.176,.042),.18+.82*uBrake)+.078*lit+.16*pow(edge,3.);
        c+=.048*sin(vP.y*265.)+.042*sin((vP.x+vP.z)*211.);
    }else{
        vec3 wrap=vec3(.72,.686,.70)+vec3(.17,.206,.245)*n.y;
        float cel=.069*smoothstep(-.42,-.32,day)+.20*smoothstep(.025,.101,k)+.096*smoothstep(.52,.596,k)+.056*smoothstep(.87,.935,k);
        vec3 direct=vec3(1.06,1.015,.924)*(.18*max(k,0.)+cel);
        c=base*(wrap+direct)*(.826+.174*lit);
        vec3 bounce=vec3(.14,.088,.046)*max(0.,.27-n.y);
        c+=bounce*(.55+.45*lit);
        float fresnel=pow(edge,3.);
        float gloss=1.-rough;
        float coat=.025+.18*metal+.074*gloss;
        float spec=pow(lamp,mix(16.,224.,gloss*gloss));
        float glint=.235*smoothstep(.51,.67,spec)+spec*.18;
        float stripe=smoothstep(.10,.15,reflection.y)*(1.-smoothstep(.43,.57,reflection.y));
        c=mix(c,env*(.56+.44*lit),coat*(.3+.55*gloss)+.235*fresnel);
        c+=vec3(1.,.94,.78)*(glint*(.31+gloss)*lit+stripe*gloss*.086);
        c+=vec3(.98,.87,.72)*(.13*fresnel+.088*smoothstep(.76,.87,edge))*max(0.,n.y+.24);
        c*=ao;
        if(group>=6)c*=uCabin>.5?1.11:.57;
        if(group==7)c+=vec3(.036,.029,.023);
        if(group==8){
            bool left=vLocal.x>.425;
            vec2 pos=(vLocal.xy-vec2(left?.522:.328,1.707))/.056;
            float a=atan(pos.x,pos.y);
            float reading=(left?uRpm/6400.:uSpeed/130.)*4.83-2.42;
            float r=length(pos);
            c=mix(vec3(.08,.066,.057),vec3(.79,.74,.598),step(.74,r)*step(.86,fract(a*3.7)));
            if(abs(a-reading)<.079&&r<.84)c=vec3(1.,.213,.051);
        }
        if(group>0&&group<5){
            // Dust and molded rubber details belong to the spinning wheel, not
            // world space. Even an untextured dark tire now has motion cues.
            vec3 hub=vec3((group==1||group==3)?1.06:-1.06,.59,group<3?1.38:-1.62);
            vec3 local=vLocal-hub;
            float dust=.055+.067*fbm(local.yz*8.);
            if(max(base.r,max(base.g,base.b))<.24&&rough>.48){
                float a=atan(local.z,local.y),r=length(local.yz);
                float phase=a*27.+local.x*19.;
                float aa=max(.025,fwidth(phase)*1.5);
                float ribs=1.-smoothstep(.08,.08+aa,abs(sin(phase)));
                float tread=smoothstep(.48,.56,r);
                c*=1.-.25*ribs*tread;
                float arc=1.-smoothstep(.045,.045+max(.015,fwidth(a)),abs(a-.37));
                float sidewall=smoothstep(.36,.40,r)*(1.-smoothstep(.47,.50,r));
                c+=vec3(.085,.078,.063)*arc*sidewall;
            }
            c+=vec3(.536,.374,.22)*dust*(.4+.6*lit);
        }
        c*=1.-.22*smoothstep(.86,.99,edge);
    }
    finish(c,n,1.);
}
