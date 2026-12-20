#include "helicopter.hpp"
#include "birds.hpp"
#include "interior.hpp"
#include "clouds.hpp"
#include "trails.hpp"
#include "expedition.hpp"

namespace desert {
using namespace land;
using namespace sim;
Truck truck;
int location=-1,rescues=0,elapsed=0;
double accum=0;
float distance=0,highest=0,airtime=0,upside=0;
bool started=false;
// Test progress in world space. Spinning wheels and suspension jitter are
// not progress. A short pause while shifting from forward to reverse is OK.
struct Recovery {
    struct Rest {V2 point,facing;};
    Rest places[10];
    int top;
    V2 anchor;
    float effort,contact;
    bool stuck;
    void clear(V2 p){anchor=p;effort=contact=0;stuck=false;}
    void begin(V2 p,V2 f){top=0;places[0]={p,f};clear(p);}
    void watch(Input in,float upright){
        V2 p=truck.p.xz();
        contact=truck.obstructed||truck.groundedBody?.55f:max(0,contact-dt);
        if(upright<.33f||truck.air>.18f||len(p-anchor)>(stuck?.93f:.53f)){
            clear(p);
        }else if(!stuck){
            bool wantsMove=abs(in.gas-in.brake)>.23f&&in.hand<.1f;
            if(wantsMove&&(truck.touching||contact>0))
                effort+=dt*(contact>0?1.37f:1.f);
            else effort=max(0,effort-dt*(in.hand>.2f?2.f:.36f));
            if(effort>=2.48f){stuck=true;anchor=p;}
        }
        if(!stuck&&contact==0&&truck.touching==4&&upright>.90f&&truck.impact<.025f&&
           len(p-places[top].point)>7&&land::normal(p,1.4f).y>.91f){
            if(top==9)for(int k=1;k<9;k++)places[k]=places[k+1];
            else ++top;
            places[top]={p,unit((truck.orientation*Z).xz())};
        }
    }
    void restore(){
        // Repeated requests step farther back, even out of a narrow crevice.
        while(top>0&&len(truck.p.xz()-places[top].point)<(stuck?6.2f:4.5f))--top;
        const auto safe=places[top];
        truck.spawn(safe.point,safe.facing);
        clear(truck.p.xz());
    }
} recovery;
struct State {
    V3 p; Q q; V3 v,angular;
    float speed,side,rpm,steer,gas,brake,gear,low,contacts,air,impact,skid,rumble,surface;
    float started,location,time,biome,rescues,distance,highest,airtime,upside;
    float east,north,elevation,heading,yaw,roll,pitch;
    struct Tire {float lift,rate,steer,spin,load,slip,skid,surface;V3 contact,normal;} wheel[4];
} state;
static_assert(sizeof(State)==99*4);
void update(){
    Truck &b=truck;V3 f=b.orientation*Z,l=b.orientation*X;
    float terrain=zone(b.p.xz()),yaw=atan2(f.x,f.z);
    state={b.p,b.orientation,b.v,b.omega,
        b.speed,b.side,b.rpm,b.steering,b.throttle,b.brake,float(b.drive<0?-1:b.gear+1),
        float(b.low),float(b.touching),b.air,b.impact,b.skid,b.rumble,float(surface(b.p.xz())),
        float(started),float(location),elapsed/180.f,terrain,float(rescues),distance,highest,airtime,upside,
        -b.p.x,b.p.z,b.p.y-1,wrap(-yaw*180/PI,360),yaw,atan2(l.y,(b.orientation*Y).y),atan2(f.y,len(f.xz())),{}};
    for(int i=0;i<4;i++){
        auto &w=b.wheels[i];
        state.wheel[i]={w.lift,w.rate,w.steer,w.spin,w.load,w.slip,w.skid,float(w.surface),w.contact,w.normal};
    }
}
void step(Input in){
    if(location<0)return;
    if(!started&&max(in.gas,in.brake)>.05f)started=true;
    if(!started)return;
    V2 old=truck.p.xz();
    truck.step(in);++elapsed;
    expedition::check(truck);
    trails::step(truck,elapsed/180.f);
    V2 pos=truck.p.xz();
    distance+=len(pos-old);highest=max(highest,len(truck.v.xz()));
    airtime=max(airtime,truck.air);
    float upright=(truck.orientation*Y).y;
    if(upright<.33f&&len(truck.v)<2.4f)upside+=dt;
    else upside=0;
    recovery.watch(in,upright);
}
}
EXPOSE(beginRun) void beginRun(int site){
    using namespace desert;
    expedition::setup();
    trails::reset(true);
    location=site>=0&&site<4?site:-1;rescues=elapsed=0;accum=distance=highest=airtime=upside=0;
    started=false;
    V2 p=location<0?garage:bases[location];
    V2 f=location<0?V2(0,1):unit(facing[location]);
    recovery.begin(p,f);truck.spawn(p,f);update();
}
EXPOSE(showroom) void showroom(int site){
    using namespace desert;
    if(site<1||site>=4){beginRun(-1);return;}
    constexpr float angles[]={0,-1.15f,-2.18f,-1.24f};
    float a=angles[site];
    location=-1;rescues=elapsed=0;accum=distance=highest=airtime=upside=0;
    started=false;trails::reset(true);
    recovery.begin(bases[site],{sin(a),cos(a)});
    truck.spawn(bases[site],{sin(a),cos(a)});update();
}
EXPOSE(recoveryReason) int recoveryReason(){
    using namespace desert;
    return location<0?0:upside>=.6f?1:recovery.stuck?2:0;
}
EXPOSE(rescue) void rescue(){
    using namespace desert;
    if(location<0)return;
    trails::reset(false);
    bool low=truck.low;
    recovery.restore();truck.low=low;
    rescues++;upside=0;started=false;update();
}
EXPOSE(changeRange) int changeRange(){
    using namespace desert;
    if(location<0||(!truck.low&&len(truck.v)>25.f/3.6f))return -1;
    truck.low=!truck.low;truck.gear=0;truck.shift=.13f;update();
    return truck.low;
}
EXPOSE(advance) void advance(double delta,float gas,float stop,float steering,float hand){
    using namespace desert;
    // Count fractional ticks in double precision. The same recorded input
    // produces the same number of 180 Hz steps at 24, 60, 120 or 144 Hz.
    if(delta>0)accum+=180.*(delta>.25?.25:delta);
    while(accum>=1.-1e-8){step({sat(gas),sat(stop),clamp(steering,-1,1),sat(hand)});accum-=1.;}
    update();
}
EXPOSE(frame) desert::State* frame(){return &desert::state;}
EXPOSE(sites) const V2* sites(){return land::bases;}
EXPOSE(weather) const V3* weather(float clock,int quality){
    trails::wind(desert::truck.p,clock,quality,desert::location<0);
    return &trails::breeze;
}
EXPOSE(ground) float ground(float x,float z){return land::height({x,z});}
EXPOSE(cameraFloor) float cameraFloor(float x,float z){return sim::cameraHeight({x,z});}
EXPOSE(facetCount) int facetCount(){return sim::facetCount;}
EXPOSE(spawnAt) void spawnAt(float x,float z,float angle){
    using namespace desert;
    trails::reset(false);
    recovery.begin({x,z},{sin(angle),cos(angle)});
    truck.spawn({x,z},{sin(angle),cos(angle)});update();
}

// Per-vehicle workshop stages, clamped at the engine boundary.
EXPOSE(setTuning) void setTuning(int engine,int tires,int suspension){
    sim::tuningPower=1.f+.08f*clamp(engine,0,3);
    sim::tuningGrip=1.f+.06f*clamp(tires,0,3);
    sim::tuningDamping=1.f+.07f*clamp(suspension,0,3);
}
EXPOSE(tuningValue) float tuningValue(int which){return which==0?sim::tuningPower:which==1?sim::tuningGrip:sim::tuningDamping;}

// Read-only navigation samples for arcade rivals. Uses the same generated
// rocks/cliffs/tree colliders as the player; restores the player's local
// collision cache before returning. Does not advance or tune the simulation.
struct NavCell {float y,slope,clearance;};
NavCell navCells[256];
EXPOSE(navTile) NavCell* navTile(int tx,int tz){
    sim::stonesNear(land::centre(tx,tz));
    for(int j=0;j<16;j++)for(int i=0;i<16;i++){
        V2 p(48*tx+3*i+1.5f,48*tz+3*j+1.5f);
        float h=land::height(p),gap=12;
        for(int k=0;k<sim::obstacleCount;k++){
            const auto& o=sim::obstacles[k];V2 d=p-o.p;
            if(o.top<h+.6f||o.y>h+3.f||dot(d,d)>sq(o.r+gap))continue;
            if(!o.count){
                float r=sqrt(sq(dot(d,o.axis))+sq(dot(d,o.axis.perp())/o.aspect));
                gap=min(gap,(r-o.r)*min(1.f,o.aspect));
            }else{
                for(int f=o.first;f<o.first+o.count;f++){
                    const auto& tri=sim::facets[f];
                    if(tri.hi.y<h+.6f||tri.lo.y>h+3.f||p.x<tri.lo.x-gap||p.x>tri.hi.x+gap||p.z<tri.lo.z-gap||p.z>tri.hi.z+gap)continue;
                    float top=tri.height(p,h);
                    if(top>h+.6f&&(!o.overhang||top<h+3.f)){gap=0;break;}
                    V3 closest=tri.nearest({p.x,h+1.2f,p.z});
                    if(closest.y>=h+.4f&&closest.y<h+3.f)gap=min(gap,len(closest.xz()-p));
                }
            }
            if(gap<.01f)break;
        }
        V3 n=land::normal(p,1.6f);
        navCells[j*16+i]={h,len(n.xz())/max(.01f,n.y),max(0.f,gap)};
    }
    sim::stonesNear(desert::truck.p.xz());
    return navCells;
}
