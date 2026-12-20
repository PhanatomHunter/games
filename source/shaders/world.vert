#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aKind;
layout(location=3) in vec4 aColour;
layout(location=4) in vec2 aUv;
layout(location=5) in float aDetail;
layout(location=6) in vec4 aInstance;
layout(location=7) in vec4 aGrow;
layout(location=8) in vec4 aFlight;
uniform mat4 uVP,uModel;
uniform float uTime,uSteer;
uniform vec3 uCar,uForward,uWind;
uniform vec4 uWake[12];
out vec3 vP,vN,vColor;
out vec2 vUv;
out float vDetail;
flat out int vTag;
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
// Compress the whole clump as it passes under the bumper, then leave a
// progressively softer indentation along the vehicle's recent ground path.
vec3 brush(vec3 p,vec3 root,float h){
    vec3 to=root-uCar;
    if(dot(to,to)>676.)return p;
    vec2 dir=normalize(uForward.xz+vec2(.0001,0.));
    vec2 right=vec2(dir.y,-dir.x);
    float lateral=dot(to.xz,right);
    float reach=abs(dot(to.xz,dir));
    float weight=(1.-smoothstep(1.04,1.95,abs(lateral)))*(1.-smoothstep(2.18,3.12,reach));
    weight*=1.-smoothstep(1.54,2.64,abs(to.y));
    for(int i=0;i<12;i++){
        vec2 delta=root.xz-uWake[i].xz;
        float crush=(1.-smoothstep(1.1,3.6,dot(delta,delta)))*uWake[i].w;
        weight=max(crush,weight);
    }
    p.y-=h*.918*weight;
    p.xz+=weight*h*(dir*.51+right*clamp(lateral,-1.,1.)*.48);
    return p;
}
void main(){
    int t=int(aKind+.5);
    vec3 p=aPosition,n=aNormal;
    vColor=aColour.rgb;
    if(t>=31){
        if(t==32){
            // The outer primaries bend behind the shoulder on each upstroke.
            float side=sign(p.x);
            vec2 wrist=vec2(.506*side,.111);
            float s=smoothstep(.28,.91,abs(p.x));
            mat2 hand=rotate(aFlight.x*side*s);
            p.xy=wrist+hand*(p.xy-wrist);
            n.xy=hand*n.xy;
            p.z-=.182*aFlight.z*s;
            vec2 shoulder=vec2(.048*side,.053);
            mat2 stroke=rotate(aGrow.w*side);
            p.xy=shoulder+stroke*(p.xy-shoulder);
            n.xy=stroke*n.xy;
        }else if(t==33){
            p.x*=aFlight.y;
            p.y+=.06*sin(aFlight.w-.39)*max(0.,-p.z-.214);
        }
        mat2 bank=rotate(aGrow.z),pitch=rotate(-aGrow.y),heading=rotate(-aGrow.x);
        p.xy=bank*p.xy;p.yz=pitch*p.yz;p.xz=heading*p.xz;
        n.xy=bank*n.xy;n.yz=pitch*n.yz;n.xz=heading*n.xz;
        p=p*aInstance.w+aInstance.xyz;
    }else if(t>=28){
        // Flexible trail marker. Anchor the hoist edge and let the fly bow.
        vec3 root=uModel[3].xyz;
        if(t==29){
            float phase=3.83*uTime+.57*root.x+.41*root.z+4.2*aUv.y-4.4*aUv.x;
            p.z+=aUv.x*(.217*sin(phase)+.053*cos(phase*2.7))*(.77+.88*uWind.y);
            p.y+=aUv.x*(.048+.07*uWind.y)*sin(phase*.8);
            n=normalize(vec3(.85*aUv.x*cos(phase),-.24*aUv.x*cos(phase),1.));
        }
        // Spring-loaded bases fold out of the way when the truck crosses.
        vec2 dir=normalize(uForward.xz+vec2(.0001,0.));
        vec2 d=root.xz-uCar.xz;
        float fold=(1.-smoothstep(1.48,2.24,abs(dot(d,vec2(dir.y,-dir.x)))))*
                   (1.-smoothstep(2.67,3.81,abs(dot(d,dir))));
        p.y=mix(p.y,min(0.,p.y)+.007*p.y,fold);
        p.x*=1.-.95*fold;
    }else if(t==21){
        vec3 axis=normalize(vec3(0.,.452,-.892));
        vec3 c=vec3(.425,1.665,.306);
        float a=uSteer*6.7;
        mat3 k=mat3(0.,axis.z,-axis.y,-axis.z,0.,axis.x,axis.y,-axis.x,0.);
        mat3 transform=mat3(1.)+k*sin(a)+k*k*(1.-cos(a));
        p=transform*(p-c)+c;
        n=transform*n;
    }else if(t==27){
        mat2 spin=mat2(aGrow.x,aGrow.y,-aGrow.y,aGrow.x);
        p.xy=spin*p.xy;p.zy=spin*p.zy;
        n.xy=spin*n.xy;n.zy=spin*n.zy;
        p=p*aInstance.w+aInstance.xyz;
        vColor*=aGrow.z;
        t=5;
    }else if(t>=22){
        mat2 rot=mat2(aGrow.x,aGrow.y,-aGrow.y,aGrow.x);
        p.xz=rot*p.xz*aGrow.w;
        n.xz=rot*n.xz;
        p=p*aInstance.w+aInstance.xyz;
        vColor*=vec3(aGrow.z,.8+.20*aGrow.z,1.07-.12*aGrow.z);
        float phase=p.x*.47+p.z*.94;
        float gust=sin(1.98*uTime+phase)+.59*sin(3.66*uTime+.34*phase);
        if(t==22||t==25||t==26){
            p=brush(p,aInstance.xyz,max(0.,p.y-aInstance.y));
        }
        float front=.62+.38*sin(dot(p.xz,vec2(.42,.133))-uTime*3.31);
        vec2 bend=uWind.xz*(.003+.011*front+.003*gust);
        if(t==22){
            // Suppress subpixel shimmer from distant grass tips. Use the
            // same root distance for every vertex and for the shadow pass.
            float farGrass=smoothstep(9.,52.,distance(aInstance.xz,uCar.xz));
            float motion=aUv.y*mix(smoothstep(.0,.58,aInstance.w)*.36+.64,.12,farGrass);
            p.xz+=(vec2(.032,.02)*gust+bend)*motion;
            p.y-=max(0.,length(bend)-.042)*motion*.62;
        }
        if(t==23||t==24){
            // Rooted bend shared by trunk, twigs and foliage. Only the ends
            // of the leaflets flutter rapidly above this larger movement.
            float flex=smoothstep(.62,4.7,aPosition.y+.26*length(aPosition.xz));
            p.xz+=flex*(vec2(.016,.013)*gust+bend*1.15);
            if(t==24){
                float wave=sin(6.37*uTime+p.z*4.61+2.77*p.x+4.12*aDetail);
                p.y+=wave*(.012+.026*uWind.y)*aUv.y;
                p.xz+=bend*(.16*wave*aUv.y);
            }
        }
        if(t==25||t==26){
            // Both sides of every branch joint follow the same arc. The
            // taper pins the woody base while the leaf tips flutter.
            float h=max(0.,aPosition.y);
            float flex=smoothstep(.04,1.28,h+.095*length(aPosition.xz));
            float size=aInstance.w;
            p.xz+=(vec2(.019,.014)*gust+bend*.79)*flex*size;
            if(t==25){
                float wave=sin(5.81*uTime+dot(p.xz,vec2(2.01,3.76))+aDetail*6.28);
                p.y+=wave*(.009+.018*uWind.y)*flex*size*aUv.y;
                p.xz+=wave*.17*bend*flex*size*aUv.y;
                vColor=aColour.rgb*mix(vec3(.92,.96,.98),vec3(1.1,1.03,.94),smoothstep(.78,1.10,aGrow.z));
            }else t=23;
        }
    }else if(t==3){
        p=brush(p,p,.49*aUv.y);
        p.xz+=vec2(.019,.012)*aUv.y*sin(2.54*uTime+p.x*.52+1.24*p.z);
    }else if(t==6){
        mat2 m=rotate(uTime*22.);p.xz=m*(p.xz+vec2(0,.32))-vec2(0,.32);n.xz=m*n.xz;
    }else if(t==7){
        mat2 m=rotate(uTime*51.);p.yz=m*(p.yz-vec2(1.1,-7.32))+vec2(1.1,-7.32);n.yz=m*n.yz;
    }
    vP=(uModel*vec4(p,1)).xyz;
    vN=mat3(uModel)*n;
    vUv=aUv;vDetail=aDetail;vTag=t;
    gl_Position=uVP*vec4(vP,1);
}
