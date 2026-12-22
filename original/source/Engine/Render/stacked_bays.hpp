#pragma once
#include "wet_surface.hpp"

// A storey has a concrete core and four independently parcelled edges.
// Coordinates are cluster-local, metres, +Y up. Every choice is keyed by
// address so a finer detail pass cannot change a load-bearing volume.
namespace gamegpt::bays {
using wet::u32;
struct Batch {
    float x,y,z,turn, w,h,d,kind, tile,value,slope,hue;
};
struct AABB { float x0,y0,z0,x1,y1,z1; };
struct Lamp { float x,y,z,k; };
// Two tangent components and half extents. Zero width denotes a point.
struct Emitter { float tx,tz,width,height; };
struct Storey {
    float x,z,rx,rz;
};
struct Stream {
    static constexpr int maxBoxes=16384, maxLights=512, maxBounds=768, maxMachines=320;
    Batch boxes[maxBoxes],machines[maxMachines];
    AABB bounds[maxBounds];
    Lamp lights[maxLights];
    Emitter emitters[maxLights];
    int count,mounts,solids,bulbs;
    void clear(){count=mounts=solids=bulbs=0;}
    void bound(float x,float y,float z,float w,float h,float d) {
        if(solids<maxBounds)bounds[solids++]={x-w*.5f,y-h*.5f,z-d*.5f,x+w*.5f,y+h*.5f,z+d*.5f};
    }
    void box(float x,float y,float z,float r,float w,float h,float d,int k,float t,float v,float a,float hue){
        if(count<maxBoxes) boxes[count++]={x,y,z,float(r),w,h,d,float(k),t,v,a,hue};
    }
};
struct Address {
    u32 x,y,z,seed;
    float rnd(u32 k) const {
        return wet::hash(x*2753u+z*15313u,y*171803u+z*181u,seed+k*1597334677u);
    }
};
inline int quadrant(int r){return r==1?1:r==3?-1:0;}
inline Storey outline(u32 x,u32 y,u32 z,u32 seed){
    Address base{x,0,z,seed};
    int signedY=int(y)+int(base.rnd(31)*8.f);
    Address band{x,u32(signedY>>3),z,seed};
    Address ledge{x,u32(signedY>>2),z,seed};
    float setback=band.rnd(33)<.165f?3.8f:0.f;
    float rx=7.05f+base.rnd(4)*2.85f+ledge.rnd(9)*1.15f-setback;
    float rz=7.05f+base.rnd(11)*2.85f+ledge.rnd(6)*1.15f-setback;
    return {(base.rnd(88)-.5f)*2.85f+(band.rnd(32)-.5f)*2.35f,
            (base.rnd(89)-.5f)*2.85f+(band.rnd(23)-.5f)*2.35f,rx,rz};
}
struct Front {
    Stream& stream;
    float x,y,z,cs,sn;
    int dir;
    float X(float u,float d)const{return x+cs*u+sn*d;}
    float Z(float u,float d)const{return z-sn*u+cs*d;}
    void add(int k,float u,float h,float off,float w,float height,float d,float t=0,float value=1,float tilt=0,float hue=0)const{
        stream.box(X(u,off),y+h,Z(u,off),dir,w,height,d,k,t,value,tilt,hue);
    }
    void solid(float u,float h,float off,float w,float height,float d)const{
        stream.bound(X(u,off),y+h,Z(u,off),dir%2?d:w,height,dir%2?w:d);
    }
    void glow(float u,float h,float d,float power,float w=0,float height=0)const{
        if(stream.bulbs>=Stream::maxLights)return;
        int i=stream.bulbs++;
        stream.lights[i]={X(u,d),y+h,Z(u,d),power};
        stream.emitters[i]={cs,-sn,.5f*w,.5f*height};
    }
};
}
