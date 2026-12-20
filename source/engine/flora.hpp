#pragma once
#include "acacia.hpp"
#include "sage.hpp"

namespace model {
constexpr int Grass=22;
// Preserve 0 for grass, 1 for the original shrub slot, and 2–5 for trees.
constexpr int extraShrub=6,plantTypes=extraShrub+sage::varieties-1;
struct Instance {float type,x,y,z,size,c,s,hue,width;};
Instance instances[28000];int numPlants;
void plant(int type,V2 p,float scale,Rng& rng){
    if(numPlants>=28000){overflow=3;return;}
    if(type==1){
        // Select the variety without consuming the scatter RNG: all existing
        // roots, grasses and nearby collision geometry keep their positions.
        int variant=hash(rng.s)%sage::varieties;
        if(variant)type=extraShrub+variant-1;
    }
    V2 d=rng.direction();
    instances[numPlants++]={float(type),p.x,land::height(p)-scale*.049f,p.z,scale,d.x,d.z,rng(.78f,1.1f),rng(.74f,1.26f)};
}
// Each blade bends along an arc. Coarser tufts draw a subset of the same
// arcs with wider ribbons so the straw keeps its mass from a moving car.
void grassTuft(Rng& rng,int lod){
    int blades=lod==0?34:lod==1?19:8;
    int segments=lod==0?4:lod==1?2:1;
    for(int j=0;j<blades;j++){
        V2 d=rng.direction();
        float t=sqrt(rng.f()),a=rng(.64f,1.15f);
        V3 root(d*(.275f*t),-.12f),side(d.perp(),0),out(d,0);
        float w=rng(.02f,.046f)*(1+lod*.57f);
        float reach=.153f+.62f*t*rng(.75f,1.16f);
        float high=a*(1.14f-.25f*t);
        float droop=rng(.137f,.38f)*t;
        float twist=rng(-.55f,.55f);
        V3 straw=mix(rgb(0xdabc71),rgb(0xb49353),rng.f());
        V3 foot=mix(rgb(0x654523),straw,.12f);
        V3 n=unit(out+Y*.39f);
        u32 k=nv;
        for(int i=0;i<=segments;i++){
            float u=float(i)/segments;
            float bend=u*(.24f+.76f*u);
            V3 p=root+out*(reach*bend)+side*(twist*reach*u*(1-u))+
                Y*(high*u*(1.59f-.59f*u)-droop*u*u*u);
            V3 crosswise=(side+out*(twist*u))*(w*(1-u*u));
            V3 tint=mix(foot,straw,smooth(.06f,.71f,u));
            tint=mix(tint,chalk,.265f*smooth(.54f,.98f,u));
            if(i==segments){
                vertex(p,n,tint,Grass,{.5f,1});
                triangle(k-2,k-1,k);
            }else{
                vertex(p-crosswise,n,tint*.89f,Grass,{0,bend});
                vertex(p+crosswise,n,tint,Grass,{1,bend});
                if(i){triangle(k-2,k-1,k);triangle(k-1,k+1,k);}
                k+=2;
            }
        }
    }
    if(lod)return;
    // The culm and spike form one tapered tube, with a shared ring at
    // their joint. No zero-width stalks or separate triangles in the wind.
    Rng stalks(731986);
    for(int i=0;i<4;i++){
        V2 d=stalks.direction();
        V3 side(d.perp(),0),out(d,0),n=unit(out+Y*.57f);
        V3 root(d*stalks(.05f,.16f),-.12f);
        float h=stalks(.75f,.965f),r=stalks(.17f,.55f);
        V3 knee=root+Y*(h*.63f)+out*(r*.32f);
        V3 base=root+Y*h+out*r;
        V3 stem=unit(base-knee);
        V3 sep=stem*stalks(.123f,.193f);
        V3 across=unit(cross(stem,side));
        V3 gold=rgb(0xc4974d)*stalks(.85f,1.05f);
        const V3 centres[]={root,knee,base,base+sep*.42f};
        const float radii[]={.019f,.014f,.012f,.022f};
        const float flex[]={0,.37f,.79f,.89f};
        const float tint[]={.48f,.78f,.88f,.98f};
        const V3 ring[]={side,across*.866f-side*.5f,-side*.5f-across*.866f};
        u32 k=nv;
        for(int j=0;j<4;j++){
            for(int v=0;v<3;v++)vertex(centres[j]+ring[v]*radii[j],n,
                gold*(tint[j]+.04f*v),Grass,{.5f,flex[j]});
            if(j)for(int v=0;v<3;v++){
                u32 b=k+v,c=k+(v+1)%3;
                triangle(b-3,c-3,b);triangle(b,c-3,c);
            }
            k+=3;
        }
        vertex(base+sep,n,mix(gold,chalk,.18f),Grass,{.5f,1});
        for(int j=0;j<3;j++)triangle(k-3+j,k-3+(j+1)%3,k);
    }
}
void foliageGeometry(int type,int lod){
    begin();Rng rng(981111+type*12627);
    if(type==0)grassTuft(rng,lod);
    else if(type==1)sage::grow(0,lod);
    else if(type>=extraShrub&&type<plantTypes)sage::grow(type-extraShrub+1,lod);
    else acacia::tree(rng,lod,(type-2)%4);
}
}
EXPOSE(plantTypes) int plantTypes(){return model::plantTypes;}
EXPOSE(plantBuffer) model::Instance* plantBuffer(){return model::instances;}
EXPOSE(plantCount) int plantCount(){return model::numPlants;}
EXPOSE(buildPlant) int buildPlant(int type,int lod){model::foliageGeometry(type,lod);return model::ni;}
