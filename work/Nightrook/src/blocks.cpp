#include "../../Engine/Render/stacked_bays.hpp"
#include "../../Engine/Render/cloud_volume.hpp"
using namespace gamegpt::bays;
#include "../../Engine/Render/street_radiance.hpp"
#include "facade_layout.hpp"
#include "outbuildings.hpp"
using namespace nightrook;
static Stream out;
static Radiance<88,76,88> fieldLight;
extern "C" {
 void* light_index(){return fieldLight.direct;}
 void* emitter_records(){return fieldLight.emitters;}
 void* emitter_shapes(){return out.emitters;}
 void* lamp_records(){return fieldLight.lamps;}
 int active_lights(){return fieldLight.active;}
 void clear_probes(){fieldLight.clear();}
 void light_block(int x,int y,int z,int nb,int nl){fieldLight.add(out,x,y,z,nb,nl);}
 void* resolve_probes(){return fieldLight.resolve();}
}
static unsigned char field[64*64*64];
extern "C" {
unsigned char* mist(){gamegpt::cloud::fill<64>(field,761);return field;}
Batch* boxes(){return out.boxes;}
Batch* machines(){return out.machines;}
AABB* solids(){return out.bounds;}
Lamp* lights(){return out.lights;}
int box_capacity(){return Stream::maxBoxes;}
int light_capacity(){return Stream::maxLights;}
int solid_capacity(){return Stream::maxBounds;}
int machine_capacity(){return Stream::maxMachines;}
int nm(){return out.mounts;}
int ns(){return out.solids;}
int nl(){return out.bulbs;}
}
// Each run refers back to the exact rendered panels and to one broad-phase
// solid. Store indices, since Course::fit can still rescale a room afterwards.
struct RoofRun { float solid, first, count, stride, type; };
static RoofRun roofRuns[256];
static int runCount;
static void registerRoof(int first, int panels, int stride, int type){
    if(runCount>=256 || !out.solids || first<0 || first+(panels-1)*stride>=out.count) return;
    roofRuns[runCount++]={float(out.solids-1),float(first),float(panels),float(stride),float(type)};
}
extern "C" void* roof_runs(){return roofRuns;}
extern "C" int roof_count(){return runCount;}
// Record the glass and area lights belonging to each address, before
// batching separates them by material. The same address survives LOD swaps.
struct HomeRun { unsigned short first,end,light,limit,slot; };
static HomeRun homes[512];
static int homeCount;
extern "C" void* home_runs(){return homes;}
extern "C" int home_count(){return homeCount;}
static void registerHome(Course start,Address address,u32 salt=8031){
    if(homeCount>=512)return;
    using index=unsigned short;
    homes[homeCount++]={index(start.first),index(out.count),index(start.lights),
                        index(out.bulbs),index(1+int(address.rnd(salt)*16383.f)%16383)};
}
static void room(Front f,Address p,float w,float depth,int lod,float roomLimit=0.f){
    auto r=[&](int k){return p.rnd(k);};
    const int litTiles[]={0,2,3,4,6,8,9,11,12,13,14};
    const int darkTiles[]={1,7,10,15,5};
    // Market runs follow different floors in neighbouring stacks. Keep
    // the same trade addresses when a block changes detail level.
    Address strip{p.x,p.y>>4,p.z,45063u};
    int floor=int(p.y&15u),street=7+int(strip.rnd(77)*5);
    bool trade=floor>=street&&floor<street+3;
    bool warm=r(1)<(trade?.705f:.327f);
    int tile=warm?litTiles[(int(11*r(2))+int((p.x+1u)*5u%11u))%11]:darkTiles[int(5*r(2))];
    float v=warm?.34f+2.18f*r(4)*r(4):.32f+.72f*r(5);
    float tint=r(6);
    bool open=r(7)<.485f, balcony=r(8)<.366f;
    float hood=.257f+1.56f*r(9),roof=2.812f+.386f*r(26);
    bool tin=r(34)<(balcony?.86f:.66f);
    // A glazed kitchen built on the outer edge of the masonry room.
    float oriel=open&&r(106)<.68f?minimum(roomLimit,.59f+1.19f*r(108)):0;
    float mainWall=depth;
    if(oriel<.49f)oriel=0;
    if(oriel>0)balcony=false;
    float side=r(14)>.5f?1:-1;
    float nd=depth+.16f;
    // The low four bits select the elevation. Bit 4 reserves its opening
    // for an inset glass mesh. Signed power identifies lit/unlit rooms at
    // every detail level without inferring occupancy from texel colours.
    // The frosted sash in elevation 5 has a dim light behind its blinds.
    float frontPower=warm?v:(tile==5&&!open?.32f*v:-v);
    f.add(1,0,1.625f,depth*.5f-.08f,w,3.25f,nd,float(tile+(open?16:0)),frontPower,0,tint);
    f.solid(0,1.625f,depth*.5f-.08f,w,3.25f,nd);
    const float win=w*(.488f+.354f*r(19)),u=side*(w-win)*(.332f*r(67));
    depth+=oriel;
    if(open)f.add(2,u,1.79f,depth+.042f,win,1.81f,.064f,int(r(20)*16),warm?v*1.36f:-.9f,0,tint);
    if(oriel>0){
        float half=win*.5f+.054f;
        for(int s=-1;s<=1;s+=2){
            Front back{out,f.X(u+half*s,mainWall+.5f*oriel),f.y,f.Z(u+half*s,mainWall+.5f*oriel),
                       -s*f.sn,s*f.cs,(f.dir+s+4)%4};
            // Light is always derived from the parallax room, even on the
            // narrow glass returns seen at a glancing flight angle.
            back.add(2,0,1.786f,0,oriel+.013f,1.792f,.069f,int(r(20)*16),warm?v*.83f:-.91f,0,tint);
            back.add(0,0,.45f,0,oriel+.022f,.912f,.1f,r(10),1,0,tint);
            back.add(3,0,2.732f,0,oriel+.23f,.139f,.17f);
            if(lod<2){
                back.add(3,0,1.782f,.057f,.046f,1.87f,.045f);
                back.add(3,0,2.34f,.053f,oriel+.01f,.052f,.047f);
                back.add(3,0,.847f,.058f,oriel+.041f,.071f,.086f,0,1.96f);
            }
        }
        f.add(0,u,.022f,mainWall+.5f*oriel,win+.315f,.152f,oriel+.41f,.642f,1,0,tint);
        f.add(4,u,2.812f,mainWall+.52f*oriel,win+.321f,.086f,oriel+.443f,.37f,.92f,.037f,tint);
        f.solid(u,1.419f,mainWall+.5f*oriel,win+.181f,2.844f,oriel+.235f);
    }
    if(open){
        // In a long home there can be a whole second room beyond the
        // main sash, on the broadest uninterrupted length of masonry.
        float gap=.5f*(w-win)+mag(u);
        float hand=u<0?1.f:-1.f;
        if(gap>1.36f){
            float x=hand*(.5f*w-.5f*gap);
            Front annex{out,f.X(x,mainWall),f.y,f.Z(x,mainWall),f.cs,f.sn,f.dir};
            serviceBay(annex,p,gap,hand,lod,warm,v);
        }
    }
    if(trade&&warm){
        // The marked lights seed the larger fog volume, even in far blocks.
        float x=side*w*.249f,h=2.34f,off=depth+hood*.79f;
        f.add(6,x,h,off,.219f,.229f,.219f,0,1,0,1.f);
        if(lod<2){
            f.add(3,x,2.618f,off,.021f,.536f,.021f);
            f.add(3,x,2.875f,(off+depth)*.5f,.041f,.045f,off-depth+.06f);
            f.add(3,x,h+.078f,off,.438f,.055f,.391f,0,1.71f);
            f.glow(x,h-.042f,off,2.67f);
        }
    }
    if(lod>=2)return;
    if(tin){
        // Wide canopies are patched in two campaigns. Each half has a
        // separate lip, hanging ties, frame, pitch and collision pad.
        bool split=w>4.42f&&r(4024)<.68f;
        float join=split?w*(r(4025)-.5f)*.374f:w*.5f;
        for(int j=0;j<=(split?1:0);j++){
            float lo=j==0?-.5f*w:join,hi=j==0?join:.5f*w;
            float sw=hi-lo,c=(lo+hi)*.5f;
            bool old=!split||((c>0)==(side>0));
            float len=hood*(old?1.f:.51f+.724f*r(4027));
            float h=roof+(old?0.f:.086f+.105f*r(4026));
            float slope=old?.085f+r(16)*.14f:.061f+r(4028)*.269f;
            float tone=old?tint:r(4029);
            f.add(4,c,h,depth+len*.39f,sw+.16f,.064f,len*1.27f,r(32+j),.75f+r(15+j)*.45f,slope,tone);
            f.solid(c,h-.03f,depth+len*.49f,sw+.12f,.17f,len);
            if(len>1.36f && sw>2.18f && slope<.21f) registerRoof(out.count-1,1,1,2);
            f.add(3,c,h-.628f*len*slope-.027f,depth+len*1.014f,sw+.144f,.052f,.057f,0,1.21f);
            if(!lod){
                if(r(780+j)<.51f){
                    for(int a=-1;a<=1;a+=2)f.add(3,c+a*sw*.389f,h-.41f,depth+len*.86f,.026f,.802f,.032f);
                    f.add(3,c,h-.78f,depth+len*.86f,sw*.795f,.03f,.033f);
                }
                for(int a=-1;a<=1;a+=2)f.add(3,c+a*sw*.41f,h-len*.286f,depth+len*.404f,.037f,.03f,len,0,1,-.442f);
                f.add(3,c,h-.065f,depth+len*.72f,sw,.045f,.054f);
                int ribs=sw<3.6f?2:4;
                for(int a=0;a<=ribs;a++)f.add(3,c+sw*(float(a)/ribs-.5f)*.877f,h-.014f,depth+len*.39f,.021f,.062f,len*1.22f,r(32),1.06f,slope,tone);
            }
        }
    }
    if(depth>2.035f){
        // C-channel beams and the lip of a slab remain visible from below.
        float underside=mainWall*.5f;
        f.add(0,0,.046f,underside,w+.126f,.169f,mainWall+.196f,r(152),1,0,tint);
        for(int k=-1;k<=1;k+=2){
            f.add(3,k*w*.374f,-.077f,underside,.134f,.21f,mainWall+.18f,.25f,1.67f);
            if(!lod&&mainWall>3.4f)f.add(3,k*w*.374f,-.487f,mainWall*.714f,.076f,.118f,1.65f,.08f,1.72f,-.535f);
        }
        f.add(3,0,-.062f,mainWall+.036f,w+.167f,.125f,.109f,.6f,1.54f);
    }
    if(warm) f.glow(open?u:.07f,1.87f,depth+.44f,.61f+v*.62f,open?win:w*.71f,1.66f);
    if(open){
        f.add(0,u,.43f,depth+.062f,win+.24f,.87f,.28f,r(10),1,0,tint);
        for(int a=-1;a<=1;a+=2) f.add(3,u+a*(win*.5f+.042f),1.82f,depth+.18f,.086f,1.93f,.42f,0,1,0,tint);
        f.add(3,u,2.745f,depth+.14f,win+.24f,.13f,.49f);
        f.add(0,u,.879f,depth+.19f,win+.32f,.099f,.52f,r(10),1,0,tint);
        int panes=2+int(win*.61f+r(18)*2.7f);
        for(int i=1;i<panes;i++) f.add(3,u+win*(float(i)/panes-.5f),1.81f,depth+.293f,.041f,1.85f,.062f,tint);
        float transom=r(847)>.22f?2.13f+.284f*r(836):1.316f;
        f.add(3,u,transom,depth+.293f,win,.047f,.061f,tint);
        if(!lod&&win>3.2f){
            float strip=u+win*(float(panes/2)/panes-.5f);
            f.add(3,strip,1.786f,depth+.277f,.106f,1.89f,.11f,.45f,1.37f);
        }
    }
    float ledge=.88f+r(41)*.5f;
    if(balcony){
        f.add(0,0,.02f,depth+ledge*.5f,w+.12f,.14f,ledge+.18f,r(45),.52f);
        f.solid(0,.12f,depth+ledge*.5f,w,.32f,ledge);
        if(r(787)<.212f){
            float scale=.83f+.27f*r(786);
            f.add(12,-side*w*.31f,.94f+scale*.91f,depth+ledge,scale,scale,scale,0,.62f+.37f*r(394));
            f.add(3,-side*w*.31f,1.009f,depth+ledge,.37f,.071f,.47f,.24f);
        }
        f.add(3,0,1.015f,depth+ledge,w,.05f,.055f);
        f.add(3,0,.605f,depth+ledge,w,.032f,.03f);
        int n=lod==0?11:4;
        for(int i=0;i<=n;i++)f.add(3,(w-.06f)*(float(i)/n-.5f),.543f,depth+ledge,.029f,.96f,.029f);
        for(int a=-1;a<=1;a+=2)f.add(3,a*(w*.5f-.03f),1.015f,depth+ledge*.5f,.047f,.055f,ledge);
    }
    if(r(37)<.31f && tin){
        float u=side*w*.361f,h=roof-.44f,off=depth+hood*.76f;
        bool red=r(36)<.48f;
        f.add(3,u,h+.212f,off,.028f,.39f,.028f);
        f.add(red?5:6,u,h,off,red?.318f:.159f,red?.436f:.191f,red?.318f:.159f,0,1);
        f.glow(u,h,off+.17f,red?-1.96f:2.48f);
        if(red){
            f.add(3,u,h-.21f,off,.175f,.037f,.169f);
            f.add(7,u,h-.327f,off,.027f,.23f,.027f,0,1,0,.03f);
        }
    }
    float pipeX=-side*(w*.5f-.06f);
    // The front and glass pair above is invariant across all three LODs.
    // Set the metalwork out from the actual wall or projecting reveal.
    float reveal=depth+(open?.355f:.029f);
    bool shop=warm&&(trade||r(647)<.578f);
    // Merchants prop up extra worktops and produce racks outside the glazing.
    bool worktop=trade&&warm&&r(926)<.51f;
    if(worktop&&!balcony){
        f.add(0,side*.93f,.019f,depth+.647f,1.69f,.14f,1.371f,.15f,.91f,0,tint);
        f.solid(side*.93f,.019f,depth+.647f,1.69f,.14f,1.371f);
    }
    if(!lod&&worktop){
        float z=depth+.827f,xc=side*.93f;
        f.add(3,xc,.86f,z,1.438f,.093f,.786f,0,2.46f);
        for(int j=-1;j<=1;j+=2)f.add(3,xc+.57f*j,.431f,z,.068f,.84f,.631f);
        // A few customers' stools, tins, stacked bamboo boxes and canopies.
        if(r(1004)<.29f)f.add(17,xc,.916f,z,.82f,1.1f,1,0,1.31f,0,tint);
        else for(int j=0;j<5;j++){
            float h=.11f+.341f*r(827+j),x=xc+(j-2.f)*.246f;
            float col=r(868+j)*.84f;
            f.add(8,x,.902f+h*.5f,z-.14f,.197f,h,.285f,0,.764f,0,col);
            if(r(928+j)<.641f)f.add(3,x,.908f+h,z-.14f,.232f,.052f,.292f,0,3.37f);
            if(r(963+j)<.52f)f.add(8,x,.96f,z+.178f,.183f,.115f,.188f,0,.85f,0,r(813+j));
        }
        if(r(1091)<.62f){
            f.add(3,xc,2.576f,z+.38f,1.613f,.033f,.046f);
            for(int k=0;k<4;k++){
                float h=.26f+.145f*r(1087+k);
                f.add(7,xc-.591f+.388f*k,2.579f-.5f*h,z+.38f,.379f,h,.021f,.94f,1,0,.107f);
            }
            for(int k=-1;k<=1;k+=2)f.add(3,xc+.732f*k,1.71f,z+.38f,.035f,1.754f,.035f);
        }
    }
    bool bars=!shop&&r(57)<(balcony?.113f:.361f);
    if(r(63)<.7f)f.add(3,pipeX,1.625f,depth+.102f,.083f,3.25f,.093f,0,1.76f);
    if(shop){
        float xc=(open?u:0)-side*(.279f+.39f*r(743));
        float wt=.87f+.24f*r(647);
        f.add(3,xc,.844f,reveal+.24f,1.81f,.085f,.57f,0,1.31f);
        if(!lod){
            if(r(946)<.312f)f.add(17,xc,.881f,reveal+.272f,wt,.58f+.46f*r(648),1,0,1.23f,0,tint);
            else if(r(946)<.84f)f.add(14,xc,.906f,reveal+.273f,wt,.85f+.57f*r(648),1,0,1.23f,0,tint);
            else{
                f.add(16,xc,1.339f,reveal+.046f,.832f,.92f,1,0,.76f,0,tint);
                for(int i=-2;i<=2;i++)f.add(8,xc+.32f*i,1.056f,reveal+.279f,.267f,.28f,.25f,0,.9f,0,r(761+i));
            }
            // Lamp on a short flex and an enamel reflector.
            float h=2.43f-.19f*r(663),p=xc-side*.492f;
            f.add(3,p,(h+2.82f)*.5f,reveal+.276f,.016f,2.83f-h,.016f);
            f.add(3,p,2.82f,(depth+reveal+.276f)*.5f,.028f,.027f,reveal+.33f-depth);
            f.add(6,p,h,reveal+.276f,.119f,.156f,.119f,0,.93f);
            f.add(3,p,h+.065f,reveal+.276f,.273f,.055f,.274f,0,2.22f);
        }
        f.glow(xc-side*.492f,2.26f-.19f*r(663),reveal+.316f,1.81f);
    }else if(bars&&!lod){
        f.add(16,open?u:0,1.31f,reveal,(open?win:w*.745f)*.46f,.92f+.77f*r(77),.73f+.41f*r(62),0,.71f,0,tint);
    }
    // Strengthen slab edges and support the hood with cantilever brackets.
    if(!lod&&!shop&&!bars&&r(881)<.36f){
        float x=(open?u:0)-side*.68f;
        f.add(3,x,.846f,reveal+.23f,1.63f,.084f,.496f,0,1.51f);
        f.add(17,x,.892f,reveal+.24f,.925f,.51f+.454f*r(882),1,0,1.49f,0,tint);
    }
    if(lod>0)return;
    if(r(63)<.7f){
        f.add(15,side<0?pipeX-.37f:pipeX,1.625f,depth+.157f,.94f,1.f,1.f,0,.76f,0,tint);
        f.add(3,pipeX,.114f,depth+.06f,.169f,.171f,.184f,.52f,1.43f);
    }
    if(r(249)<.68f){
        float drop=.17f+.57f*r(250);
        for(int k=0;k<9;k++){
            float s=(k+.5f)/9.f, x=w*(s-.5f);
            float height=(r(248)<.44f?2.87f:1.055f)-4*drop*s*(1-s);
            float slope=4*drop*(2*s-1)/w;
            out.box(f.X(x,depth+.24f),f.y+height,f.Z(x,depth+.24f),f.dir*1.5707963f,w/9.f*(1.046f+.5f*slope*slope),.019f,.02f,10,0,1,slope,0);
        }
    }
    if(r(40)<.434f && out.mounts<Stream::maxMachines){
        float u=side*(w*.5f-.51f),h=balcony?1.36f:.552f;
        out.machines[out.mounts++]={f.X(u,mainWall+.35f),f.y+h,f.Z(u,mainWall+.35f),float(f.dir),1,1,1,9,0,.79f+r(39)*.48f,0,tint};
    }
    if(r(61)<.306f && !shop){
        float off=depth+(balcony?ledge:.59f);
        float span=minimum(w*.853f,2.43f+r(158)*1.29f);
        float bias=(w-span)*.39f*(r(618)>.5f?-1.f:1.f);
        float h=1.24f+r(114)*.83f;
        for(int k=-1;k<=1;k+=2)f.add(3,bias+k*span*.5f,h,(depth+off)*.5f,.031f,.032f,off-depth+.068f);
        Front line{out,f.X(bias,0),f.y,f.Z(bias,0),f.cs,f.sn,f.dir};
        clothes(line,p,span,h,off);
    }
    if(balcony&&r(551)<.315f&&!worktop){
        float a=minimum(.81f+.21f*r(554),ledge*1.033f);
        f.add(18,-side*w*.158f,.092f,depth+ledge*.55f,a,a,a,0,1.39f,0,tint);
    }else if(balcony){
        for(int i=0;i<3;i++){
            float s=.21f+.28f*r(210+i), h=.24f+r(220+i)*.32f;
            float x=(i-1)*.44f+side*w*.19f,z=depth+ledge*(.46f+.18f*r(230+i));
            if(r(214+i)<.54f){
               f.add(8,x,.09f+h*.5f,z,s,h,s,r(116+i),.48f,0,r(252+i));
               f.add(3,x,.09f+h,z,s+.026f,.025f,s+.026f,r(246+i),2);
            }else{
               f.add(8,x,.235f,z,.34f,.303f,.34f,0,.64f,0,.076f);
               f.add(3,x,.37f,z,.384f,.052f,.384f,.5f,1.9f);
               for(int k=0;k<7;k++){
                   float a=(r(300+i*7+k)-.5f)*.43f,b=(r(330+i*7+k)-.5f)*.44f;
                   f.add(11,x+a,.443f+r(380+i*7+k)*.22f,z+b,.106f,.22f+r(430+i*7+k)*.31f,.14f,r(470+i*7+k),1.f,b*5,r(510+i*7+k));
               }
            }
        }
    }
}
#include "rooftops.hpp"
static int generate(u32 x,u32 y,u32 z,u32 seed,int lod,bool city){
    out.clear();deckCount=0;runCount=0;homeCount=0;
    const int baseStorey=int(y)*8;
    const int top=city?skyline(x,z,seed):baseStorey+9;
    if(baseStorey>=top)return 0;
    const int n=top-baseStorey<8?top-baseStorey:8;
    for(int l=0;l<n;l++){
        u32 fy=y*8u+l;
        Storey b=shell(x,fy,z,seed);
        float bottom=l*3.25f;
        out.box(b.x,bottom+1.625f,b.z,0,b.rx*2,3.25f,b.rz*2,0,0,.57f,0,.05f);
        out.bound(b.x,bottom+1.625f,b.z,b.rx*2,3.25f,b.rz*2);
        for(int r=0;r<4;r++){
            float cs=quadrant((r+1)%4),sn=quadrant(r);
            float length=2*(r%2?b.rz:b.rx), outer=r%2?b.rx:b.rz;
            Address a{x,u32(int(fy)>>2),z,seed+u32(r)*9963u};
            float parallel=cs*b.x-sn*b.z;
            float street=sn*b.x+cs*b.z+outer;
            if(city){
                Address walk{x,y,z,seed+4741u*unsigned(r+1)};
                int start=int(4*walk.rnd(177));
                if((l==start || l==start+4) && baseStorey+l+1<top){
                    Front platform{out,b.x+sn*outer,bottom+.19f,b.z+cs*outer,cs,sn,r};
                    serviceDeck(platform,Address{x,fy,z,walk.seed},street,length,lod);
                }
            }
            Row row=layOut(x,fy,z,seed,r,length,parallel,street);
            // A retreat of several metres exposes a maintenance terrace.
            Storey above=shell(x,fy+1,z,seed);
            float retreat=(b.x-above.x)*sn+(b.z-above.z)*cs+outer-(r%2?above.rx:above.rz);
            if(retreat>3.25f&&a.rnd(711)<.74f){
                float u=(a.rnd(733)-.5f)*length*.61f;
                Front roof{out,b.x+cs*u+sn*outer,bottom+3.25f,b.z-sn*u+cs*outer,cs,sn,r};
                roof.add(0,0,.04f,.53f,3.2f,.18f,3.84f,.5f,.96f,0,.77f);
                roof.add(13,0,.14f,1.14f,1,1,1,0,.71f);
                roof.solid(0,1.43f,1.14f,1.95f,2.69f,1.91f);
                roof.solid(0,.06f,.53f,3.2f,.22f,3.84f);
                roof.add(3,-1.43f,2.31f,2.15f,.043f,4.6f,.043f);
                roof.add(3,-1.43f,4.32f,2.15f,1.28f,.036f,.036f);
                for(int k=0;k<6;k++)roof.add(3,-1.96f+.21f*k,4.32f,2.15f,.021f,.021f,.53f+.083f*k);
            }
            // The two end dwellings leave a recessed right-angle joint.
            // Bolt stair landings and service risers into that recess.
            if(lod<2){
                Front joint{out,b.x+cs*length*.5f+sn*outer,bottom,b.z-sn*length*.5f+cs*outer,cs,sn,r};
                Address jointKey{x,fy,z,seed+u32(697+r)};
                float ext=.91f+jointKey.rnd(2)*.96f;
                if(a.rnd(894)<.72f){
                    joint.add(3,.17f,1.625f,.21f,.151f,3.31f,.147f,0,1.96f);
                    joint.add(3,.403f,1.625f,.128f,.065f,3.31f,.073f);
                    joint.add(3,.247f,.459f,.197f,.512f,.076f,.261f);
                    if(!lod&&jointKey.rnd(44)<.53f)joint.add(15,.064f,1.625f,.37f,1,1,1,0,.812f);
                }
                if(jointKey.rnd(32)<.68f){
                    joint.add(0,ext*.5f,.015f,ext*.5f,ext+.34f,.168f,ext+.27f,.11f,.75f,0,a.rnd(17));
                    joint.solid(ext*.5f,.015f,ext*.5f,ext+.34f,.168f,ext+.27f);
                    joint.add(3,ext, .55f,ext,.05f,1.05f,.055f);
                    for(int k=0;k<2;k++){
                        joint.add(3,ext*.5f,1.019f-k*.45f,ext,ext,.043f,.044f);
                        joint.add(3,ext,1.019f-k*.45f,ext*.5f,.043f,.044f,ext);
                    }
                    if(!lod&&jointKey.rnd(89)<.76f){
                        joint.add(8,ext*.61f,.385f,ext*.57f,.571f,.595f,.495f,.23f,.51f,0,a.rnd(917));
                        for(int k=0;k<4;k++)joint.add(3,ext*.61f,.153f+k*.162f,ext*.57f,.59f,.03f,.512f);
                    }
                }
                if(a.rnd(857)<.25f){
                    for(int k=0;k<2;k++)joint.add(3,.342f+.54f*k,1.625f,.573f,.047f,3.26f,.048f,0,1.84f);
                    if(!lod)for(int k=0;k<11;k++)joint.add(3,.611f,(k+.5f)*3.25f/11,.576f,.578f,.031f,.042f,0,1.76f);
                }
            }
            float higher=cs*above.x-sn*above.z;
            Row upper=layOut(x,fy+1,z,seed,r,2*(r%2?above.rz:above.rx),higher,street-retreat);
            for(int j=0;j<row.count;j++){
                auto lot=row.lots[j];
                float u=lot.left+.5f*lot.width;
                Address p{x,fy,z,seed+u32(r*23+j)*33391u};
                Front f{out,b.x+cs*u+sn*outer,bottom+lot.base,b.z-sn*u+cs*outer,cs,sn,r};
                Course start(out);
                room(f,p,lot.width+.046f,lot.depth,lod,13.89f-street-lot.depth);
                for(int s=-1;s<=1;s+=2) {
                    int k=j+s;
                    float blocked=(k>=0&&k<row.count)?row.lots[k].depth:0.f;
                    float clear=lot.depth-blocked-.14f;
                    if(clear<.93f)continue;
                    float edge=s*(lot.width*.5f+.029f),z0=lot.depth-.5f*clear-.08f;
                    Front side{out,f.X(edge,z0),f.y,f.Z(edge,z0),-s*f.sn,s*f.cs,(r+s+4)%4};
                    returnWall(side,p,clear,s,lod,seed);
                }
                start.fit(out,f.y,lot.height);
                registerHome(start,p);
                if(lod<2&&lot.depth>1.08f){
                    // Union of the homes above the usable middle of this roof.
                    // Check the next page at the same absolute storey key.
                    float top=0.f,mid=u+parallel,span=lot.width*.397f;
                    for(int k=0;k<upper.count;k++){
                        auto& q=upper.lots[k];
                        if(higher+q.left<mid+span&&higher+q.left+q.width>mid-span)
                            top=maximum(top,q.depth);
                    }
                    float space=minimum(lot.depth,lot.depth-top+retreat-.52f);
                    if(space>1.08f){
                        Front roof=f;roof.y+=lot.height;
                        terrace(roof,p,lot.width,lot.depth,space,lod);
                    }
                }
            }
        }
    }
    if(city&&baseStorey+n==top)crown(x,z,seed,top,n*3.25f,lod);
    // Stacked bridge houses interrupt the long street perspective.
    // A continuous 3D flight corridor remains at each intersection.
    for(int axis=0;axis<2;axis++){
        Address a{x,y,z,seed+u32(5574+axis)};
        if(a.rnd(21)>.436f)continue;
        float u=(a.rnd(36)-.5f)*6.6f;
        int floors=a.rnd(83)<.41f?2:1;
        int level=2+int(a.rnd(47)*4);
        if(city && (level+floors>n || baseStorey+level+floors>skyline(x+!axis,z+axis,seed)))continue;
        float base=level*3.25f;
        Front b{out,axis?u:17.f,base,axis?17.f:u,axis?0.f:1.f,axis?1.f:0.f,axis};
        b.add(0,0,0,0,26,.37f,4.01f,0,.61f,0,.48f);
        b.solid(0,0,0,26,.37f,4.01f);
        for(int side=-1;side<=1;side+=2){
            int dir=side>0?axis:axis+2;
            b.add(3,0,-.264f,side*1.61f,26,.441f,.298f,0,.79f);
            for(int j=0;j<floors;j++){
                for(int k=-2;k<=2;k++){
                    Address door{x,y*8u+u32(level+j),z,seed+u32(2465+dir*46+k)};
                    Address neighbor=door;neighbor.seed++;
                    float a=k==-2?0.f:(door.rnd(871)-.5f)*1.58f;
                    float c=k==2?0.f:(neighbor.rnd(871)-.5f)*1.58f;
                    float xx=k*4.37f+(a+c)*.5f;
                    Front home{out,b.X(xx,0),base+3.25f*j,b.Z(xx,0),b.cs*side,b.sn*side,dir};
                    Course start(out);
                    room(home,door,4.411f+c-a,.962f+door.rnd(591)*2.837f,lod,.784f);
                    start.fit(out,home.y,j==floors-1?2.86f+.835f*door.rnd(18):3.25f);
                    registerHome(start,door);
                }
            }
        }
        for(int k=-4;k<=4;k++){
            b.add(3,k*2.56f,-.242f,0,.123f,.35f,3.98f);
            if(k%3==0&&lod<2){
                b.add(6,k*2.56f,-.525f,.213f,.165f,.166f,.167f);
                b.glow(k*2.56f,-.677f,.213f,2.46f);
            }
        }
        for(int k=-2;k<=2;k++){
            float h=floors*3.25f,depth=3.86f+a.rnd(129+k)*1.64f;
            b.add(4,k*4.392f,h+.066f*a.rnd(163+k),0,4.416f,.093f,depth,.11f,.72f,.066f*(a.rnd(155+k)-.5f));
            if(city){
                b.solid(k*4.392f,h+.033f,0,4.416f,.281f,depth);
                registerRoof(out.count-1,1,1,3);
            }
            if(lod<2&&a.rnd(815+k)<.52f){
                float p=k*4.392f+.841f;
                b.add(3,p,h+1.51f,.11f,.061f,3.24f,.061f);
                if(city)b.solid(p,h+1.51f,.11f,.088f,3.24f,.088f);
                b.add(3,p,h+2.93f,.11f,1.514f,.039f,.046f);
                for(int j=-3;j<=3;j++)b.add(3,p+j*.195f,h+2.93f,.11f,.031f,.031f,.82f+j*.05f);
            }
        }
    }
    // Some transverse catwalks connect neighbouring cores. The intersections
    // midway between four blocks always remain clear, including vertically.
    for(int axis=0;axis<2;axis++){
        Address a{x,y,z,seed+u32(824+axis)};
        if(a.rnd(73)>.25f)continue;
        float h=(1+int(6*a.rnd(62)))*3.25f;
        if(y==0&&h<6.5f)h+=6.5f;
        if(city && (h>=n*3.25f||h>=(skyline(x+!axis,z+axis,seed)-baseStorey)*3.25f))continue;
        float u=(a.rnd(74)-.5f)*5;
        Front b{out,axis?u:17.f,h,axis?17.f:u,axis?0.f:1.f,axis?1.f:0.f,axis};
        b.add(3,0,0,0,29,.27f,2.24f);
        b.solid(0,.46f,0,29,1.3f,2.24f);
        for(int s=-1;s<=1;s+=2){
            b.add(3,0,1.f,float(s),29,.072f,.072f);
            b.add(3,0,.54f,float(s),29,.047f,.047f);
            if(lod!=2)for(int j=-12;j<=12;j++)b.add(3,j,.49f,float(s),.052f,1,.052f);
        }
    }
    return out.count;
}
// Keep the original unrestricted builder for the geometry library's probes.
extern "C" int build(u32 x,u32 y,u32 z,u32 seed,int lod){return generate(x,y,z,seed,lod,false);}
extern "C" int city_build(u32 x,u32 y,u32 z,u32 seed,int lod){return generate(x,y,z,seed,lod,true);}
