#pragma once
#include "mesh.hpp"

namespace expedition {
// The four locations share an open world. The index orders the logbook only.
// Every station can be reached from any direction, including from another area.
constexpr V2 places[]={
    {4,200}, {134,264}, {-130,265}, {-86,33},
    {886,590}, {716,492}, {1027,678}, {1043,375},
    {-855,523}, {-768,591}, {-983,582}, {-752,400},
    {317,-751}, {299,-636}, {300,-844}, {479,-768}
};
constexpr int count=sizeof(places)/sizeof(places[0]);
constexpr u32 all=(1u<<count)-1;
struct Station {V3 point;float radius;};
static_assert(sizeof(Station)==16);
Station stations[count];
u32 visited=0;
bool initialized=false;
void setup(){
    if(initialized)return;
    for(int i=0;i<count;i++)stations[i]={land::point(places[i]),i>=12?9.f:11.f};
    initialized=true;
}
void check(const sim::Truck& car){
    // Test on physics ticks, not render frames. A wreck tumbling past the
    // foot of a bluff, or a jump high over a marker, doesn't count.
    if(visited==all||!car.touching||(car.orientation*Y).y<.52f)return;
    for(int i=0;i<count;i++){
        if((visited>>i)&1u)continue;
        const auto& station=stations[i];
        V2 d=car.p.xz()-places[i];
        if(dot(d,d)<sq(station.radius)&&abs(car.p.y-1.f-station.point.y)<5.75f)
            visited|=1u<<i;
    }
}

// Portable surveying staff, small transmitter, telescoping sections and
// flexible wind blade. All stations share this mesh and cast real shadows.
void staff(){
    using namespace model;
    constexpr int metal=28,cloth=29,lens=30;
    V3 dark=rgb(0x24242a),al=rgb(0xbdb19b);
    auto pole=[&](float a,float b,float r,V3 c,int m=metal){
        rod(Y*a,Y*b,r,c,m,r,9,true);
    };
    pole(-.82f,.66f,.073f,dark);
    pole(.18f,.54f,.077f,orange);
    pole(.66f,2.36f,.049f,al);
    pole(.64f,.78f,.079f,dark);
    pole(.81f,.98f,.052f,dark);
    pole(1.24f,1.36f,.052f,dark);
    pole(2.25f,2.38f,.073f,dark);
    pole(2.38f,5.01f,.034f,dark);
    pole(4.92f,5.04f,.093f,dark);
    pole(5.04f,5.23f,.086f,chalk,lens);
    pole(5.23f,5.29f,.094f,dark);
    cube({0,1.63f,.036f},.174f,.23f,.114f,dark,metal);
    cube({0,1.63f,.036f},.158f,.168f,.121f,al,metal);
    for(int side=-1;side<=1;side+=2){
        cube({0,1.664f,.036f+side*.122f},.131f,.076f,.008f,dark,metal);
        cube({0,1.664f,.036f+side*.133f},.097f,.029f,.007f,orange,lens);
    }
    for(int i=0;i<3;i++){
        float theta=i*TAU/3.f;
        V3 foot(.384f*sin(theta),-.17f,.384f*cos(theta));
        rod(Y*.66f,foot,.024f,al,metal,.017f);
        rod(foot,foot+Y*.09f,.034f,dark,metal);
    }
    // The graphic is evaluated in UV space so fabric ripples carry it.
    auto edge=[](float u,float v){
        float width=1.04f-.48f*sq(v*v)-.21f*sq(1-v);
        return V3(.02f+u*width,2.12f+2.79f*v+.31f*u*(1-v)-.18f*u*u*v,
            .04f*u*sin(5.3f*v));
    };
    constexpr int nx=6,ny=18;
    for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){
        float l=float(i)/nx,r=float(i+1)/nx,b=float(j)/ny,t=float(j+1)/ny;
        quad(edge(l,b),edge(r,b),edge(r,t),edge(l,t),orange,cloth,0,{l,b},{r,t});
    }
}
}
EXPOSE(buildStation) int buildStation(){model::begin();expedition::staff();return model::ni;}
EXPOSE(checkpointData) const expedition::Station* checkpointData(){expedition::setup();return expedition::stations;}
EXPOSE(visitMask) u32 visitMask(){return expedition::visited;}
EXPOSE(setVisitMask) void setVisitMask(u32 mask){expedition::visited=mask&expedition::all;}
