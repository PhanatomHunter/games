#pragma once
#include "mesh.hpp"

// Fold at the shoulder and carpal joint in the vertex shader. These are
// solid bodies with cambered wings and separate primary and tail feathers.
namespace model::birds {
constexpr int Body=31,Wing=32,Tail=33;
void bird(bool small){
    begin();
    const V3 dark=rgb(small?0x353135:0x332925),back=rgb(small?0x494245:0x77503a);
    const V3 breast=rgb(small?0x655956:0xd6bd91),crown=rgb(small?0x463e3c:0x905832);
    const float zs[]={-.359f,-.19f,.026f,.18f,.228f,.314f,.356f};
    const float rad[]={.023f,.074f,.096f,.086f,.059f,.062f,.032f};
    const float ht[]={.017f,.006f,0,.006f,.032f,.043f,.033f};
    V3 grid[7][9];
    for(int k=0;k<7;k++)for(int i=0;i<=8;i++){
        float a=i*TAU/8;
        grid[k][i]={rad[k]*sin(a),ht[k]+rad[k]*cos(a),zs[k]};
        if(i&&k){
            V3 c=k>4?crown:i>=3&&i<=6?breast:back;
            quad(grid[k-1][i-1],grid[k][i-1],grid[k][i],grid[k-1][i],c,Body);
        }
    }
    rod({0,.033f,.337f},{0,.033f,.411f},.033f,small?dark:rgb(0xc88539),Body,.011f,6);
    face({-.012f,.037f,.377f},{.013f,.032f,.414f},{0,.008f,.411f},dark,Body);
    for(int i=-4;i<=4;i++){
        float t=i*.25f;
        float depth=small?.49f+.126f*t*t:.547f-.048f*t*t;
        V3 base(t*.037f,.018f,-.214f),end(t*(small?.122f:.156f),.017f+.024f*t*t,-depth);
        V3 edge=base+(end-base)*.84f;
        quad(base-X*.021f,base+X*.021f,edge+X*.027f,edge-X*.027f,small?dark:rgb(0x9d5338),Tail);
        quad(edge-X*.027f,edge+X*.027f,end+X*.015f,end-X*.015f,dark,Tail);
    }
    for(int sign=-1;sign<=1;sign+=2){
        float x[]={.048f,.279f,.506f,.745f,.918f};
        float lead[]={.14f,.164f,.213f,.169f,.073f};
        float trail[]={-.19f,-.221f,-.189f,-.154f,-.069f};
        float rise[]={.053f,.097f,.111f,.11f,.094f};
        V3 b[5][4];
        for(int i=0;i<5;i++){
            float sweep=small?x[i]*x[i]*.23f:0;
            float z=lead[i]-sweep;
            float chord=(lead[i]-trail[i])*(small?.86f:1);
            V3 base(sign*x[i],rise[i],z);
            b[i][0]=base;b[i][1]=base+V3(0,.034f,-chord*.34f);
            b[i][2]=base+V3(0,-.019f,-chord*.82f);b[i][3]=base+V3(0,-.035f,-chord);
            if(!i)continue;
            for(int j=1;j<4;j++){
                V3 c=j==1?dark:j==3?back*.73f:i<4?breast:back;
                quad(b[i-1][j-1],b[i][j-1],b[i][j],b[i-1][j],c,Wing);
            }
            quad(b[i-1][0],b[i-1][3],b[i][3],b[i][0],back,Wing);
        }
        int count=small?5:8;
        for(int i=0;i<count;i++){
            float f=float(i)/(count-1);
            V3 p=mix(b[3][0],b[3][3],f);
            V3 tip(sign*(1.2f-.22f*f*f),.09f+.04f*(1-f),small?-.32f-.103f*f:.057f-.377f*f);
            V3 edge=mix(p,tip,.73f)+Y*.018f;
            V3 v(sign*.016f,0,.037f);
            quad(p-v,p+v,edge+v*.77f,edge-v*.77f,dark*(1+.11f*(i%2)),Wing);
            quad(edge-v*.77f,edge+v*.77f,tip+v*.36f,tip-v*.36f,dark,Wing);
        }
    }
}
// A thermal is fixed in world space. Each bird keeps its path independent
// of the camera. The second species crosses the valley in loose groups.
struct Pose {V3 p;float scale;float heading,pitch,bank,shoulder,wrist,fan,fold,phase;};
constexpr int Limit=128;
Pose poses[2][Limit];
int count[2]={};
void group(V2 observer,float t,V2 anchor,float altitude,int number,bool swift,
           float radius,float phase,float rate,u32 key,float gust){
    if(len(observer-anchor)>362+radius)return;
    Rng rng(key|1u);
    for(int i=0;i<number;i++){
        if(count[swift]>=Limit)return;
        Rng r(rng.bits()|1u);
        float id=r(0,TAU),tick=id+t*(swift?r(24.4f,31.4f):r(12.5f,15.1f));
        float angle=phase+t*rate;
        float pitch=sin(t*.87f+id)*.064f;
        float rz=radius*(swift?.69f:1);
        float lift=sin(t*(swift?.671f:.29f)+id)*1.94f;
        float stagger=(i+1)/2*(i%2?-1.f:1.f);
        if(swift)angle+=r(-.043f,.043f)-.024f*i*sign(rate);
        else angle+=i*.85f+r(-.11f,.11f)+.04f*sin(id+t*.67f);
        float radiusShift=swift?stagger*2.71f+1.84f*sin(t*.49f+id):r(-3.4f,3.4f);
        V2 radial(cos(angle),sin(angle));
        V2 point=anchor+V2(radius*radial.x,rz*radial.z)+radial*radiusShift;
        V2 velocity=V2(-radius*radial.z,rz*radial.x)*rate;
        float distance=len(point-observer);
        float visible=1-smooth(swift?155:221,swift?252:351,distance);
        if(visible<.012f)continue;
        float light=sin(t*.94f+id);
        float y=altitude+lift+(swift?r(-1.59f,1.59f):stagger*2.43f);
        float floor=land::height(point)+8.3f;
        // Terrain following with a gentle, differentiable lower limit.
        y=.5f*(y+floor+sqrt(sq(y-floor)+20));
        float bank=atan(rate*len(velocity)/9.81f)+light*.093f;
        float flap=smooth(.48f,.81f,sin(t*.77f+id));
        if(swift)flap=.13f+.87f*smooth(-.8f,.48f,sin(2.9f*t+id));
        float phaseLag=sin(tick-.94f);
        float wing=.034f+light*.066f+flap*(.17f+.678f*sin(tick));
        float wrist=-.105f+.081f*sin(t*2.06f+id)+flap*(.413f*phaseLag-.215f);
        float fold=flap*(.5f+.5f*cos(tick));
        float fan=.93f+gust*.093f-.22f*fold;
        float scale=visible*(swift?r(.388f,.514f):r(.887f,1.096f));
        poses[swift][count[swift]++]={V3(point,y-.057f*flap*sin(tick)),scale,
            atan2(velocity.x,velocity.z),pitch,bank,wing,wrist,fan,fold,tick};
    }
}
void sky(V2 pos,float t,float gust){
    count[0]=count[1]=0;
    group(pos,t,{69,-121},24.3f,3,false,19.5f,1.46f,-.331f,6471,gust);
    group(pos,t,{21,238},19.2f,3,false,21.7f,1.4f,.33f,395,gust);
    group(pos,t,{3,196},12.2f,6,true,40.7f,1.27f,.304f,3301,gust);
    group(pos,t,{828,611},17.1f,3,false,29.6f,.34f,.257f,3135,gust);
    group(pos,t,{-856,565},35.9f,3,false,26.5f,2.5f,-.321f,3361,gust);
    group(pos,t,{-876,520},22.2f,5,true,22.3f,3.4f,-.46f,72677,gust);
    group(pos,t,{318,-683},112,4,false,29.3f,1.85f,.285f,513,gust);
    constexpr float step=197;
    const int x=int(floor(pos.x/step)),z=int(floor(pos.z/step));
    for(int i=x-3;i<=x+3;i++)for(int j=z-3;j<=z+3;j++){
        u32 id=hash(u32(i)*17513u+u32(j)*754337u+930381u)|1u;
        Rng r(id);
        V2 p=V2(i+r(.13f,.87f),j+r(.13f,.87f))*step;
        if(len(p-pos)>415||len(p)<196||len(p-land::bases[0])<154||
          len(p-land::bases[1])<142||len(p-land::bases[2])<164||len(p-land::bases[3])<135)continue;
        bool swift=r.f()<.377f;
        float radius=r(23,49);
        float rate=(swift?12.2f:8.1f)/radius*(r.f()<.5f?-1.f:1.f);
        float altitude=land::height(p)+(swift?r(11,24):r(24,46));
        group(pos,t,p,altitude,int(r(2,4.4f))+(swift?3:0),swift,radius,r(.1f,TAU),rate,id,gust);
    }
}
} // namespace model::birds
EXPOSE(buildBird) int buildBird(int type){
    model::birds::bird(type!=0);return model::ni;
}
EXPOSE(birdData) model::birds::Pose* birdData(int type){return model::birds::poses[type!=0];}
EXPOSE(birdCount) int birdCount(int type){return model::birds::count[type!=0];}
EXPOSE(flight) void flight(float x,float z,float t,float gust){model::birds::sky({x,z},t,gust);}
