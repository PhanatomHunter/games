#pragma once
#include "desert.hpp"
namespace model {
// Helicopter built around a tapered fuselage. Rotor meshes have separate
// material IDs so they can rotate about their hubs in both shader passes.
void helicopter(){
    V3 body=rgb(0x534f44),trim=rgb(0xf5e1b9),window=rgb(0x394655);
    float z[]={-2.48f,-1.46f,-.75f,.43f,1.34f,2.19f,2.52f};
    float w[]={.35f,.89f,1.03f,1.06f,.93f,.65f,.23f};
    float u[]={.55f,.93f,1.02f,1.f,.83f,.28f,-.22f};
    float b[]={-.17f,-.81f,-.92f,-.98f,-.86f,-.66f,-.45f};
    V3 ring[7][11];
    for(int i=0;i<7;i++){
        for(int j=0;j<=10;j++){
            float a=TAU*j/10.f;
            ring[i][j]={signedRoot(sin(a))*w[i],(u[i]+b[i])*.5f+signedRoot(cos(a))*(u[i]-b[i])*.5f,z[i]};
            if(!i||!j)continue;
            bool glass=i>=3&&i<6&&((j>=2&&j<=3)||(j>=8&&j<=9));
            V3 a0=ring[i-1][j-1],c0=ring[i][j-1],c1=ring[i][j],a1=ring[i-1][j];
            quad(a0,c0,c1,a1,glass?window:(j==4||j==7?red:body),glass?Canopy:Paint);
            if(glass){rod(a0,a1,.037f,trim);rod(a0,c0,.038f,body);rod(a1,c1,.037f,body);}
        }
    }
    rod({0,.21f,-1.45f},{0,.93f,-7.4f},.44f,body,Paint,.14f,9);
    rod({0,.85f,-6.7f},{0,.92f,-7.24f},.172f,red,Paint,.155f);
    block({0,1.39f,-7.24f},X*.048f,V3(0,.83f,-.32f),Z*.36f,body);
    cube({0,.94f,-5.8f},1.24f,.05f,.29f,body);
    rod({0,.3f,-.32f},{0,1.61f,-.32f},.122f,steel,Alloy);
    cube({0,1.04f,-.63f},.58f,.25f,.99f,body);
    for(int i=-1;i<=1;i+=2){
        float s=i;rod({s*1.16f,-1.53f,-1.87f},{s*1.16f,-1.53f,1.73f},.052f,ink);
        rod({s*1.16f,-1.53f,1.73f},{s*1.16f,-1.37f,2.07f},.047f,ink);
        for(int j=-1;j<=1;j+=2)rod({s*.61f,-.63f,j*1.f},{s*1.16f,-1.53f,j*1.f},.063f,steel);
        rod({s*.53f,1.1f,-1.48f},{s*.54f,1.14f,-2.28f},.197f,ink);
    }
    cube({0,1.62f,-.32f},5.8f,.026f,.108f,ink,Rotor);
    cube({0,1.62f,-.32f},.114f,.023f,5.8f,ink,Rotor);
    cube({.21f,1.1f,-7.32f},.02f,.85f,.069f,rubber,TailRotor);
    cube({.21f,1.1f,-7.32f},.02f,.071f,.85f,rubber,TailRotor);
    cube({0,-.78f,1.54f},.2f,.17f,.17f,chalk,Light);
}
}
EXPOSE(buildHeli) int buildHeli(){model::begin();model::helicopter();return model::ni;}
