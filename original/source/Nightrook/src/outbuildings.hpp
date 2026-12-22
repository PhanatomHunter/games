#pragma once
#include "facade_layout.hpp"

namespace nightrook {
// A line is suspended between brackets, with the clips at the actual
// height of the fabric. The washing never spans the neighbour's frontage.
inline void clothes(const Front& f,Address a,float span,float height,float z){
    f.add(3,0,height,z,span,.022f,.02f);
    int n=int(limit(span/.55f,1.f,5.f));
    float gap=span/n;
    for(int i=0;i<n;i++){
        float x=(i+.5f)*gap-span*.5f,wide=minimum(.641f,gap*(.72f+.23f*a.rnd(741+i)));
        float h=.42f+.697f*a.rnd(583+i);
        f.add(7,x,height-.5f*h,z+.013f,wide,h,.029f,a.rnd(290+i),1,0,a.rnd(476+i));
        for(int s=-1;s<=1;s+=2)f.add(3,x+wide*.32f*s,height,z,.027f,.074f,.04f,0,2.38f);
    }
}

// The annex keeps the glazing in the same three LODs, including the
// distant silhouette pass. Its rail and clothesline belong to this home.
inline void serviceBay(const Front& f,Address a,float gap,float hand,int lod,bool warm,float v){
    auto r=[&](int k){return a.rnd(k);};
    float hue=r(6),w=(gap-.374f)*(.71f+.247f*r(3412));
    float sill=.966f+.376f*r(3413),h=2.569f-sill;
    float z=.142f+.257f*r(3411);
    bool glazed=gap>2.37f||r(3417)<.51f;
    float glow=warm&&r(3418)<.64f?.36f+v*.489f:-.73f;
    if(glazed)f.add(2,0,sill+h*.5f,z*.5f,w,h,z,int(r(3415)*16),glow,0,hue);
    if(lod==2)return;
    float end=hand*(gap*.5f-.103f);
    f.add(3,end,1.625f,.104f,.096f,3.25f,.094f,0,1.57f);
    if(glazed){
        f.add(0,0,sill-.054f,z*.63f,w+.24f,.13f,z+.27f,.66f,1.1f,0,hue);
        f.add(3,0,2.61f,.56f*z,w+.19f,.105f,z+.22f,0,1.78f);
        for(int s=-1;s<=1;s+=2)f.add(3,s*w*.5f,sill+.5f*h,z*.5f,.088f,h,z+.081f,0,1.47f);
        int panes=w>1.71f?3:2;
        for(int j=1;j<panes;j++)f.add(3,w*(float(j)/panes-.5f),sill+.5f*h,z+.029f,.045f,h,.054f);
        f.add(3,0,sill+.714f*h,z+.036f,w,.051f,.044f);
        if(glow>0)f.glow(0,sill+.482f,z+.22f,glow*.71f,w,h);
        if(!lod){
            f.add(4,0,2.693f,z*.8f,w+.237f,.056f,z+.547f,.37f,.96f,.178f,r(3430));
            if(r(3444)<.46f)f.add(16,0,sill+.413f,z+.048f,w*.468f,h*.69f,.69f,0,.92f,0,hue);
            else if(w>1.286f){
                f.add(3,0,sill-.023f,z+.211f,w+.084f,.063f,.532f);
                f.add(14,0,sill+.014f,z+.19f,minimum(w*.52f,.984f),.883f,.728f,0,1.44f,0,hue);
            }
        }
    }else if(!lod){
        f.add(15,-.16f,1.625f,.166f,1,1,1,0,1.31f,0,hue);
        if(r(3421)<.5f){
            f.add(3,0,.902f,.37f,gap-.19f,.096f,.816f,0,1.27f);
            float size=minimum(.847f,(gap-.263f)*.673f);
            f.add(18,0,.953f,.398f,size,size,size,0,1.29f,0,hue);
        }else{
            float span=gap-.38f;
            for(int s=-1;s<=1;s+=2)f.add(3,s*span*.497f,2.28f,.378f,.043f,.044f,.817f);
            clothes(f,a,span,2.28f,.768f);
        }
    }
}

// A return faces the narrow void between two homes of unequal depth.
// Local +X runs along the passage, local +Z points out of the masonry.
inline bool kitchenLevel(const Front& f,Address p,u32 seed){
    // The same corner can be exposed on either face. Give both faces the
    // same priority and accept only local peaks, including across page edges.
    auto band=[](float q){return q>4.f?1:(q<-4.f?-1:0);};
    Address q{p.x*3u+band(f.x),p.y,p.z*3u+band(f.z),seed};
    float v=q.rnd(1);--q.y;
    if(v<=q.rnd(1))return false;
    q.y+=2u;
    return v>q.rnd(1);
}
inline void returnWall(const Front& f,Address p,float span,int side,int lod,u32 seed){
    auto& out=f.stream;
    float shade=p.rnd(6);
    Address a=p;a.seed+=side>0?51782u:6412u;
    auto r=[&](int k){return a.rnd(k);};
    // Walls in the first finish family already carry a virtual side sash.
    // Only unglazed ones can take this physically projecting window.
    bool dark=shade>=.57f,sash=dark&&span>1.18f&&r(14)<.731f;
    float width=minimum(3.363f,span*(.615f+.197f*r(19)));
    float pos=side*(span-width)*(.218f-r(8)*.5f);
    float offset=.114f+.313f*r(93),brightness=r(64)<.37f?.452f+1.212f*r(88):-.83f;
    if(sash)f.add(2,pos,1.746f,offset*.5f,width,1.564f,offset,int(r(65)*16),brightness,0,shade);
    if(lod==2)return;
    if(sash){
        for(int s=-1;s<=1;s+=2){
            f.add(3,pos+.5f*s*width,1.742f,offset*.5f,.064f,1.647f,offset+.084f,0,1.89f);
            f.add(3,pos,1.742f+.789f*s,offset*.5f,width+.116f,.078f,offset+.142f);
        }
        f.add(0,pos,.901f,offset*.54f,width+.221f,.109f,offset+.272f,.61f,1,0,shade);
        f.add(3,pos,2.083f,offset+.049f,width,.042f,.047f);
        int panes=width<1.47f?2:3+int(r(71)*3);
        for(int k=1;k<panes;k++)
            f.add(3,pos+width*(float(k)/panes-.5f),1.751f,offset+.049f,.044f,1.526f,.064f);
        if(brightness>0)f.glow(pos,1.86f,offset+.23f,brightness*.89f,width,1.56f);
        if(!lod&&r(290)<.42f)f.add(16,pos,1.347f,offset+.051f,width*.459f,1.031f,.7f,0,.92f,0,shade);
    }
    float edge=side*(-span*.5f+.073f);
    if(r(27)<.79f){
        f.add(3,edge,1.625f,.086f,.094f,3.275f,.106f,0,2.75f);
        if(!lod){
            for(int i=0;i<3;i++)f.add(3,edge,.32f+1.32f*i,.079f,.142f,.076f,.184f,0,1.35f);
            if(r(33)<.645f)f.add(15,edge+(side<0?-.39f:.05f),1.625f,.151f,.83f,1,.82f,0,1.16f,0,shade);
        }
    }
    // Independent rain drip, often an offcut instead of a full-width roof.
    float cap=sash?width+.28f:span*.914f;
    if((sash&&r(35)<.84f)||r(17)<.327f){
        float overhang=.5f+.518f*r(333);
        f.add(4,sash?pos:0,2.736f,overhang*.41f,cap,.062f,overhang,.39f,1.05f,.133f,shade);
        if(!lod)for(int i=-1;i<=1;i+=2)
            f.add(3,(sash?pos:0)+i*cap*.426f,2.512f,overhang*.352f,.038f,.037f,overhang*.862f,0,1.5f,-.403f);
    }
    bool service=dark&&!sash;
    if(service&&span>2.45f&&kitchenLevel(f,p,seed)){
        // An outdoor pantry has its own wall light and a rail for the smaller
        // kitchen items. Use the exposure of the return rather than the size
        // of the parent room. The foot of the shelf is 1.47 m below its pivot.
        float x=side*(.191f-.39f*r(79))*span;
        float size=.811f+.179f*r(102);
        float cable=side*minimum(.94f,span*.352f),lamp=side*.448f;
        f.add(3,cable,1.625f,.093f,.052f,3.25f,.068f,0,1.531f);
        f.add(3,x,2.622f,.193f,.037f,.038f,.427f,0,2.176f);
        f.add(3,x+lamp*.5f,2.622f,.397f,mag(lamp)+.08f,.045f,.051f,0,1.563f);
        if(r(714)<.671f){
            f.add(6,x+lamp,2.487f,.419f,.151f,.185f,.152f);
            f.add(3,x+lamp,2.563f,.405f,.32f,.061f,.286f,0,2.21f);
            f.glow(x+lamp,2.403f,.515f,2.131f);
        }
        if(!lod){
            f.add(19,x,1.715f,.009f,size,size,size,0,1.412f,0,shade);
            f.add(3,x,2.619f,.149f,1.392f,.038f,.047f);
            for(int i=-1;i<=1;i+=2)f.add(3,x+.684f*i,2.622f,.085f,.049f,.083f,.188f);
            if(span>3.36f)f.add(15,-side*span*.349f,1.625f,.129f,.944f,1,.93f,0,.944f,0,shade);
        }
        return;
    }
    if(service&&span>2.45f&&r(54)>=.65f){
        // Another landing can instead be the maintenance run for a
        // single perforated ladder with a drain and two anchoring plates.
        float x=-side*span*.23f;
        for(int s=-1;s<=1;s+=2){
            f.add(3,x+s*.274f,1.625f,.223f,.06f,3.33f,.063f,0,2.18f);
            f.add(3,x,1.625f+s*1.107f,.103f,.673f,.046f,.24f,0,1.73f);
        }
        if(!lod){
            for(int i=0;i<10;i++)f.add(3,x,.158f+i*.325f,.232f,.561f,.039f,.057f,0,2.37f);
            f.add(15,side*.241f*span,1.625f,.151f,1,1,1,0,1.321f,0,shade);
        }
        return;
    }
    if(lod)return;
    if(service&&span>1.21f&&r(54)<.65f&&out.mounts<Stream::maxMachines){
        float h=1.232f+.875f*r(13);
        out.machines[out.mounts++]={f.X(0,.324f),f.y+h,f.Z(0,.324f),float(f.dir),1,1,1,9,0,1.21f,0,shade};
        for(int s=-1;s<=1;s+=2)f.add(3,.313f*s,h-.339f,.281f,.063f,.067f,.635f,0,1.72f);
        f.add(3,.397f,h*.495f,.042f,.038f,h,.058f);
    }else if(span>1.69f&&r(49)<.345f){
        float w=minimum(span*.854f,3.31f);
        float h=1.42f+.88f*r(561);
        for(int s=-1;s<=1;s+=2)f.add(3,.493f*w*s,h,.409f,.034f,.035f,.884f);
        clothes(f,a,w,h,.83f);
    }else if(span>1.9f&&r(753)<.61f){
        f.add(3,0,.62f,.271f,1.682f,.069f,.56f,0,1.56f);
        f.add(17,0,.653f,.32f,.91f,.82f,.82f,0,1.396f,0,shade);
        for(int s=-1;s<=1;s+=2)f.add(3,.561f*s,.464f,.185f,.051f,.039f,.495f,0,1.35f,-.614f);
    }
    if(span>1.56f&&r(82)<.577f){
        float drop=.16f+.51f*r(13);
        float h=service&&r(18)<.45f?1.86f:2.783f;
        for(int k=0;k<7;k++){
            float t=(k+.5f)/7.f,x=(t-.5f)*span;
            float slope=4*drop*(2*t-1)/span;
            float lineY=h-4*drop*t*(1-t);
            out.box(f.X(x,.157f),f.y+lineY,f.Z(x,.157f),f.dir*1.5707963f,span/7.f*(1.05f+.5f*slope*slope),.022f,.021f,10,0,1,slope,0);
        }
    }
}

inline void terrace(const Front& f,Address a,float width,float depth,float spare,int lod){
    auto r=[&](int k){return a.rnd(k);};
    float tint=r(6),use=r(5101);
    float w=width*(.67f+.22f*r(5173));
    float z=depth-.132f;
    if(use<.227f){
        // Rain shelter made from two unequal overlapping sheets.
        float d=minimum(2.44f,spare+.15f);
        f.add(4,-w*.198f,.121f,depth-d*.43f,.646f*w,.068f,d,.54f,1.23f,.081f,tint);
        f.add(4,w*.31f,.075f,depth-d*.312f,.419f*w,.078f,d*.724f,.23f,.72f,.061f,r(5311));
        return;
    }
    if(use>.904f)return;
    f.add(3,0,.081f,z,w+.138f,.132f,.114f,0,1.76f);
    bool drying=use<.452f&&spare>1.46f;
    float h=drying?2.12f:1.028f;
    // Guard the edge that opens into the alley. Rear edge meets the next house.
    for(int s=-1;s<=1;s+=2){
        f.add(3,s*w*.5f,.5f*h,z,.048f,h+.093f,.052f,0,1.361f);
        f.add(3,s*w*.5f,.991f,z-.4f,.04f,.053f,.853f);
        f.add(3,s*w*.5f,.51f,z-.813f,.038f,.974f,.039f);
    }
    f.add(3,0,1.017f,z,w,.058f,.06f,0,1.45f);
    f.add(3,0,.539f,z,w,.038f,.042f);
    if(lod)return;
    int bars=int(w*1.663f);
    for(int k=1;k<bars;k++)f.add(3,w*(float(k)/bars-.5f),.547f,z,.026f,.954f,.031f);
    if(drying)clothes(f,a,w,h,z);
    float sz=minimum(w*.598f,.89f+.18f*r(5150));
    float u=(r(5133)-.5f)*(w-1.54f*sz);
    if(use<.676f)f.add(18,u,.026f,z-.45f,sz,sz,sz,0,1.41f,0,tint);
    else{
        f.add(17,u,.035f,z-.339f,sz,sz+.171f,sz,0,1.71f,0,tint);
        if(w>2.52f&&r(5723)>.61f)f.add(12,u>0?-w*.425f:w*.425f,1.21f,z,.746f,.796f,.752f,0,.864f);
    }
}
}

