#pragma once
#include "terrain.hpp"

namespace sim {
// Distinct contact models: a compliant height envelope for stones low enough
// to roll over, the actual chipped triangle surfaces of rocks and cliffs,
// and a narrow trunk for a tree. No simulation data comes from the render LOD.
struct Collider {
    V2 p,axis;float r,y,top,aspect;
    int first=0,count=0;
    bool overhang=false;
};
constexpr int MaxFacets=120000;
struct Facet{
    V3 a,b,c,lo,hi;
    bool touches(V3 p,float r)const{
        return p.x+r>lo.x&&p.z+r>lo.z&&p.y+r>lo.y&&
               p.x-r<hi.x&&p.z-r<hi.z&&p.y-r<hi.y;
    }
    V3 nearest(V3 p)const{
        V3 ab=b-a,ac=c-a,ap=p-a;
        float d1=dot(ab,ap),d2=dot(ac,ap);
        if(d1<=0&&d2<=0)return a;
        V3 bp=p-b;
        float d3=dot(ab,bp),d4=dot(ac,bp);
        if(d3>=0&&d4<=d3)return b;
        float vc=d1*d4-d3*d2;
        if(vc<=0&&d1>=0&&d3<=0)return a+ab*(d1/(d1-d3));
        V3 cp=p-c;
        float d5=dot(ab,cp),d6=dot(ac,cp);
        if(d6>=0&&d5<=d6)return c;
        float vb=d5*d2-d1*d6;
        if(vb<=0&&d2>=0&&d6<=0)return a+ac*(d2/(d2-d6));
        float va=d3*d6-d5*d4;
        if(va<=0&&d4>=d3&&d5>=d6)return b+(c-b)*((d4-d3)/(d4-d3+d5-d6));
        return a+(ab*vb+ac*vc)/(va+vb+vc);
    }
    float height(V2 x,float floor)const{
        if(x.x<lo.x||x.x>hi.x||x.z<lo.z||x.z>hi.z||hi.y<floor)return floor;
        V2 i=(b-a).xz(),j=(c-a).xz(),k=x-a.xz();
        float d=dot(i,j.perp());
        if(abs(d)<.00001f)return floor;
        float u=dot(k,j.perp())/d,v=dot(i,k.perp())/d;
        if(u>=0&&v>=0&&u+v<=1)return max(floor,a.y+u*(b.y-a.y)+v*(c.y-a.y));
        return floor;
    }
};
Facet facets[MaxFacets];int facetCount=0;
Collider obstacles[2048],stones[256];int obstacleCount,stoneCount;
inline void obstacle(V2 p,V2 axis,float r,float base,float top,float aspect,int first=0,int count=0){
    if(obstacleCount<2048)obstacles[obstacleCount++]={p,axis,r,base,top,aspect,first,count};
}
inline void stonesNear(V2 pos);
inline float wheelGround(V2 p){
    float crown=0;
    for(int j=0;j<stoneCount;j++){
        const auto& b=stones[j];V2 d=p-b.p;
        if(abs(d.x)>b.r+.28f||abs(d.z)>b.r+.28f)continue;
        float r=sqrt(sq(dot(d,b.axis))+sq(dot(d,b.axis.perp())/b.aspect));
        // Overlapping rocks share one bed. The tyre rests on the highest
        // contact, with a little give in the tread over loose gravel.
        float give=min(.045f,b.top*.24f)*(1-.55f*smooth(.25f,.41f,b.top));
        crown=max(crown,smooth(b.r+.28f,b.r*.24f,r)*(b.top-give));
    }
    return land::height(p)+crown;
}
inline V3 wheelNormal(V2 p,float r=.42f){
    return unit(V3(wheelGround(p-V2(r,0))-wheelGround(p+V2(r,0)),2*r,wheelGround(p-V2(0,r))-wheelGround(p+V2(0,r))));
}
inline float cameraHeight(V2 p){
    float h=land::height(p);
    const float limit=h+6.4f;
    for(int i=0;i<obstacleCount;i++){
        const auto &o=obstacles[i];V2 d=p-o.p;
        if(dot(d,d)>sq(o.r+.24f)||o.top<=h)continue;
        if(!o.count){
            if(sq(dot(d,o.axis))+sq(dot(d,o.axis.perp())/o.aspect)<sq(o.r+.24f))h=max(h,o.top);
        }else{
            for(int j=o.first;j<o.first+o.count;j++){
                const auto &tri=facets[j];
                if(o.overhang&&tri.lo.y>limit)continue;
                float y=tri.height(p,h);
                if(!o.overhang||y<limit)h=y;
            }
        }
    }
    return h;
}
}
