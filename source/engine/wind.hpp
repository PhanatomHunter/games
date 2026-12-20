#pragma once
#include "terrain.hpp"

namespace trails {
// Instance layout shared by the 3D ellipsoids, ballistic sand and gravel.
// Each stream explicitly supplies the meaning of the four state fields.
struct Draw {V3 p;float size,a,b,c,d;};
constexpr int MaxVeils=238,MaxDrift=1850;
Draw veils[MaxVeils],drift[MaxDrift];
int numVeils=0,numDrift=0;
V3 breeze(1,.15f,.26f); // velocity XZ, gust intensity Y

// Closed-form air displacement. A moving sampling lattice keeps the particles
// on their world trajectories even when the camera or the player turns.
void wind(V3 car,float time,int quality,bool garage){
    numVeils=numDrift=0;
    float a=.587f*time-.89f,b=.321f*time+.61f,c=.257f*time+.33f;
    V2 axis(.9476f,.3194f),side=axis.perp();
    V2 scroll=axis*(5.34f*time-5.44f*cos(a)-3.86f*cos(b))+side*(3.83f*sin(c));
    float rate=5.34f+3.19f*sin(a)+1.24f*sin(b);
    V2 speed=axis*rate+side*(.985f*cos(c));
    float gust=.055f+.945f*smooth(2.81f,9.16f,rate);
    breeze=V3(speed,gust);
    const float climate=land::zone(car.xz());
    const float intensity=(.61f+.46f*smooth(-.69f,.85f,climate))*(garage?.82f:1);
    V2 centre=car.xz();
    auto veil=[&](V2 p,float height,float r,float thickness,float alpha,float phase,float seed){
        if(numVeils>=MaxVeils||alpha<.004f)return;
        // Negative seeds signal strongly anisotropic, wind-aligned volumes.
        veils[numVeils++]={land::point(p,height),r,phase,alpha,-seed-.01f,thickness};
    };
    // Two independent scales of suspended sand. The large banks emphasize
    // depth between cliff walls. Smaller gusts skim the ground by the tyres.
    for(int layer=0;layer<2;layer++){
        float cell=layer?13.6f:54.f;
        V2 offset=scroll*(layer?1.f:.57f);
        V2 base=(centre-offset)/cell;
        int ix=int(floor(base.x)),iz=int(floor(base.z));
        int extent=quality?4:3;
        for(int i=ix-extent;i<=ix+extent;i++)for(int j=iz-extent;j<=iz+extent;j++){
            Rng rng(hash(0x74e17a1u+u32(i)*835791u+u32(j)*3343u+u32(layer)*71293u)|1);
            V2 p=(V2(i+rng.f(),j+rng.f())*cell)+offset;
            float distance=len(centre-p);
            float falloff=smooth(cell*extent,cell*(extent-1.18f),distance);
            if(!layer)falloff*=smooth(14,39,distance);
            if(falloff<.004f)continue;
            float k=rng(0,29),evolution=fract(k*.751f+time*(layer?.142f:.059f));
            float shape=smooth(0,.29f,evolution)*smooth(1,.61f,evolution);
            float density=shape*falloff*intensity;
            if(layer){
                float strength=gust*(.75f+.25f*land::wave(p.x*.043f+p.z*.019f-.29f*time+k));
                float opacity=density*(.057f+strength*.83f);
                float r=rng(4.6f,10.71f);
                float h=rng(.157f,.49f);
                veil(p,h,r,rng(.072f,.16f),opacity,evolution,k);
                V2 next=p+axis*rng(2.9f,6.f)+side*rng(-1.38f,1.38f);
                veil(next,h*.53f,r*.74f,.069f,opacity*.87f,evolution,k+48);
            }else{
                float r=rng(12.6f,26.1f);
                veil(p,r*.093f,r,.285f,density*(.37f+.66f*gust),evolution,k);
                if(k>16.f)veil(p-axis*(r*.39f),r*.062f,r*.76f,.206f,density*(.29f+.37f*gust),evolution,k+22);
            }
        }
    }
    // Saltation: short wind-driven hops over the real height field, with
    // individual speeds and crosswind offsets inside a coherent gust.
    float energy=smooth(.08f,.94f,gust)*intensity;
    if(energy<.018f)return;
    const float cell=8.75f;
    V2 base=(centre-scroll)/cell;
    int ix=int(floor(base.x)),iz=int(floor(base.z));
    int density=quality==2?66:quality==1?52:26;
    for(int i=ix-3;i<=ix+3;i++)for(int j=iz-3;j<=iz+3;j++){
        Rng rng(hash(17471u+u32(i)*991u+u32(j)*953719u)|1);
        V2 source=(V2(i+rng.f(),j+rng.f())*cell)+scroll;
        if(len(source-centre)>26)continue;
        for(int k=0;k<density;k++){
            float key=rng.f();
            float phase=fract(rng.f()+time*(1.32f+1.88f*key));
            float arc=4*phase*(1-phase);
            float driftRate=land::wave(time*.43f+key*4.28f);
            V2 p=source+axis*(rng(-5.3f,5.3f)+driftRate*1.04f)+side*rng(-2.3f,2.3f);
            float a=energy*arc*smooth(23,10,len(p-centre));
            float height=arc*(.055f+key*key*.68f);
            float size=rng(.004f,.014f),value=rng(.62f,1.42f);
            if(a<.038f||numDrift>=MaxDrift)continue;
            V2 v=speed*(.69f+.22f*key);
            drift[numDrift++]={land::point(p,height+.027f),size*sqrt(a),v.x,(.5f-phase)*2.9f,v.z,-value};
        }
    }
}
} // namespace trails
EXPOSE(windPuffs) trails::Draw* windPuffs(){return trails::veils;}
EXPOSE(windCount) int windCount(){return trails::numVeils;}
EXPOSE(windGrains) trails::Draw* windGrains(){return trails::drift;}
EXPOSE(windGrainCount) int windGrainCount(){return trails::numDrift;}
