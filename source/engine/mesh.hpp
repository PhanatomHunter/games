#pragma once
#include "vehicle.hpp"
namespace model {
// All environment geometry is constructed in metres in C++ and uploaded as
// indexed triangles. Each chunk uses the same scratch buffers.
enum Kind {Terrain,Stone,Paint,Leaf,Boulder,Chip,Rotor,TailRotor,Alloy,Light,Canopy,Canvas};
struct Vertex {V3 p; i8 n[3];u8 material;u8 rgb[4];V2 uv;float detail;};
static_assert(sizeof(Vertex)==32);
constexpr int MaxV=350000,MaxI=950000;
Vertex verts[MaxV];
u32 indices[MaxI],nv,ni;
int overflow=0;
struct Bounds{V3 lo,hi;} box;
void begin(){
    nv=ni=0;
    box={{1e6f,1e6f,1e6f},{-1e6f,-1e6f,-1e6f}};
}
inline V3 rgb(u32 v){return V3((v>>16)&255,(v>>8)&255,v&255);}
const V3 ink(40,39,38), rubber(51,46,46), chalk(255,245,213), red(219,58,26),orange(255,112,26),yellow(243,180,36),steel(120,124,119);
inline u8 byte(float f){return u8(clamp(f+.5f,0,255));}
inline i8 sn(float a){return i8(clamp(a*127,-127,127));}
inline u32 vertex(V3 p,V3 n,V3 c,int mat,V2 uv={},float detail=0){
    if(nv>=MaxV){overflow=1;return 0;}
    box.lo={min(p.x,box.lo.x),min(p.y,box.lo.y),min(p.z,box.lo.z)};
    box.hi={max(p.x,box.hi.x),max(p.y,box.hi.y),max(p.z,box.hi.z)};
    verts[nv]={p,{sn(n.x),sn(n.y),sn(n.z)},u8(mat),{byte(c.x),byte(c.y),byte(c.z),255},uv,detail};
    return nv++;
}
inline void triangle(u32 a,u32 b,u32 c){
    if(ni+3>MaxI){overflow=2;return;}
    indices[ni++]=a;indices[ni++]=b;indices[ni++]=c;
}
inline void face(V3 a,V3 b,V3 c,V3 col,int mat=Paint,float detail=0){
    V3 n=unit(cross(b-a,c-a));u32 i=nv;
    vertex(a,n,col,mat,{},detail);vertex(b,n,col,mat,{},detail);vertex(c,n,col,mat,{},detail);triangle(i,i+1,i+2);
}
inline void quad(V3 a,V3 b,V3 c,V3 d,V3 col,int mat=Paint,float detail=0,V2 uv0={},V2 uv1={1,1}){
    V3 n=unit(cross(b-a,d-a));u32 i=nv;
    vertex(a,n,col,mat,uv0,detail);vertex(b,n,col,mat,{uv1.x,uv0.z},detail);
    vertex(c,n,col,mat,uv1,detail);vertex(d,n,col,mat,{uv0.x,uv1.z},detail);
    triangle(i,i+1,i+2);triangle(i,i+2,i+3);
}
inline void block(V3 p,V3 a,V3 b,V3 c,V3 col,int mat=Paint){
    quad(p-a-b+c,p+a-b+c,p+a+b+c,p-a+b+c,col,mat);
    quad(p+a-b-c,p-a-b-c,p-a+b-c,p+a+b-c,col,mat);
    quad(p+a-b+c,p+a-b-c,p+a+b-c,p+a+b+c,col,mat);
    quad(p-a-b-c,p-a-b+c,p-a+b+c,p-a+b-c,col,mat);
    quad(p-a+b+c,p+a+b+c,p+a+b-c,p-a+b-c,col,mat);
    quad(p-a-b-c,p+a-b-c,p+a-b+c,p-a-b+c,col,mat);
}
inline void cube(V3 center,float x,float y,float z,V3 c,int m=Paint){block(center,X*x,Y*y,Z*z,c,m);}
inline void rod(V3 a,V3 b,float r,V3 c,int mat=Paint,float endRadius=-1,int steps=6,bool caps=false){
    V3 d=unit(b-a),u=unit(cross(d,abs(d.z)>.8f?Y:Z)),v=cross(d,u);
    float r1=endRadius<0?r:endRadius;
    V3 p0=u;
    for(int i=1;i<=steps;i++){
        float t=TAU*i/steps;V3 p1=u*cos(t)+v*sin(t);
        quad(a+p0*r,a+p1*r,b+p1*r1,b+p0*r1,c,mat);
        if(caps){face(a,a+p1*r,a+p0*r,c,mat);face(b,b+p0*r1,b+p1*r1,c,mat);}
        p0=p1;
    }
}
void groundMesh(int tx,int tz,int lod,int span){
    using namespace land;
    const int step=1<<lod,m=64*span/step,stride=m+1;
    Sample sample[67*67];
    for(int j=-1;j<=m+1;j++)for(int i=-1;i<=m+1;i++)
        sample[(j+1)*67+i+1]=evaluate({(tx*64+i*step)*Step,(tz*64+j*step)*Step});
    for(int j=0;j<=m;j++)for(int i=0;i<=m;i++){
        int k=(j+1)*67+i+1;Sample a=sample[k];
        V3 p((tx*64+i*step)*Step,a.h,(tz*64+j*step)*Step);
        V3 n=unit({sample[k-1].h-sample[k+1].h,2*Step*step,sample[k-67].h-sample[k+67].h});
        float ao=sat(1+(4*a.h-sample[k-1].h-sample[k+1].h-sample[k-67].h-sample[k+67].h)*(.123f/step));
        int v=vertex(p,n,V3(255,255,255)*ao,Terrain,{a.rock,a.soil},a.dune);
        if(i&&j){triangle(v-stride-1,v-1,v-stride);triangle(v-stride,v-1,v);}
    }
    // All four sides have a skirt so incremental LOD swaps remain watertight.
    for(int side=0;side<4;side++){
        for(int i=0;i<=m;i++){
            int k=side==0?i:side==1?stride*m+i:side==2?i*stride:i*stride+m;
            Vertex v=verts[k];v.p.y-=step*.72f;
            box.lo.y=min(box.lo.y,v.p.y);
            int l=nv;verts[nv++]=v;
            if(i){
                int last=k-(side<2?1:stride);
                triangle(last,k,l);triangle(last,l,l-1);
            }
        }
    }
}
}
EXPOSE(vertexData) model::Vertex* vertexData(){return model::verts;}
EXPOSE(indexData) u32* indexData(){return model::indices;}
EXPOSE(vertexCount) int vertexCount(){return model::nv;}
EXPOSE(meshBounds) model::Bounds* meshBounds(){return &model::box;}
EXPOSE(meshError) int meshError(){return model::overflow;}
