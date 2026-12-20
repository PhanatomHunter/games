#pragma once
#include "vehicle.hpp"
#include "wind.hpp"

// Tracks are real surface geometry, clipped to the very same triangles that
// support the tyres. This also works on a side slope or across a ridge.
namespace trails {
using namespace sim;
constexpr int Capacity=98304;
struct Vertex {V3 p; float u,v,strength,born,slip;};
Vertex vertices[Capacity];
u32 serial=0,epoch=0;
struct ClipPoint {V2 p;float u,v;};
struct WheelPrint {
    V2 centre,left,right;
    float length,previous,particles,grit,jet,spray;
    bool valid;
};
WheelPrint wheels[4];
struct Press {V3 p;float weight;};
Press wake[12];int head=0;
inline int cut(ClipPoint* dst,ClipPoint* src,int n,V2 axis,float edge){
    int m=0;
    for(int i=0;i<n;i++){
        ClipPoint a=src[i],b=src[(i+1)%n];
        float da=dot(a.p,axis)-edge,db=dot(b.p,axis)-edge;
        if(da<=0)dst[m++]=a;
        if((da>0&&db<0)||(da<0&&db>0)){
            float t=da/(da-db);
            dst[m++]={mix(a.p,b.p,t),mix(a.u,b.u,t),mix(a.v,b.v,t)};
        }
    }
    return m;
}
void section(const ClipPoint* corners,float power,float now,float slip){
    V2 lo=corners[0].p,hi=lo;
    for(int i=1;i<4;i++){
        V2 p=corners[i].p;
        lo.x=min(lo.x,p.x);lo.z=min(lo.z,p.z);
        hi.x=max(hi.x,p.x);hi.z=max(hi.z,p.z);
    }
    auto push=[&](ClipPoint a){
        vertices[(serial++)%Capacity]={land::point(a.p,.002f),a.u,a.v,power,now,slip};
    };
    constexpr float s=land::Step;
    for(int iz=int(floor(lo.z/s));iz<=int(floor(hi.z/s));iz++){
        for(int ix=int(floor(lo.x/s));ix<=int(floor(hi.x/s));ix++){
            ClipPoint a[16],b[16];
            for(int j=0;j<4;j++)a[j]=corners[j];
            int n=cut(b,a,4,{-1,0},-ix*s);
            n=cut(a,b,n,{1,0},(ix+1)*s);
            n=cut(b,a,n,{0,-1},-iz*s);
            n=cut(a,b,n,{0,1},(iz+1)*s);
            if(n<3)continue;
            for(int k=-1;k<=1;k+=2){
                int m=cut(b,a,n,{float(k),float(k)},k*(ix+iz+1)*s);
                for(int j=2;j<m;j++){
                    push(b[0]);push(b[j-1]);push(b[j]);
                }
            }
        }
    }
}
constexpr int MaxPuffs=576,MaxDebris=432,MaxGrains=2392;
struct Particle {V3 p,v;float size,life,total,opacity,seed;};

static_assert(sizeof(Draw)==32&&sizeof(Vertex)==32);
Particle puffs[MaxPuffs],chips[MaxDebris],sand[MaxGrains];
Draw clouds[MaxPuffs],debris[MaxDebris],spray[MaxGrains];
int numGrains=0,nextGrain=0;
int nextPuff=0,nextChip=0,numPuffs=0,numChips=0;
Rng random(17381);

inline void flutter(){
    numPuffs=numChips=numGrains=0;
    for(auto& q:puffs){
        if(q.life<=0)continue;
        q.life-=dt;
        float age=sat(1-q.life/q.total);
        q.p+=q.v*dt;
        bool dense=q.opacity<0;
        V3 air=V3(breeze.xz()*(dense?.12f:.24f+.19f*age),dense?.08f:.56f);
        q.v+=(air-q.v)*(dt*(dense?4.25f:2.36f));
        float size=q.size*(dense?.28f+age*.98f:.17f+age*(1.69f-.68f*age));
        float thickness=dense?-.73f-.18f*age:.73f+.24f*age;
        clouds[numPuffs++]={q.p,size,age,abs(q.opacity),q.seed,thickness};
    }
    for(auto& q:chips){
        if(q.life<=0)continue;
        q.life-=dt;
        q.v.y-=gravity*dt;q.p+=q.v*dt;
        if(q.v.y<0){
            float h=land::height(q.p.xz())+.44f*q.size;
            if(q.p.y<h){
                V3 n=land::normal(q.p.xz(),.25f);
                float fall=dot(q.v,n);
                q.p.y=h+.001f;
                if(fall<-.54f)q.v=(q.v-n*fall)*.69f-n*(fall*.39f);
                else{
                    q.v=(q.v-n*fall)*.974f;
                    if(dot(q.v,q.v)<.031f)q.life=min(.095f,q.life);
                }
            }
        }
        q.seed+=dt*min(29.f,len(q.v)*5.6f);
        debris[numChips++]={q.p,q.size*smooth(0,.17f,q.life),cos(q.seed),sin(q.seed),q.opacity,0};
    }
    for(auto& q:sand){
        if(q.life<=0)continue;
        q.life-=dt;
        q.v+=(V3(breeze.xz()*.52f,-5.17f)-q.v)*(dt*2.16f);
        q.p+=q.v*dt;
        if(q.v.y<0&&q.p.y<land::height(q.p.xz())){q.life=0;continue;}
        spray[numGrains++]={q.p,q.size*smooth(0,.13f,q.life),q.v.x,q.v.y,q.v.z,q.opacity};
    }
}

void step(const Truck& truck,float now){
    for(auto& frame:wake)frame.weight=max(0,frame.weight-dt*.385f);
    if(wake[head].weight<=0||len(wake[head].p-truck.p)>1.05f){
        if(truck.touching>0){
            head=(head+1)%12;
            wake[head]={truck.p,.95f};
        }
    }
    V3 forward=truck.orientation*Z,left=truck.orientation*X;
    for(int i=0;i<4;i++){
        const auto& w=truck.wheels[i];auto& track=wheels[i];
        if(w.load<120||w.normal.y<.47f){
            track.valid=false;track.particles=track.jet=track.spray=track.grit=0;continue;
        }
        V2 centre=w.contact.xz();
        V3 f=unit(forward*cos(w.steer)+left*sin(w.steer));
        V3 axle=unit(cross(w.normal,f));
        V2 width=axle.xz()*.255f;
        float speed=len((truck.v+cross(truck.omega,w.contact-truck.p)).xz());
        float load=sat(w.load/6200.f);
        float slip=sat(.12f*abs(w.slip)+w.skid*.74f+abs(truck.side)*.067f);
        float value=(w.surface==1?.23f:w.surface==0?.68f:1.f)*(.48f+.52f*load);
        if(w.contact.y-land::height(centre)>.083f)value*=.14f;
        float spacing=len(centre-track.centre);
        if(!track.valid||spacing>1.09f){
            track.centre=centre;track.left=centre+width;track.right=centre-width;
            track.valid=true;track.previous=value;
        }else if(spacing>.19f){
            float along=dot(centre-track.centre,f.xz());
            float next=track.length+along;
            ClipPoint quad[]={{track.left,-1,track.length},{track.right,1,track.length},
                              {centre-width,1,next},{centre+width,-1,next}};
            section(quad,.5f*(track.previous+value),now,slip);
            track.length=next;track.left=centre+width;track.right=centre-width;
            track.centre=centre;track.previous=value;
        }
        // Suspended particles are displaced both by forward speed and by
        // excessive wheel speed on loose ground. Emit at physics frequency.
        float landing=sat((w.load-10800.f)*.000065f);
        if(speed<.37f&&abs(w.slip)<.88f&&landing<.32f)continue;
        float loose=w.surface==2?1.f:w.surface==0?.79f:.41f;
        float intensity=sat(.069f*speed+.68f*slip+.75f*landing);
        float flow=(speed+abs(w.slip)*.76f+landing*12.f)*(.48f+.52f*load);
        float back=i<2?.89f:1.17f;
        track.particles+=dt*min(49.f,flow*(.77f+.89f*loose)*back);
        track.jet+=dt*min(39.f,flow*(.56f+1.26f*loose)*back);
        track.grit+=dt*min(74.f,flow*(w.surface==2?.78f:1.68f)*(.67f+.94f*slip)*back);
        track.spray+=dt*min(693.f,flow*(19.f+30.f*loose)*back);
        V3 out=axle*(i%2?-1.f:1.f);
        float direction=truck.speed<-.5f?-1:1;
        V3 rear=unit(cross(w.normal,axle))*direction;
        V3 toe=w.contact+rear*.29f+w.normal*.087f;
        V3 up=unit(mix(w.normal,Y,.36f));
        if(track.particles>=1){
            --track.particles;
            auto& q=puffs[nextPuff++%MaxPuffs];
            q.p=toe+out*random(-.19f,.36f);
            q.v=out*random(.21f,2.77f)*(.44f+intensity)+up*random(.55f,1.72f)*(.64f+intensity)
                +rear*random(.65f,2.34f)+truck.v*random(.02f,.13f);
            q.size=random(.63f,1.43f)*(.64f+1.13f*intensity)*(.63f+loose*.56f);
            q.life=q.total=random(1.28f,2.76f)*(.57f+loose*.71f);
            q.opacity=random(.48f,.87f)*(.33f+.73f*intensity)*loose;
            q.seed=random(0,77);
        }
        // A compact fan of darker soil lifts immediately from each tread
        // block. It disperses well before the pale suspended plume.
        if(track.jet>=1){
            --track.jet;
            auto& q=puffs[nextPuff++%MaxPuffs];
            q.p=toe+out*random(-.21f,.32f);
            q.v=(out*random(.16f,2.9f)+up*random(1.07f,3.84f)+rear*random(.85f,4.2f))*
                (.51f+.78f*intensity)+truck.v*.16f;
            q.size=random(.33f,.71f)*(.78f+.59f*intensity);
            q.life=q.total=random(.31f,.73f);
            q.opacity=-random(.74f,1.27f)*(.44f+.79f*intensity)*(.32f+.68f*loose);
            q.seed=random(0,85);
        }
        if(track.grit>=1){
            --track.grit;
            auto& q=chips[nextChip++%MaxDebris];
            q.p=toe+out*random(-.19f,.33f);
            q.v=(out*random(-.74f,4.26f)+rear*random(.66f,5.68f)
                +up*random(1.1f,5.06f))*(.41f+.77f*intensity)+truck.v*.103f;
            q.size=(.018f+.071f*sq(random.f()))*(.71f+.55f*intensity)*(w.surface==2?.73f:1.f);
            q.life=q.total=random(1.04f,1.84f);
            q.opacity=random(.58f,1.66f);
            q.seed=random(0,6);
        }
        while(track.spray>=1){
            --track.spray;
            auto& q=sand[nextGrain++%MaxGrains];
            q.p=toe+out*random(-.26f,.32f)+rear*random(-.071f,.22f);
            float impulse=(.41f+.81f*intensity)*random(.43f,1.17f);
            q.v=(out*random(-1.51f,4.64f)+rear*random(1.14f,6.36f)+up*random(.48f,4.85f))*impulse
                +truck.v*random(.07f,.29f);
            q.size=random(.0034f,.0165f);
            q.life=q.total=random(.34f,.88f);
            q.opacity=random(.37f,1.48f);
        }
    }
    flutter();
}
void reset(bool clear){
    for(auto& w:wheels)w={};
    for(auto& q:wake)q={};
    head=0;
    for(auto& q:puffs)q.life=0;
    for(auto& q:chips)q.life=0;
    for(auto& q:sand)q.life=0;
    numPuffs=numChips=nextPuff=nextChip=numGrains=nextGrain=0;
    if(clear){random.s=17381;serial=0;epoch++;}
}
}
EXPOSE(marks) trails::Vertex* marks(){return trails::vertices;}
EXPOSE(plantWake) trails::Press* plantWake(){return trails::wake;}
EXPOSE(markCapacity) int markCapacity(){return trails::Capacity;}
EXPOSE(markVersion) u32 markVersion(){return trails::epoch;}
EXPOSE(markSerial) u32 markSerial(){return trails::serial;}
EXPOSE(puffs) trails::Draw* puffs(){return trails::clouds;}
EXPOSE(puffCount) int puffCount(){return trails::numPuffs;}
EXPOSE(debris) trails::Draw* debris(){return trails::debris;}
EXPOSE(debrisCount) int debrisCount(){return trails::numChips;}
EXPOSE(grains) trails::Draw* grains(){return trails::spray;}
EXPOSE(grainCount) int grainCount(){return trails::numGrains;}
