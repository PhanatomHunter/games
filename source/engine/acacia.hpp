#pragma once
#include "mesh.hpp"

namespace model {
constexpr int Wood=23,Crown=24;
namespace acacia {
// Smoothly sweep fluted sections along a bent, tapering limb. Parallel
// transport prevents the bark grain from flipping when a branch turns up.
struct Joint {V3 p;float r;};
template<int N>
void limb(const Joint (&j)[N],V3 bark,int sides,int subdivisions,float seed){
    V3 centre=j[0].p,dir=unit(j[1].p-centre);
    V3 u=unit(cross(dir,abs(dir.z)>.81f?X:Z));
    float length=0;
    u32 last=nv;
    for(int k=0;k<=(N-1)*subdivisions;k++){
        int i=k/subdivisions;
        if(i==N-1)--i;
        const Joint &a=j[i],&b=j[i+1];
        V3 h0=i?(b.p-j[i-1].p)*.435f:b.p-a.p;
        V3 h1=i<N-2?(j[i+2].p-a.p)*.435f:b.p-a.p;
        float t=float(k-i*subdivisions)/subdivisions,t2=t*t;
        V3 p=mix(a.p,b.p,t2*(3-2*t))+h0*(t*sq(1-t))+h1*(t2*(t-1));
        V3 tangent=unit((b.p-a.p)*(6*t*(1-t))+h0*(1-4*t+3*t2)+h1*(3*t2-2*t));
        length+=len(centre-p);
        centre=p;
        u=unit(u-tangent*dot(tangent,u));
        V3 v=cross(tangent,u);
        float radius=mix(a.r,b.r,t);
        float twist=.53f*length+seed;
        u32 ring=nv;
        for(int l=0;l<=sides;l++){
            float angle=TAU*l/sides;
            float phi=angle+twist;
            V3 n=u*cos(phi)+v*sin(phi);
            float furrow=.71f*sin(angle*3+length*1.14f+seed)+.29f*sin(angle*5-length*2.2f);
            V3 colour=bark*(.91f+furrow*.126f+cos(angle+seed)*.089f);
            vertex(p+n*(radius*(1+furrow*.133f)),n,colour,Wood,
                   {angle*j[0].r,seed+length},radius);
            if(k&&l){
                triangle(last+l-1,last+l,ring+l);
                triangle(last+l-1,ring+l,ring+l-1);
            }
        }
        last=ring;
    }
    for(int i=2;i<sides;i++)triangle(last,last+i-1,last+i);
}

// One twig supports several pairs of rounded leaflets. Grouping their
// normals creates an illustrated patch of light rather than sparkling pixels.
void leaflet(V3 a,V3 stem,V3 axis,V3 n,V3 c,float tint){
    u32 o=nv;
    V3 tip=a+stem;
    vertex(a,n,c*.76f,Crown,{0,0},tint);
    vertex(a+stem*.42f+axis,n,c*.93f,Crown,{1,.42f},tint);
    vertex(a+stem*.45f-axis,n,c,Crown,{-1,.45f},tint);
    vertex(tip+axis*.55f,n,c*1.14f,Crown,{.55f,1},tint);
    vertex(tip-axis*.57f,n,c*1.06f,Crown,{-.57f,1},tint);
    triangle(o,o+1,o+2);triangle(o+1,o+3,o+2);triangle(o+2,o+3,o+4);
}
// At range, a spray becomes a softly lobed solid, keeping its extents,
// direction and hue. The same end points feed all levels of detail.
void tuft(Rng &rng,V3 centre,V3 scale,V3 normal,V3 c,int sides,float tone){
    u32 first=nv;
    vertex(centre+Y*scale.y,unit(normal+Y),c*1.19f,Crown,{0,.96f},tone);
    vertex(centre-Y*(scale.y*.88f),unit(normal-Y),c*.74f,Crown,{0,0},tone);
    float az=rng(0,TAU);
    for(int k=0;k<sides;k++){
        float a=az+TAU*k/sides;
        V3 d(cos(a),rng(-.37f,.41f),sin(a));
        vertex(centre+d*scale*rng(.81f,1.23f),unit(d+normal*.82f),c*rng(.84f,1.07f),Crown,{0,.56f},tone);
    }
    for(int i=0;i<sides;i++){
        int a=first+2+i,b=first+2+(i+1)%sides;
        triangle(first,b,a);triangle(first+1,a,b);
    }
}
void spray(Rng &rng,V3 center,V3 spread,V3 colour,int lod,V3 bark){
    float tone=rng.f();
    V3 pivot=center-Y*(.27f*spread.y);
    if(lod==2){
        tuft(rng,center,spread*1.24f,Y*.36f,colour,6,tone);
        return;
    }
    float phase=rng(0,TAU);
    for(int i=0;i<12;i++){
        Rng r(rng.bits()|1u);
        float angle=phase+i*2.39996f+r(-.28f,.28f);
        V2 d(cos(angle),sin(angle));
        float h=.92f-i*.127f;
        V3 n(d*sqrt(1-h*h),h);
        V3 base=center+n*spread*r(.48f,.92f);
        V3 tint=colour*r(.89f,1.13f)*(.93f+.19f*h);
        if(lod==1){
            if(i<10)tuft(r,base,V3(.52f,.64f,.53f)*spread,n,tint,5,tone);
            continue;
        }
        V3 joint=mix(pivot,base,.54f)+V3(d.perp()*r(-.075f,.099f),-.058f);
        rod(pivot,joint,.0126f,bark,Wood,.009f,3);
        rod(joint,base,.0096f,bark,Wood,.0045f,3);
        for(int sprig=0;sprig<5;sprig++){
            float a=angle-2.4f+sprig*1.24f;
            V2 radial(cos(a),sin(a));
            V3 f=unit(V3(radial,r(-.83f,1.31f))+n*.61f);
            V3 across=unit(cross(f,abs(f.y)>.92f?Z:Y));
            V3 start=sprig==0?mix(joint,base,.36f):base;
            float size=.54f+.63f*spread.x;
            V3 stem=f*(r(.226f,.412f)*size),end=start+stem;
            V3 normal=unit(n*.79f+f*.49f+Y*.36f);
            // Slender rachis ties the compound leaves to their branch.
            V3 side=across*.007f;
            face(start-side,start+side,end,bark*1.36f,Wood);
            V3 brush=tint*r(.86f,1.18f);
            for(int j=0;j<7;j++){
                float sign=j%2?1.f:-1.f;
                float t=.05f+j*.141f;
                V3 root=start+stem*t;
                V3 blade=unit(across*sign*(j==6?.19f:.98f)+Y*r(-.82f,.69f)+f*(.48f+.81f*t));
                V3 tangent=unit(cross(blade,normal+Y*.21f));
                float len=r(.114f,.226f)*size;
                V3 leafTint=brush*r(.9f,1.12f);
                leaflet(root,blade*len,tangent*len*r(.243f,.385f),unit(normal+blade*.27f),leafTint,tone);
            }
        }
    }
}
void tree(Rng &rng,int lod,int variety){
    // Different habits share the same roots. The flat crown, scrubby
    // mesquite and wind-swept specimens each have distinct forks.
    const bool flat=(variety%2)==0,old=variety>=2;
    float lean=old?.51f:.29f;
    const V3 wood=old?rgb(0x84654a):rgb(0x735744);
    const V3 greens[]={rgb(0x626e43),rgb(0x747649),rgb(0x737347),rgb(0x616a41)};
    const V3 green=greens[variety];
    Joint trunk[]={
        {{-.03f,-.49f,.03f},.382f},
        {{.02f,.061f,-.01f},.341f},
        {{-.055f,.33f,-.037f},.252f},
        {{-.152f,.77f,.051f},.218f},
        {{-.074f,1.13f,.026f},.236f},
        {{lean*.68f,1.47f,-.08f},.175f},
        {{lean,1.84f,.036f},.146f},
        {{lean*.8f,2.225f,.16f},.116f}
    };
    if(variety==1||variety==2)for(auto &a:trunk){
        a.p.x=-a.p.x;a.p.y*=variety==2?.91f:.84f;
        a.p.z+=.17f*a.p.x;
    }
    limb(trunk,wood,lod==0?15:lod==1?8:5,lod==0?3:1,.914f);
    Rng roots(rng.bits()|1u);
    if(!lod)for(int k=0;k<7;k++){
        float a=k*2.399963f;V2 d(cos(a),sin(a));
        float span=roots(.55f,1.27f);
        V2 curl=d.perp()*roots(-.21f,.23f);
        Joint root[]={
            {mix(trunk[2].p,trunk[3].p,roots(.09f,.91f)),roots(.087f,.176f)},
            {V3(d*.218f,.264f),.154f},
            {V3(d*(span*.55f)+curl,.088f),.087f},
            {V3(d*(span*.79f)+curl*1.39f,-.119f),.054f},
            {V3(d*span+curl*.93f,-.683f),.016f}
        };
        limb(root,wood*.84f,6,2,a);
    }
    float turning=rng(0,TAU);
    int arms=variety==1?5:6;
    for(int k=0;k<arms;k++){
        Rng g(rng.bits()|1u);
        float az=turning+k*2.399963f+g(-.31f,.31f);
        V2 dir(cos(az),sin(az)),side=dir.perp();
        int start=k<2?k+3:k<4?k+3:7;
        V3 a=trunk[start].p;
        bool leader=k==arms-1;
        float width=flat?g(1.94f,2.72f):g(1.42f,2.29f);
        width*=leader?.31f:(1-k*.036f);
        V2 offset=dir*width+side*g(-.21f,.18f);
        float high=flat?g(3.06f,3.62f)+.198f*k:g(2.11f,3.16f)+.267f*k;
        if(variety==2){offset.x-=.72f;high*=.93f;}
        if(variety==3){high+=.33f;offset.z+=.36f;}
        if(leader)high=flat?4.44f:4.27f;
        V3 hub=a+V3(offset,high-a.y);
        float twist=g(-.39f,.42f);
        V3 elbow=mix(a,hub,.37f)+V3(side*twist,g(-.16f,.27f));
        V3 crook=mix(a,hub,.73f)+V3(dir*.14f+side*twist*.22f,g(-.31f,.07f));
        const float radius=k<2?.134f:k<4?.117f:.095f;
        Joint main[]={
            {a,radius*1.24f},
            {mix(a,elbow,.41f)+Y*g(.017f,.159f),radius},
            {elbow,radius*.86f},
            {mix(elbow,crook,.46f)+V3(side*g(-.16f,.14f),g(-.168f,.081f)),radius*.66f},
            {crook,radius*.53f},
            {hub,radius*.21f}
        };
        if(lod==2){
            Joint branch[]={{a,radius},{elbow,radius*.87f},{crook,.068f},{hub,.033f}};
            limb(branch,wood,3,1,az);
        }else limb(main,wood,lod?5:9,lod?1:3,az);
        Rng dry(g.bits()|1u);
        if(lod==0){
            // Old, snapped branches under the crown break up the clean forks.
            V3 foot=main[2].p,limbEnd=foot+V3((dir*.55f+side*(k%2?.8f:-.8f))*dry(.51f,1.15f),dry(.22f,.98f));
            V3 joint=mix(foot,limbEnd,.59f)-Y*.127f;
            Joint stub[]={{foot,.057f},{joint,.031f},{limbEnd,.009f}};
            limb(stub,wood,5,2,az*.67f);
            rod(joint,mix(joint,limbEnd,.66f)+V3(dir*.31f,.12f),.017f,wood,Wood,.004f,4);
            rod(limbEnd,limbEnd+V3(side*.13f,.24f),.009f,wood,Wood,.003f,3);
        }
        const int shoots=leader?3:4;
        for(int j=0;j<shoots;j++){
            Rng r(g.bits()|1u);
            // Secondary branches radiate from different nodes with smaller
            // shoots breaking off underneath the main horizontal canopy.
            float sign=j==1?-1.f:1.f;
            V2 offset=j==0?dir*r(.10f,.39f):j==3?dir*(-.64f)+side*r(-.5f,.5f):
                      dir*r(-.32f,.28f)+side*(sign*r(.66f,1.16f));
            float up=j==0?r(.13f,.37f):r(-.28f,.25f);
            if(!flat&&j>0)up+=r(-.19f,.31f);
            V3 tip=hub+V3(offset,up),root=j==0?hub:j==3?elbow:crook;
            V3 pivot=tip-Y*.167f;
            V3 node=mix(root,pivot,.41f)+V3(dir*.086f,-.132f);
            Joint stem[]={{root,j==0?.029f:.041f},{node,.025f},
                {mix(node,pivot,.59f)+V3(side*sign*.13f,.033f),.018f},{pivot,.009f}};
            if(lod<2&&j!=0)limb(stem,wood,lod?3:5,lod?1:2,az+j);
            if(lod==2&&j!=0)rod(root,pivot,.047f,wood,Wood,.016f,3);
            float size=r(.79f,1.13f);
            V3 spread=flat?V3(.733f,.414f,.712f):V3(.667f,.608f,.625f);
            V3 col=green*r(.91f,1.14f)*(j==3?.89f:1.f);
            spray(r,tip,spread*size,col,lod,wood);
        }
    }
}
} // namespace acacia
} // namespace model
