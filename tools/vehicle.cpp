// Offline expedition mesh compiler. The OBJ has one index per attribute.
// Weld only matching tuples, retaining normal splits and every UV seam.
#include "math.hpp"
namespace {
constexpr int Max=600000, HashSize=1<<21, Grid=206;
char input[68000000];
V3 positions[Max],normals[Max];
V2 texcoords[Max];
int group[Max];
u8 vox[Grid*Grid*Grid];
struct Key { int v,t,n,tag; } keys[Max*2];
struct Vertex {
    i16 x,y,z,tag;
    i8 nx,ny,nz; u8 ao;
    u16 u,v;
    u8 weight[4];
};
static_assert(sizeof(Vertex)==20);
int htable[HashSize];
Vertex out[Max*2];
u32 idx[2200000],ni,nv;
int np,nt,nn;
int root(int i){int j=i;while(group[j]!=j)j=group[j];while(i!=j){int k=group[i];group[i]=j;i=k;}return j;}
struct Extents {V3 lo,hi;int count;};
Extents bounds[Max];
const char *p;
void space(){while(*p==' '||*p=='\t')++p;}
int number(){int n=0;while(*p>='0'&&*p<='9')n=n*10+*p++-'0';return n;}
float decimal(){
    space();bool neg=*p=='-';if(neg)++p;
    double n=number();
    if(*p=='.'){
        ++p;double k=.1;
        while(*p>='0'&&*p<='9'){n+=(*p++-'0')*k;k*=.1;}
    }
    if(*p=='e'||*p=='E'){++p;bool down=*p=='-';if(*p=='-'||*p=='+')++p;
        int e=number();while(e-->0)n*=down?.1:10.;
    }
    return neg?-n:n;
}
bool prefix(const char* s){auto q=p;while(*s)if(*s++!=*q++)return false;return true;}
u32 add(Key k){
    u32 h=hash(u32(k.v)*3245131u+u32(k.t)*159073u+u32(k.n)*329011u+k.tag)&(HashSize-1);
    while(htable[h]){
        u32 i=htable[h]-1;Key b=keys[i];
        if(k.v==b.v&&k.n==b.n&&k.t==b.t&&k.tag==b.tag)return i;
        h=(h+1)&(HashSize-1);
    }
    keys[nv]=k;htable[h]=nv+1;return nv++;
}
constexpr float S=42;
V3 cell(V3 v){return (v+V3(2.43f,.6f,2.43f))*S;}
int address(V3 p){return int(p.x)+Grid*(int(p.y)+Grid*int(p.z));}
void voxelize(V3 a,V3 b,V3 c){
    a=cell(a);b=cell(b);c=cell(c);
    int steps=int(1+1.45f*max(len(c-a),max(len(b-a),len(c-b))));
    for(int j=0;j<=steps;++j){
        V3 k=a+(c-a)*(float(j)/steps);V3 d=(b-a)/steps;
        for(int i=0;i<=steps-j;++i){vox[address(k)]=1;k+=d;}
    }
}
V3 rays[64];
float ambient(V3 a,V3 n){
    V3 o=cell(a)+n*1.23f;
    float sum=0,w=0;
    for(V3 dir:rays){
        float c=dot(dir,n);if(c<.06f)continue;
        w+=c;
        V3 r=o;
        for(int i=0;i<17;++i){
            r+=dir*(i<7?.89f:1.45f);
            if(min(r.x,min(r.y,r.z))<=0||max(r.x,max(r.y,r.z))>=Grid)break;
            if(vox[address(r)]){sum+=c*(1.f-i*.049f);break;}
        }
    }
    return sat(1.f-sum/w);
}
void suspension(Vertex &v,V3 pos,Extents b){
    // A continuous link to the outer hub, two A-arms, and the telescopic
    // shock assembly have different motion. Group using connected components.
    V3 m=(b.hi+b.lo)*.5f;
    float x=abs(pos.x),cx=abs(m.x);
    int axle=m.z<0?2:0;float h=abs(pos.z-(axle? -1.62f:1.38f));
    float f=0;
    if(cx>.59f && b.hi.y>.95f && h>.09f){
        f=1.f-sat((pos.y-.49f)/.73f);
        if(b.lo.y>1.13f)f=0;
    }else if(cx>.62f)f=1;
    else if(cx>.26f) f=sat((x-.435f)/.32f);
    if(b.hi.y>1.1f && b.lo.y>.88f)f=0;
    v.weight[axle+(m.x<0)]=u8(f*255+.5f);
}
}
EXPOSE(objBuffer) char* objBuffer(){return input;}
EXPOSE(vertices) Vertex* vertices(){return out;}
EXPOSE(indices) u32* indices(){return idx;}
EXPOSE(indexCount) u32 indexCount(){return ni;}
EXPOSE(compileModel) int compileModel(int size){
    if(size<=0||size>=int(sizeof(input)))return -1;
    int mat=0,part=0; p=input;
    while(p<input+size){
        if(*p=='v'){
            ++p;
            if(*p=='n'){++p;normals[++nn]={decimal(),decimal(),decimal()};}
            else if(*p=='t'){++p;texcoords[++nt]={decimal(),decimal()};}
            else {positions[++np]={decimal(),decimal(),decimal()};group[np]=np;}
        }else if(prefix("g ")){
            p+=2;part=prefix("Wheel_Front_L")?1:prefix("Wheel_Front_R")?2:prefix("Wheel_Rear_L")?3:
                prefix("Wheel_Rear_R")?4:prefix("Suspension")?5:prefix("Interior")?6:0;
        }else if(prefix("usemtl ")){
            p+=7;mat=prefix("Bodywork")?0:prefix("Glass_Window")?1:prefix("Lamp_Signal")?2:
                prefix("Glass_Signal")?3:prefix("Lamp_Beam")?4:prefix("Glass_Headlight")?5:prefix("Lamp_Tail")?6:7;
        }else if(prefix("f ")){
            p+=2;int a[3];
            for(int i=0;i<3;++i){
                space();int v=number();if(*p++!='/')return -2;
                int t=number();if(*p++!='/')return -2;
                int n=number();if(v<=0||t<=0||n<=0||v>np||t>nt||n>nn)return -3;
                a[i]=v;idx[ni++]=add({v,t,n,mat+8*part});
            }
            if(part==5||part==6){int r=root(a[0]);group[root(a[1])]=r;group[root(a[2])]=r;}
            if(mat!=1)voxelize(positions[a[0]],positions[a[1]],positions[a[2]]);
        }
        while(*p && *p!='\n')++p;++p;
        if(np>=Max-1||nt>=Max-1||nn>=Max-1||nv>=Max*2-3||ni>=2199996)return -4;
    }
    for(int i=1;i<=np;++i){
        auto &b=bounds[root(i)];V3 a=positions[i];
        if(!b.count++){b.lo=b.hi=a;continue;}
        b.lo={min(a.x,b.lo.x),min(a.y,b.lo.y),min(a.z,b.lo.z)};
        b.hi={max(a.x,b.hi.x),max(a.y,b.hi.y),max(a.z,b.hi.z)};
    }
    for(int i=0;i<64;++i){
        float h=(i+.5f)/32-1,r=sqrt(1-h*h);
        rays[i]={r*cos(i*2.39996f),h,r*sin(i*2.39996f)};
    }
    for(u32 i=0;i<nv;++i){
        Key k=keys[i];V3 a=positions[k.v],n=unit(normals[k.n]);V2 uv=texcoords[k.t];
        auto sn=[](float t){return i16(t*8192+.5f*sign(t));};
        auto nb=[](float t){return i8(t*127+.5f*sign(t));};
        Vertex &v=out[i];
        v={sn(a.x),sn(a.y),sn(a.z),i16(k.tag),nb(n.x),nb(n.y),nb(n.z),
            u8(ambient(a,n)*255+.5f),u16(uv.x*65535+.5f),u16(uv.z*65535+.5f),{}};
        if(k.tag/8==5)suspension(v,a,bounds[root(k.v)]);
        if(k.tag/8==6){
            auto part=bounds[root(k.v)];
            if(part.lo.x>.20f&&part.lo.y>1.61f&&part.hi.z<.551f&&part.lo.z>.35f)
                v.tag=56; // steering rim and spokes
            if(part.count==240&&part.lo.z>.56f&&part.hi.z<.58f)v.tag=64;
            if(part.lo.x>.36f&&part.count==128&&part.hi.z>.6f&&part.lo.y>1.66f)v.tag=72;
        }
    }
    return nv;
}
