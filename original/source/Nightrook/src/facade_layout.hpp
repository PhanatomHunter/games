#pragma once
#include "../../Engine/Render/stacked_bays.hpp"

// Parcels inherit a concrete spine, not a common floor grid. All keys use
// absolute storey indices so the courses match at streamed page boundaries.
namespace nightrook {
using namespace gamegpt::bays;
inline float limit(float v,float a,float b){return v<a?a:(v>b?b:v);}
inline float minimum(float a,float b){return a<b?a:b;}
inline float maximum(float a,float b){return a>b?a:b;}
inline float mag(float x){return __builtin_fabsf(x);}
inline Storey shell(u32 x,u32 y,u32 z,u32 seed){
    Storey spine=outline(x,y,z,seed);
    float edge[4];
    for(int side=0;side<4;side++){
        Address root{x,0,z,seed+8372u*side};
        u32 level=y+u32(16*root.rnd(8201));
        // Older vertical wings stay aligned for several levels. Individual
        // rebates sit on them rather than changing the entire tower at once.
        Address wing{x,u32(int(level)>>1),z,root.seed+577u};
        Address apron{x,y,z,root.seed+593u};
        float bias=(wing.rnd(644)-.5f)*2.12f+(apron.rnd(908)-.5f)*.94f;
        float extent=side%2?spine.rx:spine.rz;
        float shift=(side%2?spine.x:spine.z)*(side<2?1.f:-1.f);
        edge[side]=limit(extent+shift+bias-.56f,3.82f,11.01f);
    }
    return {(.5f*(edge[1]-edge[3])),(.5f*(edge[0]-edge[2])),
            (.5f*(edge[1]+edge[3])),(.5f*(edge[0]+edge[2]))};
}
struct Parcel {
    float left,width,depth,base,height;
};
struct Row {
    int count;
    Parcel lots[5];
};
inline float datum(Address level) {
    return .98f*(level.rnd(5710)-.5f);
}
inline Row layOut(u32 x,u32 fy,u32 z,u32 seed,int side,float length,float parallel,float outer){
    Address row{x,fy,z,seed+0x601eu+side*1973u};
    Address wing{x,u32(int(fy+u32(side))>>1),z,row.seed+393u};
    Address next{x,fy+1u,z,row.seed};
    // Extend just one neighbour around each corner. The next face starts
    // behind that projecting return and cannot produce a coplanar cap.
    float tip=limit(13.61f-parallel-length*.5f,0.f,2.83f);
    float returnWall=tip*(row.rnd(510)<.24f?.043f:.26f+.74f*row.rnd(511));
    float left=-length*.5f-.023f,total=length+returnWall+.023f;
    int n=int(limit(total/(3.89f+row.rnd(503)*1.71f)+.69f,3.f,5.f));
    Row out{n,{}};
    float weight[5],sum=0;
    for(int j=0;j<n;j++){
        float split=row.rnd(901+j);
        weight[j]=.18f+split*split*1.64f;
        sum+=weight[j];
    }
    float y0=datum(row),y1=datum(next);
    float last=0;
    for(int j=0;j<n;j++){
        float narrow=minimum(2.72f,total*.915f/n);
        float w=narrow+(total-narrow*n)*weight[j]/sum;
        // Step deep sheds back next to occupied extensions. Seed the
        // long stacks by horizontal zone, short additions by floor.
        float centre=left+.5f*w;
        int lane=int(11+(centre+parallel)*.275f);
        float d=.54f+2.15f*wing.rnd(416+lane)+2.89f*row.rnd(113+j);
        if(j&&mag(d-last)<1.06f)d+=last<2.6f?1.53f:-1.62f;
        if(row.rnd(191+j)<.18f)d=.52f+row.rnd(331+j)*1.03f;
        if(row.rnd(565+j)<.17f)d=4.36f+row.rnd(899+j)*1.55f;
        d=limit(d,.49f,minimum(5.93f,13.73f-outer-.38f*row.rnd(882+j)));
        float lower=y0+.58f*(row.rnd(746+j)-.5f);
        float upper=y1+.58f*(next.rnd(746+j)-.5f);
        // Each extension bites into the rim at its foot. The independent
        // top and bottom return strips cover stepped joints between wings.
        float height=limit(3.25f+upper-lower,2.58f,4.17f);
        out.lots[j]={left,w,d,lower,height};
        last=d;left+=w;
    }
    return out;
}
// Place a fully dressed home as one unit. Scale the structure, not the
// residents' belongings. Keep all physics solids and local lights registered.
struct Course {
    int first,units,lights,bounds;
    Course(const Stream &s):first(s.count),units(s.mounts),lights(s.bulbs),bounds(s.solids){}
    void fit(Stream& s,float y,float height)const{
        float scale=height/3.25f;
        auto Y=[&](float h){return y+(h-y)*scale;};
        for(int i=first;i<s.count;i++){
            auto& a=s.boxes[i];int k=int(a.kind);
            if(k==10)a.slope*=scale;
            bool prop=k==5||k==6||k==8||k==11||k==14||k==17||k==18||k==19;
            float base=(k==8||k==11)?-.5f*a.h:0;
            a.y=Y(a.y+base)-base;
            if(!prop)a.h*=scale;
        }
        for(int i=units;i<s.mounts;i++)s.machines[i].y=Y(s.machines[i].y);
        for(int i=lights;i<s.bulbs;i++){s.lights[i].y=Y(s.lights[i].y);s.emitters[i].height*=scale;}
        for(int i=bounds;i<s.solids;i++){auto &a=s.bounds[i];a.y0=Y(a.y0);a.y1=Y(a.y1);}
    }
};
}
