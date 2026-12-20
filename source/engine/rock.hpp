#pragma once
#include "mesh.hpp"
namespace model {
using namespace land;
struct Rock{V2 p; float r,h;u32 seed;};
struct Cut {V3 n;float d;};
// Intersect half spaces to chip an irregular block of stone. Flat polygons
// survive tessellation. The face-edge distance is passed to the ink shader.
void boulder(Rock rock,V2 axis,float aspect,V3 p){
    Rng rng(rock.seed);
    float r=rock.r,h=rock.h;
    Cut plane[27]={{X,1},{-X,1},{Y,1},{-Y,1.22f},{Z,1},{-Z,1}};
    int count=6;
    for(int i=0;i<7;i++){
        float a=TAU*(i+.1f+rng(-.14f,.14f))/7;
        V3 n(cos(a),rng(-.105f,.32f),sin(a));
        plane[count++]={unit(n),rng(.83f,1.085f)};
        n.y=rng(.72f,1.95f);
        plane[count++]={unit(n),rng(.86f,1.14f)};
    }
    for(int i=0;i<4;i++)plane[count++]={unit(V3(rng.direction(),rng(-.77f,.67f))),rng(.86f,1.01f)};
    float lean=rng(-.32f,.32f),skew=rng(-.26f,.36f);
    V3 tangent(axis,0),other(axis.perp(),0);
    V3 base=mix(rgb(0xf6d5b6),rgb(0xd49c86),rng.f());
    auto object=[&](V3 v){
        float bottom=min(0,v.y+.09f)*max(0,r*.8f-h);
        return p+tangent*((v.x+lean*v.y)*r)+other*(v.z*r*aspect)+Y*((v.y+skew*v.z)*h+bottom);
    };
    for(int i=0;i<count;i++){
        V3 n=plane[i].n,centre=n*plane[i].d;
        V3 a=unit(cross(n,abs(n.y)<.6f?Y:X))*2.6f,b=cross(n,a);
        V3 face[40]={centre-a-b,centre+a-b,centre+a+b,centre-a+b},aux[40];
        int num=4;
        for(int j=0;j<count&&num>=3;j++){
            if(j==i)continue;
            int next=0;
            for(int k=0;k<num;k++){
                V3 u=face[k],v=face[(k+1)%num];
                float l=dot(plane[j].n,u)-plane[j].d,q=dot(plane[j].n,v)-plane[j].d;
                if(l<=0)aux[next++]=u;
                if((l<0&&q>0)||(q<0&&l>0))aux[next++]=mix(u,v,l/(l-q));
            }
            for(int k=0;k<next;k++)face[k]=aux[k];
            num=next;
        }
        if(num<3)continue;
        V3 mid={};
        for(int j=0;j<num;j++){face[j]=object(face[j]);mid+=face[j];}
        mid=mid/num;
        V3 normal=unit(cross(object(a)-p,object(b)-p));
        if(dot(mid-p,normal)<0)normal=-normal;
        V3 color=base*rng(.93f,1.061f);
        float factor=rng(.2f,.95f);
        for(int j=0;j<num;j++){
            V3 s=face[j],t=face[(j+1)%num];
            float edge=len(cross(mid-s,unit(t-s)));
            auto emit=[&](V3 v,float e){
                float high=sat((v.y-p.y)/h);
                vertex(v,normal,color*(.751f+.249f*smooth(-.18f,.49f,high)),Boulder,{e,factor},r);
            };
            int v=nv;emit(s,0);emit(t,0);emit(mid,edge);triangle(v,v+1,v+2);
        }
    }
}
inline float signedRoot(float x){return sign(x)*sqrt(abs(x));}
void outcrop(Rock rock,int lod,float erosion=0){
    V2 p=rock.p;float r=rock.r,h=rock.h;
    Rng rng(rock.seed);V3 base=point(p);
    bool mesa=h>5.f;
    int sides=mesa?15+int(rng.f()*9):r>1.3f?9:6;
    if(lod>3)sides=lod>4?7:11;
    float angle=rng(0,TAU);
    V2 d(cos(angle),sin(angle));V2 side=d.perp();
    V3 color=mix(rgb(0xd5c1b9),rgb(0xffe5cb),rng.f());
    if(!mesa)color*=rng(.85f,1.14f);
    float aspect=rng(.66f,1),slope=rng(-.21f,.21f),slant=rng(-.17f,.17f);
    V2 circle[25];V3 last[25],current[25];
    float crown[25];
    for(int k=0;k<sides;k++){
        float a=(k+rng(-.24f,.24f))*TAU/sides;
        float x=cos(a),z=sin(a),q=rng(.72f,1.07f);
        circle[k]=(d*(mix(x,signedRoot(x),.60f)*aspect)+side*mix(z,signedRoot(z),.58f))*q;
        crown[k]=rng(-.038f,.027f)+circle[k].x*slope*(mesa?.18f:1.f);
    }
    constexpr float H[]={-.4f,.028f,.21f,.31f,.34f,.41f,.68f,.75f,.80f,.82f,.953f,1.f};
    constexpr float R[]={1.22f,1.17f,.89f,.864f,.735f,.718f,.68f,.67f,.688f,.728f,.697f,.535f};
    constexpr float A[]={-.42f,.29f,.79f,1};
    constexpr float B[]={1.07f,1,.83f,.57f};
    int levels=mesa?12:4;
    for(int j=0;j<levels;j++){
        if(lod>=4&&mesa&&j!=0&&j!=1&&j!=2&&j!=3&&j!=5&&j!=7&&j!=10&&j!=11)continue;
        float t=mesa?H[j]:A[j],rad=mesa?R[j]:B[j];
        if(mesa&&j>0&&j<levels-1)t+=sin(t*4.86f+angle)*(.061f*smooth(.0f,.17f,t)*smooth(1.f,.75f,t));
        float bias=rng(.95f,1.025f),tone=(j<=1?.74f:j==levels-1?1.15f:j==4?.81f:j==9?.865f:1.f)*bias;
        for(int k=0;k<sides;k++){
            float f=rad*rng(mesa?.964f:.86f,mesa?1.024f:1.09f);
            float lip=erosion*(1-smooth(.04f,.76f,t));
            float fan=.67f+.29f*sin(k*3.73f+angle)+.28f*circle[k].z;
            f+=lip*fan;
            V2 xy=(circle[k]*f+d*(slant*t))*r;
            float high=h*(t+crown[k]*max(.28f,t)+rng(-.01f,.01f));
            if(erosion>0){
                high+=h*erosion*(circle[k].x*.111f*max(.05f,t)+.038f*sin(k*2.62f+angle));
                if(j==1)high=min(high,mix(high,height(p+xy)-base.y-r*.077f,sat(erosion*2)));
            }
            if(j==0)high=min(-max(h*.42f,r*.88f),height(p+xy)-base.y-r*.38f);
            current[k]=base+V3(xy,high);
        }
        if(j>0)for(int k=0;k<sides;k++){
            int next=(k+1)%sides;
            V3 c=color*tone*rng(.886f,1.064f);
            quad(last[k],last[next],current[next],current[k],c,Stone,r);
        }
        for(int k=0;k<sides;k++)last[k]=current[k];
    }
    V3 apex=base+Y*(h*1.014f)+V3(d*slant*r,0);
    for(int k=0;k<sides;k++)face(apex,last[k],last[(k+1)%sides],color*1.13f,Stone,r);
}
inline void chip(Rng &rng,V3 p,float r){
    V2 d=rng.direction();V3 x(d*r,0),z(d.perp()*r*rng(.42f,.94f),0);
    V3 bottom=p-Y*(r*.43f);
    V3 top=p+Y*(r*rng(.34f,1.06f))+x*rng(-.32f,.35f);
    V3 col=mix(rgb(0x998374),rgb(0xfff5dc),rng.f());
    V3 foot[5],cap[5];float f=rng(.31f,.77f);
    for(int i=0;i<5;i++){
        float a=i*1.25664f+rng(-.18f,.17f);
        V3 vector=x*cos(a)+z*sin(a);
        foot[i]=bottom+vector*rng(.96f,1.37f);
        cap[i]=top+vector*f+Y*r*rng(-.21f,.045f);
    }
    for(int i=0;i<5;i++){
        int j=(i+1)%5;
        quad(foot[i],foot[j],cap[j],cap[i],col,Chip);
    }
    quad(cap[0],cap[1],cap[2],cap[3],col*1.15f,Chip);
    face(cap[0],cap[3],cap[4],col*1.11f,Chip);
}
void shrub(Rng &rng,V3 p,float h,bool agave){
    int blades=(agave?18:11)+int(h*8);
    V3 c=agave?mix(rgb(0x949050),rgb(0x778045),rng.f()):mix(rgb(0xc09850),rgb(0xe7b968),rng.f());
    for(int i=0;i<blades;i++){
        float a=i*2.39996f+rng(-.22f,.22f);
        V2 d(cos(a),sin(a));
        float t=(i+.5f)/blades;
        V3 root=p+V3(d*(h*t*.24f),-h*.12f);
        V3 end=root+V3(d*(t*rng(.74f,1.2f)*h),h*(1.15f-.76f*t)*rng(.72f,1.23f));
        V3 w(d.perp()*h*(agave?.105f:.041f)*rng(.63f,1.35f),0);
        V3 mid=mix(root,end,.44f)+Y*(h*t*.175f);
        V3 n=unit(V3(d,.348f)),edge=unit(w)*.69f;
        V3 tone=c*rng(.76f,1.17f);
        int k=nv;
        for(int j=-1;j<=1;j+=2){
            V3 m=unit(n+edge*j);
            V3 tint=tone*(j<0?.94f:1.07f);
            float side=j<0?0:1;
            vertex(root-w*(.43f*j),m,tint*.52f,Leaf,{side,0});
            vertex(root,m,tint*.62f,Leaf,{.5f,0});
            vertex(mid+n*(len(w)*.45f),m,tint,Leaf,{.5f,.5f});
            vertex(mid-w*j,m,tint,Leaf,{side,.5f});
            vertex(end,m,mix(tint,chalk,.26f),Leaf,{.5f,1});
            triangle(k,k+1,k+2);triangle(k,k+2,k+3);triangle(k+3,k+2,k+4);k+=5;
        }
    }
}
void cactus(Rng &rng,V3 p,float h){
    float w=h*.063f;
    V3 c=mix(rgb(0x647448),rgb(0x7b864d),rng.f());
    rod(p-Y*.15f,p+Y*h,w,c,Paint,w*.79f,9);rod(p+Y*h,p+Y*(h+w*.77f),w*.79f,c,Paint,.001f,9);
    V2 d=rng.direction();
    for(int i=0;i<2;i++){
        float y=rng(.26f,.67f);
        V3 a=p+Y*(h*y),b=a+V3(d*(w*rng(2,3.4f)*(i?-1.f:1.f)),w*.52f);
        V3 e=b+V3(d*(w*(i?-.66f:.66f)),w*1.18f),top=e+Y*rng(.13f,.29f)*h;
        rod(a,b,w*.64f,c);rod(b-Y*(w*.32f),e,w*.66f,c);rod(e-Y*(w*.25f),top,w*.66f,c,Paint,w*.52f);
        rod(top,top+Y*(w*.5f),w*.52f,c,Paint,.001f);
    }
}

} // namespace model
EXPOSE(buildChip) int buildChip(){
    model::begin();
    Rng rng(479264);
    model::chip(rng,{},1.f);
    for(int i=0;i<int(model::nv);i++)model::verts[i].material=27;
    return model::ni;
}
