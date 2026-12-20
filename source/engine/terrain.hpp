#pragma once
#include "math.hpp"

namespace land {
// World space is continuous. Tiles are cache units only, with identical samples
// on shared edges. Nothing in the field depends on the heading of the vehicle.
constexpr float Step=.75f,Tile=48.f;
constexpr V2 garage(0,0);
constexpr V2 bases[]={{0,130},{912,510},{-870,465},{310,-790}};
constexpr V2 facing[]={{.14f,1},{-.56f,.84f},{.28f,1},{.09f,1}};
constexpr float garageY=9.6f;
struct Sample{float h,dune,rock,soil;};
inline int tile(float p){return int(floor(p/Tile));}
inline V2 centre(int tx,int tz){return V2(tx+.5f,tz+.5f)*Tile;}
inline float wave(float t){
    float k=fract(t)*2-1;
    float q=4*k*(1-abs(k));
    return q+.225f*(q*abs(q)-q);
}
inline float zone(V2 p){
    float z=noise(p*.00135f+V2(7.2f,-18.3f))*.84f+noise(p*.0027f)*.46f;
    z=mix(z,.04f,1-smooth(280.f,570.f,len(p-bases[0])));
    z=mix(z,1.f,1-smooth(319.f,611.f,len(p-bases[1])));
    z=mix(z,-1.f,1-smooth(296.f,588.f,len(p-bases[2])));
    z=mix(z,-.73f,1-smooth(225.f,371.f,len(p-bases[3])));
    return z;
}
inline float wash(V2 p){
    V2 q=p-bases[2];
    return abs(q.x+26*wave(q.z*.0028f+.5f)-13*wave(q.z*.0061f+.5f));
}
inline u32 cellSeed(int i,int j,u32 k){return hash(u32(i)*73856093u+u32(j)*19349663u+k)|1;}
// Share a deterministic bedrock body between the height field, render LODs
// and solid colliders. A broad fan of eroded debris joins each isolated
// cliff to the traversable desert instead of stopping at the rock boundary.
struct Massif {
    V2 p,axis;
    float radius,elevation;
    u32 seed;
    int x,z;
    bool valid;
};
Massif massifs[32*32];
inline const Massif& massif(int x,int z){
    Massif &m=massifs[(x&31)+32*(z&31)];
    if(m.valid&&m.x==x&&m.z==z)return m;
    int i=x*3,j=z*3;
    Rng rng(cellSeed(i,j,94163));
    V2 d=rng.direction();
    V2 p=centre(i,j)+d*rng(0,19);
    m={p,{},0,0,0,x,z,true};
    if(len(p)<360||len(p-bases[0])<300||len(p-bases[1])<341||len(p-bases[2])<222||len(p-bases[3])<264)return m;
    float climate=zone(p);
    if(rng.f()>=.23f-.21f*climate)return m;
    m.radius=rng(12,38);
    m.elevation=m.radius*rng(.81f,2.36f);
    m.seed=rng.bits();
    Rng layout(m.seed);
    layout.bits();m.axis=layout.direction();
    return m;
}
inline float debrisFan(V2 p,float warp,float grain,float& exposure){
    // At most two cells per axis contribute. Max extension from a cell
    // centre is 19 m offset + 118 m outer skirt, smaller than cell spacing.
    int x0=int(floor((p.x-24-138)/144))+1,x1=int(floor((p.x-24+138)/144));
    int z0=int(floor((p.z-24-138)/144))+1,z1=int(floor((p.z-24+138)/144));
    float result=0;
    for(int i=x0;i<=x1;i++)for(int j=z0;j<=z1;j++){
        auto& m=massif(i,j);
        if(!m.seed)continue;
        V2 delta=p-m.p;
        float extent=27+m.radius*2.37f;
        float x=dot(delta,m.axis),z=dot(delta,m.axis.perp())*1.31f;
        float reach=sqrt(x*x+z*z)/extent;
        if(reach>=1)continue;
        float channel=noise(x*.042f,z*.033f);
        float erode=reach*(1+.17f*warp+.095f*channel+.066f*grain);
        float weight=smooth(1,.72f,reach)*smooth(1.03f,.085f,erode);
        float slope=weight*(.53f+.47f*weight);
        float shelves=1-abs(noise(x*.12f,z*.053f));
        float shoulder=weight*smooth(.38f,.75f,erode);
        result+=slope*(.24f*m.elevation+.17f*m.radius+3.96f*channel)+shoulder*2.4f*shelves;
        exposure+=weight*(.31f+.33f*shelves);
    }
    return result;
}
// Three scales of differential erosion for the distant ranges. The same
// function remains active when a distant ridge becomes the drivable surface.
inline float mountains(V2 p){
    float far=smooth(370,758,len(p))*smooth(305,635,len(p-bases[1]))*smooth(296,586,len(p-bases[2]));
    if(far<=0)return 0;
    float regional=noise(p*.00087f+V2(12.316f,-.587f));
    float fold=noise(p*.00257f+V2(7.33f,9.2f));
    float ridge=1-abs(noise(p*.00437f+V2(.804f,2.3f)));
    float terrain=.55f*regional+.239f*fold+.25f*ridge;
    float spine=smooth(.088f,.74f,terrain);
    float crag=1-abs(noise(p*.00916f));
    // Rock beds wear at different rates. Weather the long skyline into
    // benches, gorges and smaller peaks instead of low-frequency cones.
    float fault=1-abs(noise(p*.0153f+V2(17.74f,-4.83f)));
    float fin=abs(noise(p*.031f+V2(2.8f,7.f)));
    float mass=spine*(70+50*ridge+37*crag+21*sq(fault)-12*fin);
    mass+=spine*13*noise(p*.021f)+9*sq(spine)*noise(p*.037f);
    float tier=mass*.046f, k=fract(tier);
    return far*(mass+14.2f*(smooth(.36f,.64f,k)-k)*smooth(.08f,.48f,spine));
}
inline Sample evaluate(V2 p){
    float climate=zone(p);
    float dune=smooth(.14f,.77f,climate),red=smooth(-.1f,-.69f,climate);
    float macro=noise(p*.0031f),warp=noise(p*.0081f+V2(31.74f,-11.4f));
    float ripple=noise(p*.032f),detail=noise(p*.103f);
    float arid=noise(p*.0154f);
    float ridges=(.61f*p.x+.80f*p.z)*.0104f+.23f*warp+.066f*arid;
    float across=(.80f*p.x-.61f*p.z)*.0063f;
    // Barchan ridges: long windward slopes, short lee faces, scalloped crests.
    float a=wave(ridges+.115f*wave(across));
    float b=wave(2*ridges+.22f+.23f*wave(across));
    float wind=5.67f*a+1.36f*b+3.23f*wave(.52f*ridges+across*.31f+warp*.11f);
    float d=wash(p);
    float dry=smooth(27,62,d)*red;
    float gravel=smooth(-.42f,.67f,.58f*arid+.58f*ripple+.27f*detail+.32f*red);
    float rocks=gravel*(1-dune);
    float scrub=rocks*(.35f+.65f*gravel);
    float pan=(.5f+.5f*noise(p*.005f+V2(3.52f,7.2f)));
    float hills=macro*12.f+warp*6.8f;
    float valley=arid*2.34f+1.18f*ripple+1.41f*wave(ridges*1.8f);
    float m=mountains(p);
    float h=m+hills+valley*(.50f+.65f*pan)+wind*(.308f+.82f*dune);
    h+=dry*(10.f+macro*2.6f+arid*5.94f)-red*2.f;
    // Exposed bedrock forms low shelves that all four wheels can climb.
    float shelf=noise(p*.066f+V2(120.8f,47.3f))+.33f*detail+.14f*noise(p*.47f);
    float exposure=smooth(.24f,.48f,shelf)*scrub;
    h+=exposure*(.30f+red*.54f);
    if(len(p)>222&&len(p-bases[2])>100)h+=debrisFan(p,arid,ripple,exposure);
    h+=detail*(.23f+scrub*.42f)+noise(p*.26f)*(.064f+scrub*.124f)+noise(p*.72f)*(.023f+scrub*.047f);
    if(dune>.01f)h+=dune*(.49f*wave(ridges*3.25f+.096f*detail)+.18f*wave(ridges*5.7f+across*.4f));
    float mesaDist=len(p-bases[0]);
    if(mesaDist<125){
        // A crumbling apron, low enough to cross in high range, with lateral
        // rolls, shallow cuts and pockets of firmer weathered sandstone.
        float amount=smooth(3,21,mesaDist)*smooth(125,74,mesaDist);
        h+=amount*(.81f*noise(p*.052f)+.224f*detail+.054f*noise(p*.49f));
        exposure+=amount*.41f*smooth(.27f,.82f,shelf);
    }
    V2 pass=p-bases[2];float distance=len(pass);
    if(distance<235){
        // A broken rock balcony. The drop is diagonal to the dip of the beds,
        // so crossing a shelf obliquely articulates the two axles separately.
        float along=pass.z+.17f*pass.x;
        float collar=smooth(235,113,distance);
        float ripple=2.1f*arid+.95f*noise(p*.047f)+.38f*detail;
        float angle=along+1.79f*ripple-.23f*pass.x;
        float apron=17.8f-14.4f*smooth(-4,48,angle)-5.36f*smooth(30,95,along);
        apron+=ripple+1.8f*warp+smooth(11,43,abs(pass.x-9))*6.f;
        float feature=noise(p*.079f+V2(63.f,21.f))+.45f*noise(p*.23f);
        float broken=smooth(-.16f,.51f,feature);
        apron+=.57f*broken+.27f*noise(p*.18f)+.094f*noise(p*.42f);
        apron+=.37f*smooth(.39f,.76f,fract((angle+32)*.085f))-.38f*smooth(.82f,.99f,fract((angle+32)*.085f));
        h=mix(h,apron,collar*.91f);
        exposure=mix(exposure,.055f+.59f*broken,collar*.78f);
    }
    for(int i=0;i<3;i++){
        float l=len(p-bases[i]);
        if(l<17){
            // Only the small patch directly under a new vehicle is flattened.
            float anchor=i==0?-5.35f:i==1?-5.36f:16.1f;
            h=mix(anchor+.03f*detail,h,smooth(i==2?3:2,17,l));
        }
    }
    float g=len(p);
    if(g<60){
        float pad=garageY+noise(p*.45f)*.041f+noise(p*.115f)*.19f+.025f*p.z-.024f*p.x;
        pad+=.253f*smooth(1.64f,0,len(p-V2(-1.1f,1.46f)));
        h=mix(pad,h,smooth(7,60,g));
        rocks*=smooth(6,17,g);
    }
    V2 q=p-bases[3];float radial=len(q);
    if(radial<390){
        // An exposed folded ridge. Its asymmetric shelves provide choices
        // between a technical spine and gentler descents across the flank.
        float axis=10.f*wave(.0056f*q.z+.5f)-2.61f*wave(q.z*.014f+.5f);
        float crossSlope=abs(q.x-axis);
        float crest=8.9f+warp*3.83f+2.2f*wave(q.z*.012f);
        float drop=max(0,crossSlope-crest);
        float spine=113.f-abs(q.z+54.f)*.217f;
        spine+=9*warp+4.4f*arid+2.4f*ripple;
        float hardness=.73f+.20f*noise(p*.025f);
        float ledge=spine-1.5f*sq(sat(crossSlope/crest))-hardness*drop;
        ledge-=7.f*smooth(4.f,13.f,drop)+4.9f*smooth(24.f,33.f,drop);
        float floorH=13+9*macro+6*warp+1.53f*ripple;
        float shelfNoise=noise(p*.165f)+.52f*noise(p*.326f);
        float high=max(floorH,ledge)+detail*.46f+.48f*smooth(.07f,.54f,shelfNoise);
        high+=.14f*noise(p*.42f)+.038f*noise(p*.92f);
        float w=smooth(390,228,radial);
        h=mix(h,high,w);
        exposure=mix(exposure,sat(.32f+.14f*shelfNoise+.48f*smooth(0,6,drop)),w);
    }
    return {h,dune,sat(exposure+red*.27f+smooth(24,110,m)*.94f),sat((1-gravel)*.6f+.27f+.5f*dune-red*.17f)};
}
// Direct-mapped cache for the tyre queries. Distant rendering uses independent
// scratch space and can never evict an active contact patch.
struct CacheEntry{int x,z;Sample value;bool valid;};
CacheEntry cache[128*128];
inline Sample read(int x,int z){
    CacheEntry& v=cache[(x&127)+128*(z&127)];
    if(!v.valid||v.x!=x||v.z!=z)v={x,z,evaluate({x*Step,z*Step}),true};
    return v.value;
}
inline float height(V2 p){
    float x=p.x/Step,z=p.z/Step;int i=int(floor(x)),j=int(floor(z));x-=i;z-=j;
    float a=read(i+1,j).h,b=read(i,j+1).h;
    if(x+z<=1){float h=read(i,j).h;return h+(a-h)*x+(b-h)*z;}
    float h=read(i+1,j+1).h;return h+(a-h)*(1-z)+(b-h)*(1-x);
}
inline V3 point(V2 p,float dy=0){return {p,height(p)+dy};}
inline V3 normal(V2 p,float r=.48f){
    return unit(V3(height(p-V2(r,0))-height(p+V2(r,0)),2*r,height(p-V2(0,r))-height(p+V2(0,r))));
}
inline int surface(V2 p){
    Sample c=read(int(floor(p.x/Step+.5f)),int(floor(p.z/Step+.5f)));
    return c.rock>.38f?1:c.soil>.635f?2:0;
}
}
