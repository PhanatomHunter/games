#pragma once
#include "mesh.hpp"

namespace model::sage {
// One branching skeleton per variety. The same forks and leaf sprays are
// used at each viewing distance so the outline doesn't jump when driving.
constexpr int Leaflet=25,Stem=26;
struct Habit{
    float height,span,lean,blade;
    int stems;
    u32 base,sun;
};
constexpr Habit habits[]={
    { .94f,1.00f, .11f,1.01f,11,0x63683e,0x9b9959},
    { .74f,1.15f,-.24f, .97f,12,0x626e4d,0x929962},
    {1.13f, .86f, .07f, .94f,10,0x677044,0x9b9754},
    { .87f,1.03f, .27f,1.08f,10,0x62673c,0xa09a60}
};
constexpr int varieties=sizeof(habits)/sizeof(habits[0]);

// A rounded, folded blade. Shared normals light each group of leaves as
// one patch, with a shallow crease and a paler outer edge on the lit side.
void blade(V3 root,V3 along,V3 across,V3 n,V3 colour,float phase){
    V3 a=root+along*.33f,b=root+along*.68f;
    V3 fold=Y*(len(along)*.054f);
    V3 rim=root+along*.916f+fold*.72f;
    u32 base=nv;
    vertex(root,n,colour*.69f,Leaflet,{0,0},phase);
    vertex(a+across*.68f,n,colour*.86f,Leaflet,{1,.33f},phase);
    vertex(a-across*.68f,n,colour*.89f,Leaflet,{-1,.33f},phase);
    vertex(b+across,n,colour*.98f,Leaflet,{1,.68f},phase);
    vertex(b-across,n,colour*1.06f,Leaflet,{-1,.68f},phase);
    vertex(rim+across*.64f,n,colour*1.05f,Leaflet,{.64f,.916f},phase);
    vertex(rim-across*.56f,n,colour*1.1f,Leaflet,{-.56f,.916f},phase);
    vertex(root+along+fold,n,colour*1.12f,Leaflet,{0,1},phase);
    vertex(root+along*.54f-fold,n,colour*.94f,Leaflet,{0,.54f},phase);
    const int edge[8]={0,1,3,5,7,6,4,2};
    for(int i=0;i<8;i++)triangle(base+8,base+edge[i],base+edge[(i+1)%8]);
}
// One articulated spray at middle distance. Keep its edges lobed and
// leave gaps between twigs instead of filling the entire bush.
void fan(V3 a,V3 b,V3 across,V3 n,V3 colour,float phase){
    u32 start=nv;
    V3 axis=b-a,fold=Y*(len(across)*.42f);
    vertex(a,n,colour*.58f,Leaflet,{0,0},phase);
    vertex(a+axis*.39f+across,n,colour*.91f,Leaflet,{1,.4f},phase);
    vertex(a+axis*.46f-across,n,colour*.79f,Leaflet,{-1,.46f},phase);
    vertex(b-axis*.14f+across*.71f+fold,n,colour*1.07f,Leaflet,{1,.86f},phase);
    vertex(b-axis*.20f-across*.78f+fold,n,colour*.97f,Leaflet,{-1,.8f},phase);
    vertex(b,n,colour*1.12f,Leaflet,{0,1},phase);
    triangle(start,start+1,start+2);
    triangle(start+1,start+3,start+2);
    triangle(start+3,start+4,start+2);
    triangle(start+3,start+5,start+4);
}
// At long range the three sprays on a joint still grow in their original
// directions. A bent, broad blade takes the place of each spray.
void distantSpray(V3 root,V3 tip,V3 across,V3 n,V3 colour,float phase){
    u32 first=nv;
    V3 mid=mix(root,tip,.51f);
    V3 crest=mix(root,tip,.7f)+unit(cross(tip-root,across))*(len(across)*.72f);
    vertex(root,n,colour*.55f,Leaflet,{0,0},phase);
    vertex(mid-across,n,colour*.81f,Leaflet,{-1,.45f},phase);
    vertex(mid+across,n,colour*.94f,Leaflet,{1,.5f},phase);
    vertex(crest,n,colour*.86f,Leaflet,{.14f,.69f},phase);
    vertex(tip,n,colour*1.05f,Leaflet,{0,1},phase);
    triangle(first,first+1,first+2);
    triangle(first+1,first+3,first+2);
    triangle(first+1,first+4,first+3);
    triangle(first+3,first+4,first+2);
}
void shoot(Rng r,V3 root,V3 axis,V3 n,V3 colour,V3 bark,float size,int lod){
    V3 dir=unit(axis);
    V3 u=unit(cross(dir,abs(dir.y)>.94f?Z:Y)),v=cross(dir,u);
    float phase=r.f();
    float len0=r(.119f,.165f)*size;
    if(lod){
        V3 tip=root+axis+dir*(len0*.88f);
        float a=phase*TAU;
        V3 wing=(u*cos(a)+v*sin(a))*len0;
        V3 perp=(v*cos(a)-u*sin(a))*len0;
        if(lod==2)distantSpray(root,tip,wing*1.17f,n,colour,phase);
        else{
            // A central blade and a pair of offset side leaves maintain
            // the irregular, fine edge of the crown at medium range.
            fan(root,tip,wing*.52f,n,colour*.97f,phase);
            fan(root+axis*.08f,root+axis*.78f+wing*.91f,perp*.53f,n,colour*.94f,phase);
            fan(root,root+axis*.86f-wing*.94f,perp*.59f,n,colour*.84f,phase);
        }
        return;
    }
    // Twigs support three pairs of opposite leaves plus a terminal leaf.
    V3 end=root+axis;
    rod(root,end,.0081f*size,bark,Stem,.0021f,3);
    float az=r(-.52f,.52f);
    for(int pair=0;pair<3;pair++){
        az+=1.41f+r(-.15f,.15f);
        V3 side=u*cos(az)+v*sin(az);
        float t=.19f+pair*.285f;
        for(int k=0;k<2;k++){
            V3 radial=k?side:-side;
            V3 a=root+axis*(t+k*.071f);
            V3 d=unit(dir*(.37f+.49f*t)+radial*r(.72f,1.2f)+Y*r(-.12f,.42f));
            V3 tangent=unit(cross(d,n+Y*.35f+dir*.14f));
            float l=len0*r(.88f,1.14f);
            blade(a,d*l,tangent*(l*r(.187f,.281f)),unit(n+d*.23f),colour*r(.94f,1.08f),phase);
        }
    }
    blade(end,dir*len0,u*(len0*.25f),unit(n+dir*.26f),colour*1.06f,phase);
}

// Low woody sage, varying from upright and fine-leaved to broad and
// wind-swept. Nested random streams keep the skeleton independent of LOD.
void grow(int variety,int lod){
    const Habit& h=habits[variety];
    Rng rng(816977u+variety*38107u);
    const V3 bark=rgb(0x79573b);
    float turn=rng(0,TAU);
    V3 root(0,-.165f,0);
    if(!lod)rod(root,Y*.139f,.097f,bark*.72f,Stem,.057f,6);
    for(int i=0;i<h.stems;i++){
        Rng arm(rng.bits()|1u);
        float theta=turn+i*2.399963f+arm(-.26f,.26f);
        float t=sqrt((i+.13f)/h.stems);
        V2 d(cos(theta),sin(theta));
        V3 out(d,0),side(d.perp(),0);
        float high=h.height*(.838f-.441f*t*t+arm(-.114f,.12f));
        float spread=h.span*t*arm(.66f,.87f);
        V3 knee=out*(spread*.23f)+Y*(high*.418f)+side*arm(-.072f,.072f);
        V3 crown=out*spread+Y*high+X*(high*h.lean);
        V3 fork=mix(knee,crown,.59f)-Y*(.062f*t)+side*arm(-.071f,.092f);
        V3 wood=bark*arm(.81f,1.09f);
        V3 colour=mix(rgb(h.base),rgb(h.sun),arm(.18f,.83f));
        if(!lod){
            rod(root,knee,.04f,wood*.72f,Stem,.026f,5);
            rod(knee,fork,.027f,wood,Stem,.016f,4);
        }else if(lod==1)rod(root,fork,.04f,wood*.83f,Stem,.014f,3);
        else{
            // Even very distant bushes need a grounded silhouette on ridges.
            V3 end=mix(fork,crown,.73f);
            V3 w=side*.052f;
            quad(root-w,root+w,end+w*.59f,end-w*.59f,wood*.75f,Stem);
        }
        float tilt=arm(-.64f,.64f);
        for(int j=0;j<4;j++){
            Rng sprig(arm.bits()|1u);
            float az=j*1.5708f+tilt;
            V3 radial=out*cos(az)+side*sin(az);
            V3 start=j==2?mix(knee,fork,.45f):fork;
            V3 base=crown+radial*sprig(.108f,.215f)+Y*sprig(-.11f,.112f);
            if(j==2)base=mix(knee,base,.53f)+out*(.16f*t)-Y*(.088f*t);
            V3 dir=unit((base-start)*1.35f+Y*.35f+out*(t*.064f));
            V3 normal=unit(out*(.41f*t)+radial*.53f+dir*.32f+Y*(high*.89f-.22f));
            V3 tint=colour*sprig(.91f,1.09f)*(.77f+.31f*base.y);
            float size=h.blade*sprig(.9f,1.1f);
            if(!lod)rod(start,base,.016f,wood,Stem,.007f,3);
            else if(lod==1){
                V3 from=j==2?mix(root,fork,.76f):fork;
                face(from-side*.019f,from+side*.019f,base,wood,Stem);
            }
            for(int k=0;k<3;k++){
                Rng leaf(sprig.bits()|1u);
                float a=theta*.54f+az+k*2.0944f;
                V3 fanDir(cos(a),leaf(-.24f,.54f),sin(a));
                V3 axis=unit(dir+fanDir*leaf(.61f,1.22f)+X*h.lean);
                float l=leaf(.171f,.285f)*size;
                V3 shade=unit(normal+axis*.49f);
                V3 paint=tint*leaf(.91f,1.075f);
                shoot(leaf,base,axis*l,shade,paint,wood*1.28f,size,lod);
            }
        }
    }
}
}
