#pragma once
#include "mesh.hpp"

namespace model {
constexpr float CloudTile=13440;
void cloudLobe(Rng& rng,V2 anchor,V3 centre,V3 size,float base,float rise,float key){
    // Small, distorted ellipsoids form the cauliflower edges of each cloud.
    // Their lower halves flatten inside a common convective base.
    const int rings=6,sides=10;
    float start=rng(0,TAU);
    for(int j=0;j<=rings;++j){
        float t=-.5f*PI+j*PI/rings;
        for(int i=0;i<sides;++i){
            float a=start+(i+.28f*(j%2))*TAU/sides;
            V3 d(cos(a)*cos(t),sin(t),sin(a)*cos(t));
            V3 local=d*size*((j==0||j==rings)?1.f:rng(.926f,1.097f));
            V3 p=centre+local;
            if(p.y<base)p.y=base+(p.y-base)*.28f;
            float keyHeight=sat((p.y-base)/rise);
            V3 normal=unit(V3(d.x/size.x,d.y/size.y,d.z/size.z));
            V3 c(255*keyHeight,255*key,238);
            int v=vertex(p,normal,c,0,anchor,0);
            if(j){
                int b=i?v-1:v+sides-1;
                if(j!=1)triangle(v-sides,b-sides,b);
                if(j!=rings)triangle(b,v,v-sides);
            }
        }
    }
}
void cloudField(){
    begin();
    constexpr int columns=12;
    for(int i=0;i<columns;++i)for(int j=0;j<columns;++j){
        Rng rng(14762153+i*818193+j*65139);
        if(rng.f()<.21f)continue;
        V2 anchor=V2(i+rng(.05f,.97f),j+rng(.09f,.92f))*(CloudTile/columns);
        float base=rng(390,594),span=rng(205,493),rise=span*rng(.32f,.74f);
        V2 d=rng.direction();
        int n=4+int(rng.f()*4);
        for(int k=0;k<n;++k){
            float u=2.f*k/(n-1)-1;
            V2 offset=d*(u*span)+d.perp()*rng(-.31f,.29f)*span;
            float top=(1-.73f*abs(u))*rng(.54f,1.19f);
            V3 p(anchor+offset,base+rise*top*.36f);
            V3 s(span*rng(.24f,.54f),rise*top*.74f,span*rng(.31f,.66f));
            float key=rng(.6f,.98f);
            cloudLobe(rng,anchor,p,s,base,rise,key);
            for(int m=0;m<3;++m){
                V2 q=rng.direction();
                V3 lift(q*rng(.56f,1.03f),rng(-.31f,.81f));
                V3 side=p+lift*s;
                float r=rng(.28f,.58f);
                cloudLobe(rng,anchor,side,s*V3(r,rng(.37f,.66f),r),base,rise,key);
            }
        }
    }
}
}
EXPOSE(buildClouds) int buildClouds(){model::cloudField();return model::ni;}
