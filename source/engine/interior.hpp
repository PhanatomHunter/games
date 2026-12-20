#pragma once
#include "mesh.hpp"

namespace cockpit {
using namespace model;
enum Material {Vinyl=12,Metal,Lighted,Speed,Clock,Level,Mirror,Leather,Travel,DashWheel};
const V3 basalt(31,33,35),dark(18,21,24),trim(108,110,109),bright(183,183,166),label(230,223,199),amber(255,137,41),accent(183,49,29);
struct Panel {
    V3 p,r,u,n;
    V3 at(float x,float y,float z=0)const{return p+r*x+u*y+n*z;}
    Panel offset(float x,float y,float z=0)const{return {at(x,y,z),r,u,n};}
    void tile(float w,float h,float thickness,float cut,V3 c,int mat=Vinyl)const{
        // The lip is bevelled rather than a flat colour outline.
        float a=w*.5f,b=h*.5f,m=min(cut,min(a*.89f,b*.84f));
        V2 v[]={{a-m,b},{a,b-m},{a,-b+m},{a-m,-b},{-a+m,-b},{-a,-b+m},{-a,b-m},{-a+m,b}};
        for(int i=0;i<8;i++){
            V2 l=v[i],q=v[(i+1)%8];
            auto A=at(l.x,l.z),B=at(q.x,q.z),C=at(q.x*.984f,q.z*.968f,.0014f),D=at(l.x*.984f,l.z*.968f,.0014f);
            quad(A-n*thickness,B-n*thickness,B,A,c*.75f,mat);
            quad(A,B,C,D,c*1.32f,mat);
            face(p+n*.0014f,D,C,c,mat);
        }
    }
    void bar(float x,float y,float z,float w,float h,V3 c,int mat=Lighted)const{
        V3 a=at(x,y,z),b=r*(w*.5f),d=u*(h*.5f);
        quad(a-b-d,a+b-d,a+b+d,a-b+d,c,mat);
    }
    void circle(float radius,float depth,V3 color,int mat=Vinyl,int steps=24)const{
        rod(p-n*depth,p,radius,color,mat,radius*.96f,steps,true);
    }
    void screen(float w,float h,int mode,float detail=0)const{
        V3 a=r*(w*.5f),b=u*(h*.5f);
        quad(p-a-b,p+a-b,p+a+b,p-a+b,label,mode,detail);
    }
    void screw()const{
        circle(.0052f,.004f,trim,Metal,8);
        bar(0,0,.0007f,.0065f,.0014f,dark,Vinyl);
    }
};
// The dashboard markings are individual 3D quads, independent of browser fonts.
int glyph(char c){
    switch(c){
        case '0':return 0b111101101101111;case '1':return 0b010110010010111;
        case '2':return 0b111001111100111;case '3':return 0b111001111001111;
        case '4':return 0b101101111001001;case '5':return 0b111100111001111;
        case '6':return 0b111100111101111;case '7':return 0b111001001001001;
        case '8':return 0b111101111101111;case '9':return 0b111101111001111;
        case 'A':return 0b010101111101101;case 'B':return 0b110101110101110;
        case 'C':return 0b111100100100111;case 'D':return 0b110101101101110;
        case 'E':return 0b111100110100111;case 'F':return 0b111100110100100;
        case 'G':return 0b111100101101111;case 'H':return 0b101101111101101;
        case 'I':return 0b111010010010111;case 'J':return 0b001001001101111;
        case 'K':return 0b101101110101101;case 'L':return 0b100100100100111;
        case 'M':return 0b101111111101101;case 'N':return 0b101111111111101;
        case 'O':return 0b010101101101010;case 'P':return 0b111101111100100;
        case 'R':return 0b110101110101101;case 'S':return 0b111100111001111;
        case 'T':return 0b111010010010010;case 'U':return 0b101101101101111;
        case 'V':return 0b101101101101010;case 'W':return 0b101101111111101;
        case 'X':return 0b101101010101101;case 'Y':return 0b101101010010010;
        case 'Z':return 0b111001010100111;case '-':return 0b000000111000000;
        default:return 0;
    }
}
void text(Panel t,const char* s,float step,V3 c){
    int n=0;while(s[n])n++;
    for(int i=0;i<n;i++){
        int g=glyph(s[i]);
        for(int y=0;y<5;y++)for(int x=0;x<3;x++)
            if(g&(1<<(14-y*3-x)))t.bar((i*4-2*n+1+x)*step,(2-y)*step,0,step*1.09f,step*1.08f,c);
    }
}
void vent(Panel a){
    a.tile(.09f,.124f,.035f,.012f,trim,Metal);
    a.offset(0,0,.003f).tile(.082f,.116f,.006f,.01f,dark);
    for(int k=-3;k<=3;k++){
        V3 mid=a.at(0,k*.014f,.009f);
        block(mid,a.r*.035f,a.u*.0023f,a.n*.006f,steel,Metal);
    }
    a.offset(0,0,.022f).tile(.027f,.014f,.016f,.003f,basalt);
    a.bar(0,0,.024f,.015f,.002f,bright);
}
void dial(Panel a,int id){
    a.circle(.072f,.034f,basalt);
    a.offset(0,0,.004f).circle(.067f,.006f,bright,Metal,44);
    a.offset(0,0,.007f).circle(.063f,.005f,dark,Vinyl,44);
    a.offset(0,0,.008f).screen(.125f,.125f,Clock,float(id));
    for(int i=0;i<=6;i++){
        float t=-2.32f+4.64f*i/6;
        char number[4]={char('0'+(id==0?i:(2*i)%10)),0,0,0};
        if(id==1&&i>0){number[1]='0';if(i>=5){number[0]='1';number[1]=char('0'+(i*2)%10);number[2]='0';}}
        text(a.offset(.038f*sin(t),.038f*cos(t),.009f),number,id&&i>=5?.00135f:.0017f,label);
    }
    text(a.offset(0,-.031f,.009f),id?"KMH":"RPM",.00169f,amber);
}
void rim(){
    // The centre and column axis come from the original steering sub-mesh.
    // Add a stitched rim, machined spokes, control pods and a centre index.
    Panel wheel{{.425f,1.665f,.306f},-X,unit(V3(0,.892f,.452f)),unit(V3(0,.452f,-.892f))};
    u32 start=nv;
    auto at=[&](float t,float r,float depth){
        return wheel.at(r*sin(t),r*cos(t),depth);
    };
    constexpr int segments=88;
    for(int i=0;i<segments;i++){
        float a=TAU*i/segments,b=TAU*(i+1)/segments;
        bool centre=i==0||i==segments-1;
        bool grip=abs(sin(a))>.82f;
        auto section=[&](float theta,float phi){
            float r=.0169f+.0034f*smooth(.78f,.88f,abs(sin(theta)));
            return at(theta,.153f+r*sin(phi),.0015f+r*cos(phi));
        };
        V3 c=centre?amber:grip?V3(42,39,36):V3(53,52,52);
        for(int j=0;j<12;j++){
            float lo=j*TAU/12,hi=(j+1)*TAU/12;
            quad(section(a,lo),section(b,lo),section(b,hi),section(a,hi),c,DashWheel);
        }
        float r=grip?.0203f:.017f;
        if(!centre)
            rod(at(a,.146f,r*.977f),at(mix(a,b,.56f),.146f,r*.977f),.00112f,accent,DashWheel,.00112f,4);
    }
    Panel hub=wheel.offset(0,0,.043f);
    hub.circle(.059f,.039f,trim,Metal,10);
    hub.offset(0,0,.004f).circle(.054f,.005f,dark,Vinyl,10);
    hub.offset(0,0,.006f).circle(.038f,.005f,basalt,Vinyl,24);
    text(hub.offset(0,0,.007f),"4X4",.0042f,bright);
    for(int k=0;k<6;++k){
        float t=k*TAU/6;
        hub.offset(.045f*sin(t),.045f*cos(t),.006f).screw();
    }
    for(int i=-1;i<=1;i+=2){
        auto pod=wheel.offset(i*.104f,.006f,.024f);
        pod.tile(.055f,.049f,.028f,.01f,trim,Metal);
        pod.offset(0,0,.002f).tile(.048f,.042f,.006f,.006f,dark);
        for(int j=-1;j<=1;j++){
            pod.offset(0,j*.012f,.004f).tile(.036f,.009f,.003f,.002f,basalt);
            pod.bar(0,j*.012f,.006f,.015f,.002f,j?bright:amber);
        }
        wheel.offset(i*.098f,.047f,-.019f).tile(.034f,.092f,.012f,.005f,trim,Metal);
    }
    for(u32 k=start;k<nv;k++)verts[k].material=DashWheel;
}
void upholstery(Panel t,float side){
    const V3 canvas(94,78,59),webbing(47,44,38),stitch(186,157,116);
    t.tile(.29f,.569f,.053f,.041f,webbing,Leather);
    for(int i=0;i<6;i++){
        float y=(i-2.5f)*.085f;
        t.offset(0,y,.012f).tile(.258f,.082f,.024f,.012f,canvas,Leather);
        t.bar(0,y+.034f,.014f,.226f,.0017f,stitch,Leather);
        t.bar(0,y-.036f,.014f,.224f,.0018f,webbing,Leather);
    }
    for(int k=-1;k<=1;k+=2){
        t.offset(k*.165f,.004f,.028f).tile(.067f,.514f,.123f,.032f,canvas*.88f,Leather);
        t.bar(k*.159f,.007f,.03f,.0038f,.442f,accent,Leather);
        Panel strap=t.offset(k*.089f,.024f,.024f);
        strap.tile(.044f,.552f,.008f,.008f,dark,Leather);
        strap.bar(-.014f,0,.0023f,.002f,.534f,trim,Leather);
        strap.bar(.014f,0,.0023f,.002f,.534f,trim,Leather);
        strap.offset(0,.10f,.007f).tile(.041f,.132f,.012f,.007f,accent,Leather);
        strap.bar(0,.144f,.009f,.023f,.004f,bright);
        strap.offset(0,-.015f,.009f).tile(.056f,.042f,.011f,.005f,steel,Metal);
        strap.bar(0,-.015f,.011f,.045f,.023f,webbing,Leather);
    }
    Panel head{{side*.425f,2.057f,-.248f},X,Y,Z};
    head.tile(.212f,.133f,.035f,.035f,canvas,Leather);
    head.offset(0,.002f,.006f).tile(.138f,.048f,.008f,.009f,webbing,Leather);
    text(head.offset(0,.003f,.009f),"4X4",.005f,stitch);
    for(int j=0;j<4;j++){
        cube({side*.425f,1.352f,-.097f+.067f*j},.13f,.009f,.032f,canvas,Leather);
    }
    cube({side*.202f,1.39f,-.093f},.026f,.062f,.039f,basalt,Vinyl);
    cube({side*.202f,1.45f,-.093f},.021f,.01f,.033f,red,Vinyl);
}
void instruments(){
    rim();
    const V3 u=unit(V3(0,1,.43f)),n=unit(V3(0,.43f,-1));
    Panel main{{.425f,1.789f,.498f},-X,u,n};
    main.offset(0,.007f,-.024f).tile(.522f,.224f,.161f,.034f,basalt,Leather);
    main.offset(0,.003f,-.013f).tile(.501f,.193f,.022f,.021f,trim,Metal);
    main.tile(.488f,.184f,.021f,.018f,dark);
    for(int i=-1;i<=1;i+=2){
        auto dialP=main.offset(i*.142f,.002f,.015f);
        dial(dialP,i<0?0:1);
        for(int j=-1;j<=1;j+=2)main.offset(.225f*i,.067f*j,.006f).screw();
    }
    main.offset(0,.016f,.006f).tile(.136f,.128f,.028f,.012f,steel,Metal);
    main.offset(0,.016f,.010f).screen(.126f,.117f,Speed);
    main.bar(0,.072f,.011f,.1f,.0023f,amber);
    text(main.offset(0,.054f,.011f),"KMH",.00228f,bright);
    main.bar(0,-.027f,.011f,.088f,.0018f,amber);
    for(int i=0;i<5;i++){
        main.offset((i-2)*.021f,-.066f,.007f).tile(.018f,.0098f,.004f,.0014f,i%2?amber:trim,i%2?Lighted:Metal);
    }
    block(main.at(0,.119f,.013f),main.r*.225f,u*.008f,n*.059f,basalt,Leather);
    main.bar(0,.116f,.073f,.422f,.0018f,accent,Leather);
    vent(main.offset(-.31f,-.026f,.017f));
    // An angled expedition console with artificial horizon and strut telemetry.
    V3 left=unit(V3(-1,0,-.20f)),vertical=unit(V3(-.082f,1,.41f));
    Panel centrePanel{{.002f,1.741f,.414f},left,vertical,unit(cross(left,vertical))};
    auto& t=centrePanel;
    t.offset(0,-.095f,-.052f).tile(.322f,.45f,.19f,.018f,basalt);
    t.offset(0,.002f,-.009f).tile(.316f,.231f,.083f,.016f,trim,Metal);
    t.tile(.303f,.22f,.012f,.012f,basalt);
    t.offset(0,0,.004f).tile(.276f,.183f,.01f,.008f,dark);
    t.offset(-.044f,.001f,.006f).screen(.163f,.145f,Level);
    t.offset(.085f,.001f,.006f).screen(.085f,.145f,Travel);
    text(t.offset(-.044f,.083f,.007f),"ATTITUDE",.00257f,amber);
    text(t.offset(.085f,.083f,.007f),"SUSP",.00241f,label);
    text(t.offset(0,-.082f,.007f),"EXPEDITION  4X4",.00227f,bright);
    for(int i=-1;i<=1;i+=2){
        for(int j=-1;j<=1;j+=2)t.offset(.14f*i,.094f*j,.006f).screw();
        auto knob=t.offset(i*.111f,-.165f,.02f);
        knob.circle(.036f,.096f,dark);
        knob.offset(0,0,.006f).circle(.031f,.005f,bright,Metal);
        knob.offset(0,0,.011f).circle(.026f,.006f,basalt);
        knob.bar(0,.018f,.012f,.0046f,.013f,amber);
    }
    for(int i=-2;i<=2;i++){
        Panel toggle=t.offset(i*.031f,-.155f,.004f);
        toggle.tile(.026f,.051f,.075f,.003f,dark);
        toggle.offset(0,.007f,.012f).tile(.021f,.027f,.02f,.003f,i?steel:accent,i?Metal:Vinyl);
        toggle.bar(0,-.013f,.01f,.012f,.003f,i?amber:red);
    }
    Panel passenger{{-.508f,1.697f,.468f},-X,u,n};
    passenger.tile(.543f,.265f,.12f,.023f,basalt,Leather);
    passenger.offset(0,0,.01f).tile(.48f,.17f,.018f,.024f,dark);
    text(passenger.offset(-.028f,.01f,.014f),"EXPEDITION",.0061f,trim);
    vent(passenger.offset(-.25f,.013f,.029f));vent(passenger.offset(.19f,.02f,.017f));
    for(int j=-1;j<=1;j+=2){
        float k=j;
        // Padded A-pillar grab rail, windscreen mounting hardware and door trim.
        rod({k*.71f,1.858f,.55f},{k*.656f,2.205f,.429f},.019f,dark,Leather,.019f,12);
        for(int i=0;i<=1;i++){
            V3 q(k*(i?.656f:.71f),i?2.205f:1.858f,i?.429f:.55f);
            rod(q,q+V3(.072f*k,0,.075f),.024f,trim,Metal);
        }
        Panel door{{k*.775f,1.673f,.036f},Z*k,Y,X*(-k)};
        door.tile(.813f,.274f,.08f,.071f,dark,Leather);
        door.offset(0,.003f,.012f).tile(.677f,.159f,.024f,.042f,basalt);
        door.offset(.083f,.013f,.055f).tile(.231f,.042f,.05f,.013f,trim,Metal);
        door.offset(.092f,.024f,.059f).tile(.17f,.018f,.009f,.008f,dark);
        door.bar(0,.096f,.018f,.683f,.004f,accent);
        // Thin inset on the angled wing-mirror surface of the OBJ.
        Panel wing{{k*1.032f,1.970f,.4485f},unit(V3(-1,0,.321f*k)),Y,unit(V3(-.321f*k,0,-1))};
        wing.screen(.129f,.211f,Mirror,k);
        upholstery({{k*.425f,1.647f,-.152f},X,unit(V3(0,1,-.15f)),unit(V3(0,.15f,1))},k);
        for(int i=0;i<5;i++){
            Panel detail=door.offset((i-2)*.118f,-.021f,.017f);
            detail.tile(.107f,.095f,.013f,.014f,ink,Leather);
            detail.bar(0,-.042f,.003f,.078f,.0022f,trim,Leather);
        }
        door.offset(.228f,-.092f,.018f).circle(.064f,.023f,dark,Vinyl);
        for(int i=-4;i<=4;i++){
            float y=i*.0115f;
            door.bar(.228f,-.092f+y,.020f,sqrt(.0031f-y*y)*2,.0036f,trim,Metal);
        }
        rod({.709f*k,2.25f,-.759f},{.712f*k,2.257f,.388f},.033f,basalt,Leather,.034f,12);
        rod({.711f*k,2.255f,-.732f},{.689f*k,1.029f,-.702f},.036f,trim,Metal,.036f,12);
        rod({.708f*k,2.164f,-.73f},{.701f*k,1.64f,-.719f},.043f,dark,Leather,.043f,12);
        for(int i=0;i<10;i++){
            V3 k0(0,1.91f,0);
            k0.x=k*(.084f+.065f*i);k0.z=.594f;
            rod(k0,k0-Z*.009f,.0051f,trim,Metal,.0047f,8,true);
        }
    }
    rod({.715f,2.255f,-.736f},{-.715f,2.255f,-.736f},.035f,trim,Metal,.035f,12);
    // Shift lever, low-range gate, and stitched tunnel sides.
    for(int i=0;i<2;i++){
        V3 base(i?-.081f:.076f,1.35f,.142f);
        V3 top=base+V3(.016f,i?.185f:.265f,-.028f);
        rod(base,top,.011f,steel,Metal);
        for(int j=0;j<5;j++)rod(base+Y*(j*.014f),base+Y*((j+1)*.014f),.053f-.007f*j,dark,Leather,.043f-j*.007f,12);
        rod(top-Y*.024f,top+Y*.025f,.033f,basalt,Leather,.038f,12,true);
        rod(top+Y*.025f,top+Y*.027f,.029f,i?amber:trim,Metal,.026f,12,true);
    }
    // Geometry around, and just in front of, the OEM rear-view mirror.
    Panel rear{{.012f,2.188f,.342f},-X,Y,-Z};
    rear.tile(.243f,.076f,.052f,.012f,dark);
    rear.offset(0,0,.0025f).screen(.232f,.061f,Mirror);
    rear.bar(.1f,-.034f,.0028f,.008f,.003f,amber);
}
}
EXPOSE(buildCabin) int buildCabin(){model::begin();cockpit::instruments();return model::ni;}
