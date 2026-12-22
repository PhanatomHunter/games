#pragma once
// One metre world-space light probes. All participating block coordinates
// are relative to the low corner, so rebasing the camera cannot move lights.
#include "stacked_bays.hpp"
namespace gamegpt::bays {
template<int W,int H,int D> struct Radiance {
    struct Voxel {unsigned char amber,red,solid,shelter;};
    Voxel cells[W*H*D];
    // 2 m clusters for the direct specular term. One packed RGBA16UI
    // texel addresses the nearest four active light records in RGBA32F.
    struct Cluster { unsigned short ids[4]; };
    static constexpr int clusterCount=W*H*D/8;
    Cluster direct[clusterCount];
    Lamp lamps[8192];
    Emitter emitters[8192];
    int active;
    void cluster(float X,float Y,float Z,float k,Emitter shape){
        constexpr int w=W/2,h=H/2,d=D/2;
        if(X<-5||X>W+5||Y<-5||Y>H+5||Z<-5||Z>D+5||active>=8191)return;
        int id=++active;
        lamps[id]={X,Y,Z,k};emitters[id]=shape;
        int X0=lo(int(X*.5f)-2),X1=hi(int(X*.5f)+2,w);
        int Y0=lo(int(Y*.5f)-2),Y1=hi(int(Y*.5f)+2,h);
        int Z0=lo(int(Z*.5f)-2),Z1=hi(int(Z*.5f)+2,d);
        for(int c=Z0;c<=Z1;c++)for(int b=Y0;b<=Y1;b++)for(int a=X0;a<=X1;a++){
            auto dist=[&](int i){
                const auto &l=lamps[i];
                float x=a*2+1-l.x,y=b*2+1-l.y,z=c*2+1-l.z;
                return x*x+y*y+z*z;
            };
            if(dist(id)>28.25f)continue;
            auto &bin=direct[a+w*(b+h*c)];
            int next=id;
            for(int j=0;j<4;j++){
                int old=bin.ids[j];
                if(!old){bin.ids[j]=next;break;}
                if(dist(next)<dist(old)){bin.ids[j]=next;next=old;}
            }
        }
    }
    inline int index(int x,int y,int z) const {return x+W*(y+H*z);}
    inline int lo(int n)const{return n<0?0:n;}
    inline int hi(int n,int size)const{return n>=size?size-1:n;}
    inline unsigned char sum(int a,int b)const{return a+b<255?a+b:255;}
    void clear(){
        active=0;
        for(auto &v:cells)v={0,0,0,0};
        for(auto &v:direct)v={{0,0,0,0}};
    }
    void add(const Stream& scene,int x,int y,int z,int nb,int nl){
        for(int j=0;j<nb;j++){
            auto a=scene.bounds[j];
            // Sample centres of full surfaces, allow sub-voxel awnings to
            // contribute a partial ceiling instead of a solid storey.
            int x0=lo(int(x+a.x0+.5f)),x1=hi(int(x+a.x1-.5f),W);
            int z0=lo(int(z+a.z0+.5f)),z1=hi(int(z+a.z1-.5f),D);
            int y0=lo(int(y+a.y0)),y1=hi(int(y+a.y1),H);
            if(a.x1+x<=0||a.z1+z<=0||a.y1+y<=0)continue;
            if(x0>x1||y0>y1||z0>z1)continue;
            unsigned char opacity=a.y1-a.y0<.48f?108:255;
            for(int k=z0;k<=z1;k++)for(int v=y0;v<=y1;v++)for(int u=x0;u<=x1;u++){
                auto &o=cells[index(u,v,k)].solid;
                if(o<opacity)o=opacity;
            }
        }
        for(int j=0;j<nl;j++){
            const auto& l=scene.lights[j];
            float X=x+l.x-.5f,Y=y+l.y-.5f,Z=z+l.z-.5f;
            cluster(X+.5f,Y+.5f,Z+.5f,l.k,scene.emitters[j]);
            float intensity=__builtin_fabsf(l.k)*139.f;
            int x0=lo(int(X)-5),x1=hi(int(X)+5,W),z0=lo(int(Z)-5),z1=hi(int(Z)+5,D);
            int y0=lo(int(Y)-4),y1=hi(int(Y)+4,H);
            for(int k=z0;k<=z1;k++)for(int v=y0;v<=y1;v++){
                float d=(k-Z)*(k-Z)+(v-Y)*(v-Y)*1.44f;
                for(int u=x0;u<=x1;u++){
                    float f=d+(u-X)*(u-X);
                    if(f>=25.f)continue;
                    auto &voxel=cells[index(u,v,k)];
                    auto &ch=l.k<0?voxel.red:voxel.amber;
                    ch=sum(ch,int(intensity*(1-f*.04f)/(f+1.27f)));
                }
            }
        }
    }
    Voxel* resolve(){
        // Vertical transmittance with a finite falloff. Neighbouring
        // columns soften the projected occlusion along overhangs.
        for(int z=0;z<D;z++)for(int y=H-2;y>=0;y--)for(int x=0;x<W;x++){
            auto &a=cells[index(x,y+1,z)];
            int shadow=a.solid+((255-a.solid)*a.shelter>>8);
            cells[index(x,y,z)].shelter=shadow*221>>8;
        }
        return cells;
    }
};
}
