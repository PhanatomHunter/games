#pragma once
#include "rock.hpp"
#include "flora.hpp"
#include "arch-data.hpp"

namespace model {
using namespace land;
// Called directly after the local high-detail rock is built. Keep its faces
// in the physics cache, independently of the mutable renderer scratch space.
void solid(V2 centre,float fallbackRadius,V2 axis,float aspect,bool overhang=false){
    int first=sim::facetCount;
    if(ni/3+first>sim::MaxFacets){
        sim::obstacle(centre,axis,fallbackRadius,box.lo.y,box.hi.y,aspect);
        return;
    }
    float bound=0;
    for(u32 k=0;k<nv;k++){
        V2 d=verts[k].p.xz()-centre;
        bound=max(bound,dot(d,d));
    }
    for(u32 k=0;k<ni;k+=3){
        V3 a=verts[indices[k]].p,b=verts[indices[k+1]].p,c=verts[indices[k+2]].p;
        V3 n=cross(b-a,c-a);
        if(dot(n,n)<.000000001f)continue;
        V3 lo{min(a.x,min(b.x,c.x)),min(a.y,min(b.y,c.y)),min(a.z,min(b.z,c.z))};
        V3 hi{max(a.x,max(b.x,c.x)),max(a.y,max(b.y,c.y)),max(a.z,max(b.z,c.z))};
        sim::facets[sim::facetCount++]={a,b,c,lo,hi};
    }
    if(!overhang){
        sim::obstacle(centre,axis,sqrt(bound),box.lo.y,box.hi.y,aspect,first,sim::facetCount-first);
        return;
    }
    // Split the open span into short batches. The camera and collision
    // solver can then query the actual hole in the rock very cheaply.
    for(int j=first;j<sim::facetCount;j+=144){
        int last=j+144<sim::facetCount?j+144:sim::facetCount;
        V3 lo=sim::facets[j].lo,hi=sim::facets[j].hi;
        for(int k=j+1;k<last;k++){
            const auto& t=sim::facets[k];
            lo={min(lo.x,t.lo.x),min(lo.y,t.lo.y),min(lo.z,t.lo.z)};
            hi={max(hi.x,t.hi.x),max(hi.y,t.hi.y),max(hi.z,t.hi.z)};
        }
        if(sim::obstacleCount>=2048)break;
        sim::obstacle((lo+hi).xz()*.5f,axis,len((hi-lo).xz())*.5f,lo.y,hi.y,1,j,last-j);
        sim::obstacles[sim::obstacleCount-1].overhang=true;
    }
}
constexpr V2 archCentre(134,264);
void rockArch(){
    u32 base=nv;
    V2 across(.434f,-.901f),forward(.901f,.434f);
    float altitude=height(archCentre);
    for(const auto& v:arch_data::points){
        float lateral=(v[2]/32768.f+.015f)*66;
        float along=-(v[0]/32768.f+.251f)*39;
        float h=(v[1]/32768.f+.14f)*46;
        V2 pos=archCentre+across*lateral+forward*along;
        // Bury the original plinth and seat each foot on the terrain.
        float floor=h>=10?altitude:mix(height(pos),altitude,smooth(0,10,h));
        V3 n=unit(V3(across*(v[5]/66.f)-forward*(v[3]/39.f),v[4]/46.f));
        float tone=.86f+.13f*smooth(-.05f,.87f,n.y)+.08f*smooth(0,12,h);
        vertex({pos,floor+h},n,rgb(0xffdebc)*tone,Stone,{},18.f);
    }
    const auto& f=arch_data::faces;
    for(u32 j=0;j<sizeof(f)/sizeof(f[0]);j+=3)
        triangle(base+f[j],base+f[j+1],base+f[j+2]);
}
struct Populate{
    int lod;
    bool physics;
    V2 around;
    void slab(V2 p,float r,float h,u32 seed){
        if(physics&&len(p-around)>r*1.64f+Tile*1.04f)return;
        Rng pr(seed^0x71bb598fu);
        V2 axis=pr.direction();
        float aspect=pr(.54f,.91f);
        if(physics){
            if(h>.49f){
                begin();
                boulder({p,r,h,seed},axis,aspect,point(p,h*.012f));
                solid(p,r,axis,aspect);
            }else if(h>.112f&&sim::stoneCount<256){
                sim::stones[sim::stoneCount++]={p,axis,r,0,h*.82f,aspect};
            }
        }else if(lod==0||(lod==1&&r>.39f)||(lod==2&&r>1.73f)){
            boulder({p,r,h,seed},axis,aspect,point(p,h*.012f));
        }
    }
    void bluff(V2 p,float r,float h,u32 seed,float erosion=0){
        if(physics&&len(p-around)>r*(1.63f+1.26f*erosion)+Tile*1.04f)return;
        if(!physics&&((lod>=5&&h<11)||(lod>=4&&h<6)))return;
        if(physics){begin();outcrop({p,r,h,seed},0,erosion);solid(p,r,{1,0},.95f);return;}
        outcrop({p,r,h,seed},lod,erosion);
    }
    void formation(V2 centre,float scale,float elevation,u32 seed,bool weathered=false){
        Rng rng(seed);
        Rng wear(hash(seed+821u)|1u);
        float degree=weathered?wear(.41f,.97f):0;
        bluff(centre,scale,elevation,rng.bits(),degree);
        V2 line=rng.direction();
        // Eroded pillars and broken talus share a strata line, but not a footprint.
        for(int i=0;i<8;i++){
            float f=i%2?1.f:-1.f;
            V2 q=centre+line*(scale*(.6f+.13f*i)*f)+line.perp()*rng(-.64f,.64f)*scale;
            float r=rng(.39f,.84f)*scale;
            float h=elevation*rng(.52f,1.035f)*(1.f-i*.022f);
            u32 id=rng.bits();
            if(weathered){
                h*=wear(.53f,1.04f)*(1.f-.042f*i);
                r*=wear(.95f,1.22f);
            }
            if(lod<=4||i<(weathered?7:4))bluff(q,r,h,id,degree*.69f);
        }
        if(lod>3&&(!weathered||lod>5))return;
        for(int i=0;i<13;i++){
            V2 dir=rng.direction();
            V2 q=centre+dir*rng(.78f,1.37f)*scale;
            float r=scale*rng(.14f,.44f);
            float h=elevation*rng(.19f,.72f);
            u32 id=rng.bits();
            if(lod<=3||i<6)bluff(q,r,h,id,degree*.65f);
            if(lod<3){
                Rng talus(rng.s^779u);
                for(int k=0;k<4;k++){
                    V2 foot=q+dir*talus(.14f,.69f)*scale+talus.direction()*scale*.135f;
                    float a=scale*talus(.051f,.207f);
                    slab(foot,a,talus(.44f,1.06f)*a,talus.bits());
                }
            }
        }
    }
    void geology(int x,int z){
        if(x==tile(archCentre.x)&&z==tile(archCentre.z)&&(!physics||len(around-archCentre)<96)){
            if(physics)begin();
            rockArch();
            if(physics)solid(archCentre,36,{1,0},1,true);
        }
        auto landmark=[&](V2 p,float r,float h,u32 id){
            if(tile(p.x)==x&&tile(p.z)==z)formation(p,r,h,id);
        };
        // Strong silhouettes around the three spawn sites, without artificial borders.
        landmark({153,-41},25,34,166);landmark({23,-179},25,41,533);
        landmark({188,-229},17,34,334578);landmark({-122,-93},21,45,7531);
        landmark({-92,192},18,37,5107);landmark({101,213},25,39,9732);
        landmark({-156,351},28,47,7182);landmark({174,388},32,58,361);
        landmark({35,526},22,55,2741);landmark({-776,526},16,44,682);
        landmark({-948,478},26,66,1562);landmark({-911,621},21,53,9665);
        landmark({-784,694},20,40,5368);landmark({-823,351},16,44,45734);
        landmark({462,-739},23,57,92242);landmark({185,-667},18,44,231786);
        landmark({354,-476},24,46,3720);landmark({382,-963},22,58,6671);
        // A narrow passage in the foreground, tall fins and a free-standing
        // column beyond it create depth without delineating a route.
        landmark({36,153},8.1f,21.6f,16342);
        landmark({-33,159},8.84f,20.4f,612);
        landmark({-841,470},9.1f,27.f,31748);
        landmark({-895,483},10.7f,30.f,8904);
        landmark({-897,518},8.f,21.f,6033);
        landmark({-824,497},9.3f,27.f,98819);
        landmark({-787,567},13.f,29.f,414286);
        landmark({-703,829},32.f,67.f,90981);
        if(x==tile(-836)&&z==tile(538)){
            bluff({-836,538},6.7f,26.3f,23786);
            bluff({-835,539},4.87f,28.8f,19279);
            bluff({-839,536},4.3f,13.9f,188921);
            bluff({-829,537},5.3f,8.1f,78191);
            bluff({-844,540},5.1f,6.8f,97334);
        }
        if(x==tile(-16)&&z==tile(223)){
            bluff({-16,223},5.2f,18.7f,982144);
            bluff({-18,225},4.1f,13.3f,33417);
            bluff({-13,221},3.2f,5.6f,84178);
        }
        if(x%3!=0||z%3!=0)return;
        auto m=massif(x/3,z/3);
        if(m.seed)formation(m.p,m.radius,m.elevation,m.seed,true);
    }
    bool allowed(V2 q,float r){
        if(len(q)<10+r)return false;
        for(int i=0;i<4;i++){
            V2 delta=q-bases[i],d=unit(facing[i]);
            float t=dot(delta,d);
            if(len(delta)<11+r||(t>=0&&t<92&&abs(dot(delta,d.perp()))<6+r))return false;
        }
        return true;
    }
    void vegetation(int x,int z){
        V2 start(x*Tile,z*Tile),mid=centre(x,z);
        float climate=zone(mid);
        float water=(1-smooth(.08f,.57f,climate))*(.81f+.26f*noise(mid*.013f)+.17f*smooth(.2f,-.41f,climate));
        if(water<.008f)return;
        Rng treeRng(cellSeed(x,z,623589));
        int count=int(water*treeRng(1.66f,4.63f)+.33f);
        auto putTree=[&](V2 p,float h,int kind){
            if(physics){
                sim::obstacle(p,{1,0},h*.242f,height(p)-.58f,height(p)+4*h,1.f);
            }else plant(kind,p,h,treeRng);
        };
        for(int i=0;i<count;i++){
            V2 p=start+V2(treeRng.f(),treeRng.f())*Tile;
            float h=treeRng(.68f,1.29f);int kind=2+int(treeRng.f()*4);
            V2 d=p-archCentre,edge(.434f,-.901f);
            float lateral=dot(d,edge);
            if(abs(lateral)<6.7f&&len(d)<39)p=p+edge*((lateral>0?9.71f:-9.71f)-lateral);
            if(!allowed(p,1.21f)||len(p)<29||normal(p,1.5f).y<.875f)continue;
            u32 k=treeRng.s;
            putTree(p,h,kind);
            treeRng.s=k;
        }
        if(x==0&&z==2){putTree({12,143},1.11f,2);putTree({23,137},.96f,3);}
        if(x==-1&&z==3)putTree({-11,153},.68f,4);
        if(x==-18&&z==10)putTree({-863,484},.83f,5);
        if(physics||lod>2)return;
        Rng sage(cellSeed(x,z,607191));
        int total=int(water*(lod==2?20:32));
        for(int i=0;i<total;i++){
            V2 p=start+V2(sage.f(),sage.f())*Tile;
            if(len(p)<5.06f)continue;
            float scale=sage(.40f,1.06f);
            plant(1,p,scale,sage);
            if(sage.f()<.33f){
                V2 d=sage.direction();
                plant(1,p+d*scale*1.07f,scale*.67f,sage);
                plant(1,p+d.perp()*scale*.82f,scale*.48f,sage);
            }
        }
        if(lod>1)return;
        // Tufts grow in patches. Stony areas remain bare between the patches.
        Rng clump(cellSeed(x,z,5155851));
        int groups=int(water*(lod==0?81:58));
        for(int j=0;j<groups;j++){
            V2 p=start+V2(clump.f(),clump.f())*Tile;
            float density=clump(.72f,1.14f);
            int count=int((lod==0?28:20)*density);
            Rng patch(clump.bits());
            for(int i=0;i<count;i++){
                V2 q=p+patch.direction()*patch(0,3.82f);
                if(len(q)<4.16f)continue;
                plant(0,q,patch(.294f,.84f)*density,patch);
            }
        }
    }
    void scatter(int x,int z){
        V2 start(x*Tile,z*Tile),mid=centre(x,z);
        float climate=zone(mid),dune=smooth(.2f,.81f,climate),red=smooth(.1f,-.74f,climate);
        Rng rng(cellSeed(x,z,810973));
        float density=clamp(.64f+.34f*noise(mid*.013f),.21f,1);
        if(red>.53f&&wash(mid)<59)density*=.57f;
        int count=int((1.1f+rng.f()*5.4f+red*3.52f)*density*(1-dune*.99f));
        for(int i=0;i<count;i++){
            V2 p=start+V2(rng.f(),rng.f())*Tile;
            float r=rng(.44f,1.15f)+sq(rng.f())*(1.76f+red*1.77f);
            float h=r*rng(.53f,1.27f);
            if(!allowed(p,r))continue;
            slab(p,r,h,rng.bits());
            for(int j=0;j<4;j++){
                V2 q=p+rng.direction()*r*rng(.81f,1.95f);
                float a=r*rng(.095f,.55f);
                if(allowed(q,a))slab(q,a,a*rng(.36f,1.f),rng.bits());
            }
        }
        Rng small(cellSeed(x,z,46091));
        for(int i=0;i<int((4+8*density+6*red)*(1-dune));i++){
            V2 q=start+V2(small.f(),small.f())*Tile;
            float a=small(.19f,.53f);
            if(len(q)>=4)slab(q,a,a*small(.31f,.84f),small.bits());
        }
        if(x==tile(bases[3].x)&&z==tile(bases[3].z)){
            slab(bases[3]+V2(.4f,8.7f),.73f,.31f,4421);
            slab(bases[3]+V2(3.1f,12.4f),.92f,.36f,8807);
            slab(bases[3]+V2(-1.2f,14.6f),.85f,.30f,9084);
        }
        if(x==0&&z==0){
            slab({-4.1f,-2.9f},.59f,.32f,832);
            slab({-.88f,4.45f},.52f,.24f,769);
            slab({1.15f,-5.03f},.89f,.62f,331);
            slab({3.41f,2.71f},.68f,.45f,1233);
            slab({4.54f,-3.59f},1.73f,1.08f,567);
            slab({-1.2f,-6.9f},1.12f,.54f,7781);
            slab({-6.2f,-.71f},1.26f,.64f,1214);
        }
        if(physics||lod>1)return;
        Rng plant(cellSeed(x,z,928337));
        int total=int((14+26*density)*(1-dune*.975f));
        if(lod==1)total/=3;
        for(int i=0;i<total;i++){
            V2 p=start+V2(plant.f(),plant.f())*Tile;
            if(len(p)<4.6f)continue;
            float a=plant(.23f,.79f);
            if(plant.f()<(red>.64f?.024f:.013f)&&len(p)>28)cactus(plant,point(p),plant(2.2f,4.27f));
            else {
                bool agave=plant.f()<.28f;
                shrub(plant,point(p),a,agave);
                if(lod==0&&!agave){
                    for(int j=0;j<2;j++)shrub(plant,point(p+plant.direction()*a*.6f),a*plant(.46f,.82f),false);
                }
            }
        }
        if(x==0&&z==0){
            constexpr V2 mixin[]={{-1.28f,4.33f},{-1.f,4.11f},{-4.67f,-1.38f},{-4.54f,-1.67f},{-4.47f,-1.36f},{-1.03f,-4.15f},{2.17f,-2.96f}};
            for(V2 q:mixin)shrub(plant,point(q),plant(.25f,.48f),plant.f()<.34f);
        }
        if(lod>0)return;
        Rng chips(cellSeed(x,z,873714));
        for(int i=0;i<int((188+274*density)*(1-dune*.917f));i++){
            V2 p=start+V2(chips.f(),chips.f())*Tile;
            float a=chips(.033f,.174f);chip(chips,point(p,-.21f*a),a);
            if(chips.f()<.27f){
                for(int j=0;j<4;j++){
                    V2 q=p+chips.direction()*chips(.11f,1.26f);
                    float size=a*chips(.25f,.8f);chip(chips,point(q,-.18f*size),size);
                }
            }
        }
        if(x==0&&z==0){
            for(int i=0;i<216;i++){
                V2 q=chips.direction()*chips(1.93f,9.3f);
                float a=.021f+sq(chips.f())*.116f;chip(chips,point(q,-.14f*a),a);
            }
        }
    }
};
}
namespace sim {
void stonesNear(V2 pos){
    static int x0=123456789,z0=123456789;
    int tx=land::tile(pos.x),tz=land::tile(pos.z);
    V2 offset=pos-land::centre(x0,z0);
    if(abs(offset.x)<29.6f&&abs(offset.z)<29.6f)return;
    x0=tx;z0=tz;obstacleCount=stoneCount=facetCount=0;
    model::Populate local{0,true,land::centre(tx,tz)};
    for(int i=tx-3;i<=tx+3;i++)for(int j=tz-3;j<=tz+3;j++){
        local.geology(i,j);
        if(i>=tx-1&&i<=tx+1&&j>=tz-1&&j<=tz+1){local.scatter(i,j);local.vegetation(i,j);}
    }
}
}
EXPOSE(buildTile) int buildTile(int tx,int tz,int lod,int span){
    using namespace model;
    begin();numPlants=0;
    if(lod<0||lod>7||span<=0||span>(1<<lod)||span>16)return 0;
    groundMesh(tx,tz,lod,span);
    Populate site{lod,false,{}};
    for(int x=tx;x<tx+span;x++)for(int z=tz;z<tz+span;z++){
        site.geology(x,z);
        if(lod<=3)site.vegetation(x,z);
        if(lod<3)site.scatter(x,z);
    }
    return ni;
}
