#pragma once
// The simulation tracks only real, load-bearing surfaces. These records
// are a subset of the AABBs sent to the flight solver, in the same frame.
static AABB decks[48];
static int deckCount;
static void deck() {
    if (deckCount<48 && out.solids) decks[deckCount++]=out.bounds[out.solids-1];
}
extern "C" void* platforms(){return decks;}
extern "C" int platform_count(){return deckCount;}
extern "C" int skyline(u32 x,u32 z,u32 seed){
    Address band{u32(int(x)>>1),0,u32(int(z)>>1),seed+73021u};
    Address tower{x,0,z,seed+99167u};
    return 10+int(3.f*band.rnd(83)+9.f*tower.rnd(92))+(tower.rnd(34)>.89f?2:0);
}
// Cantilevered washing and service platforms. The end of the slab sits
// outside the deepest bay; its middle and outer lip stay open for flight.
static void serviceDeck(Front f, Address a, float outer, float length, int lod){
    float side=a.rnd(44)>.5f?1:-1;
    float w=5.62f+2.19f*a.rnd(74);
    float u=side*minimum(length*.355f,2.61f+2.37f*a.rnd(93));
    float end=15.35f+a.rnd(602)*.29f-outer;
    float at=end*.5f-.05f;
    f.add(0,u,0,at,w,.181f,end+.1f,.1f,1,0,.57f);
    f.solid(u,0,at,w,.181f,end+.1f);
    deck();
    f.add(3,u,-.133f,end-.044f,w+.055f,.16f,.133f,.3f,.87f);
    if(lod==2)return;
    for(int s=-1;s<=1;s+=2){
        float x=u+s*(w*.5f-.068f);
        f.add(3,x,-.239f,at,.112f,.25f,end+.18f);
        f.add(3,x,.564f,end-.14f,.07f,1.02f,.07f);
        f.solid(x,.54f,end-1.13f,.07f,1.046f,2.19f);
        f.add(3,x,1.047f,end-1.16f,.054f,.063f,2.16f);
        f.add(3,x,.51f,end-1.13f,.041f,.034f,2.18f);
        f.add(3,x,.54f,end-2.14f,.066f,.91f,.066f);
        f.add(3,x,-.754f,end-1.38f,.086f,.1f,2.77f,0,1,-.424f);
    }
    if(a.rnd(42)<.73f){
        float x=u+side*(.5f*w-.16f);
        f.add(3,x,1.11f,end-.27f,.064f,2.23f,.064f);
        f.add(3,x,2.16f,end+.025f,.085f,.078f,.62f);
        f.add(6,x,2.f,end+.256f,.162f,.223f,.162f,0,2.33f);
        f.glow(x,1.89f,end+.256f,2.45f);
    }
    if(!lod){
        for(int i=-3;i<=3;i++)f.add(3,u+i*w*.139f,-.141f,at,.077f,.132f,end);
        f.add(3,u,.078f,end-.045f,w,.048f,.082f,0,1.42f);
    }
}
// Folded panels overlap down the slope. A continuous collision envelope
// keeps the wings out of the open eave even at a reduced draw LOD.
static void sheets(Front f,Address a,int lod,float u,float h,float v,float w,float d,float slope,int key){
    int count=lod==2?1:int(w/1.17f)+1;
    float span=w/count, finish=a.rnd(key);
    const int first=out.count;
    for(int i=0;i<count;i++){
        float r=a.rnd(key+22+i),x=u-w*.5f+(i+.5f)*span;
        float color=r>.86f?a.rnd(key+53+i):finish;
        f.add(4,x,h+.023f*(i%2)-r*.01f,v+.145f*(r-.5f),span+.055f,.068f,d+.141f*r,
              23.f+a.rnd(key+712+i),.77f+.49f*r,slope,color);
        if(!lod){
            f.add(3,x-span*.5f,h+.042f,v,.023f,.046f,d+.093f,0,1.14f,slope);
            f.add(3,x,h-.101f,v,.061f,.143f,d+.026f,0,.73f,slope);
        }
    }
    f.solid(u,h,v,w+.077f,.129f+d*slope,d+.2f);
    if(w>=1.64f && d>=1.32f) registerRoof(first,count,lod?1:3,key==1350?2:1);
    f.add(3,u,h-d*.5f*slope-.062f,v+d*.5f,w+.06f,.113f,.089f,0,1.45f);
    if(!lod)f.add(3,u,h-d*.5f*slope-.096f,v+d*.5f+.063f,w+.18f,.063f,.104f,0,1.71f);
}
static void sash(Front f,int lod,float x,float y,float z,float w,float h,float t,float light){
    f.add(2,x,y,z+.024f,w,h,.047f,int(15.99f*t),light,0,t);
    if(light>0)f.glow(x,y,z+.152f,.77f*light,w,h);
    if(lod>1)return;
    int n=int(w/.57f)+1;
    for(int i=0;i<=n;i++)f.add(3,x-w*.5f+w*i/n,y,z+.067f,.039f,h+.066f,.053f,0,1.51f);
    const float bars[]={-.5f,.237f,.5f};for(float dy:bars)f.add(3,x,y+h*dy,z+.068f,w+.094f,.042f,.067f,0,1.23f);
    f.add(0,x,y-h*.5f-.071f,z+.06f,w+.23f,.104f,.238f,0,.88f,0,.44f);
}
static void yagi(Front f,int lod,float x,float z,float base,float height,float yaw){
    Front mast{out,f.X(x,z),f.y+base,f.Z(x,z),f.cs,f.sn,f.dir};
    if(yaw>.5f){mast.cs=-f.sn;mast.sn=f.cs;mast.dir=(f.dir+1)%4;}
    mast.add(3,0,height*.5f,0,.045f,height,.045f);
    mast.add(3,0,height-.264f,0,3.39f,.052f,.048f);
    mast.add(3,-.27f,height-1.05f,0,1.95f,.041f,.041f);
    if(lod<2){
        for(int j=-5;j<=5;j++)mast.add(3,j*.313f,height-.223f,0,.019f,.02f,.978f-j*.052f,0,1.23f);
        for(int j=0;j<6;j++)mast.add(3,.56f-j*.336f,height-1.019f,0,.023f,.022f,.597f+.043f*j);
        mast.add(3,0,height-.48f,0,.121f,.32f,.095f);
        mast.solid(0,height*.5f,0,.084f,height,.084f);
        mast.add(3,.061f,.43f*height,0,.021f,.935f*height,.021f);
    }
    if(yaw>.66f){
        mast.add(5,0,height+.071f,0,.133f,.194f,.133f,0,1.11f);
        mast.glow(0,height+.097f,0,-.88f);
    }
}
static void crown(u32 x,u32 z,u32 seed,int level,float y,int lod){
    Course dwelling(out);
    Address a{x,u32(level),z,seed+7971u};
    auto r=[&](int i){return a.rnd(i);};
    Storey b=shell(x,u32(level-1),z,seed);
    int k=int(4*r(234))%4;
    float cs=quadrant((k+1)%4),sn=quadrant(k);
    float w=(k%2?b.rz:b.rx)+1.51f,d=(k%2?b.rx:b.rz)+1.51f;
    Front f{out,b.x,y+.13f,b.z,cs,sn,k};
    // The kerb and flat deck are continuous. A tiled coat and mineral drips
    // use a dedicated material flag on the walking surface.
    f.add(0,0,0,0,w*2,.32f,d*2,23,.81f,0,r(455));
    f.solid(0,0,0,w*2,.32f,d*2);deck();
    float curb=r(630)>.51f?.41f:.65f;
    for(int s=-1;s<=1;s+=2){
        float px=(w-.087f)*s,pz=(d-.087f)*s;
        f.add(0,px,.16f+curb*.5f,0,.169f,curb,d*2,0,.91f,0,r(546));
        f.add(0,0,.16f+curb*.5f,pz,w*2,curb,.172f,0,.81f,0,r(546));
        if(lod<2){
            f.add(3,px,.166f+curb,0,.204f,.04f,d*2,0,1.31f);
            f.add(3,0,.166f+curb,pz,w*2,.042f,.206f,0,1.31f);
            if(curb<.5f){
                for(int j=-5;j<=5;j++)f.add(3,w*j*.193f,.872f,pz,.031f,.678f,.031f);
                f.add(3,0,1.18f,pz,w*1.95f,.041f,.049f);
            }
        }
    }
    float h=2.6f+.67f*r(48),tw=w*(.94f+.346f*r(707)),td=d*(.773f+.519f*r(156));
    float u=-w+.45f+.5f*tw,v=-d+.58f+.5f*td,front=v+.5f*td;
    float lintel=h+.16f;
    bool kitchen=r(746)<.721f;
    f.add(0,u,h*.5f+.16f,v,tw,h,td,0,.86f,0,r(131));
    f.solid(u,h*.5f+.16f,v,tw,h,td);
    float door=u+.256f*tw;
    sash(f,lod,u-.189f*tw,1.654f,front,tw*.462f,1.48f,r(41),kitchen?1.264f:-1.f);
    sash(f,lod,door,1.315f,front,1.116f,2.188f,r(44),kitchen?1.63f:.56f);
    Front side{out,f.X(u+.5f*tw,v),f.y,f.Z(u+.5f*tw,v),-sn,cs,(k+1)%4};
    Front rear{out,f.X(u,v-.5f*td),f.y,f.Z(u,v-.5f*td),-cs,-sn,(k+2)%4};
    Front wall{out,f.X(u-.5f*tw,v),f.y,f.Z(u-.5f*tw,v),sn,-cs,(k+3)%4};
    sash(wall,lod,td*.13f,1.67f,0,td*.56f,1.42f,r(16),r(111)<.49f?-1.f:.678f);
    sash(rear,lod,tw*.134f,1.75f,0,tw*.51f,1.45f,r(47),r(222)<.44f?-1.f:.89f);
    float slope=.039f+.043f*r(23);
    float roof=lintel+.093f+(td+1)*.5f*slope;
    bool stacked=tw>6.9f&&td>6.38f&&r(4567)<.633f;
    if(stacked){
        // Two generations of additions share one load-bearing spine. The
        // upper shack is set back to make room for the flashing and gutter.
        float rw=tw*(.5f+.241f*r(721)),rd=td*(.46f+.24f*r(774));
        float rise=1.27f+1.31f*r(438),su=u-.5f*(tw-rw)+.15f,sv=v-.5f*(td-rd)+.16f;
        f.add(0,su,lintel+rise*.5f,sv,rw,rise,rd,0,.839f,0,r(875));
        f.solid(su,lintel+rise*.5f,sv,rw,rise,rd);
        sash(f,lod,su,lintel+.59f*rise,sv+.5f*rd,rw*.789f,rise*.563f,r(641),r(1239)<.49f?-1.f:.743f);
        Front re{out,f.X(su+.5f*rw,sv),f.y,f.Z(su+.5f*rw,sv),-sn,cs,(k+1)%4};
        sash(re,lod,0,lintel+.61f*rise,0,rd*.618f,rise*.54f,r(231),r(785)<.68f?-1.f:.67f);
        sheets(f,a,lod,su,lintel+rise+.26f,sv,rw+.77f,rd+1.074f,.039f,2603);
        float lowD=td-rd+.67f;
        sheets(f,a,lod,u,lintel+lowD*.05f+.161f,front-.5f*lowD+.734f,tw+.971f,lowD,.089f,1017);
        float right=tw-rw+.324f;
        sheets(f,a,lod,u+.5f*tw-right*.5f+.372f,lintel+.216f,sv-.392f,right+.331f,rd+.724f,.041f,1129);
        if(lod<2){
            f.add(3,su,lintel+.189f,sv+.5f*rd+.365f,rw+.61f,.098f,.856f);
            for(int i=-3;i<=3;i++)f.add(3,su+i*rw*.155f,lintel+.535f,sv+.5f*rd+.708f,.038f,.691f,.042f);
            f.add(3,su,lintel+.845f,sv+.5f*rd+.708f,rw*.946f,.052f,.042f);
        }
        yagi(f,lod,su-.207f*rw,sv,lintel+rise+.087f,2.476f+2.31f*r(217),r(82));
    }else{
        sheets(f,a,lod,u,roof,v,tw+.97f,td+1.26f,slope,1017);
        if(r(981)<.688f&&tw>5.4f&&td>4.7f){
            float ax=u+.201f*tw,az=v-.196f*td;
            float platform=roof+.166f+.227f*td*slope;
            f.add(3,ax,platform,az,3.044f,.105f,1.881f);
            f.add(3,ax,platform-.153f,az,2.783f,.267f,1.609f);
            if(lod<2)f.add(22,ax,platform+.063f,az,1.03f,1.03f,1.03f,0,.942f,0,r(738));
            else f.add(3,ax,platform+.565f,az,2.586f,1.16f,1.37f);
            f.solid(ax,platform+.615f,az,2.997f,1.37f,1.743f);
        }
        yagi(f,lod,u-tw*.293f,v-td*.28f,roof-.041f,2.47f+2.168f*r(211),r(82));
    }
    float porchW=tw*(.546f+.41f*r(593)),porchD=2.31f+1.26f*r(62);
    porchD=minimum(porchD,d-front-.94f);
    float porchU=u-(tw-porchW)*.5f,lip=front+porchD-.16f;
    sheets(f,a,lod,porchU,2.597f,front+.5f*porchD-.161f,porchW+.41f,porchD,.132f,1350);
    float lx=u-tw*.21f,lz=front+1.39f;
    f.add(6,lx,2.027f,lz,.149f,.202f,.149f,0,1.72f);
    f.glow(lx,1.973f,lz,kitchen?3.04f:1.72f);
    if(lod<2){
        f.add(3,lx,2.284f,lz,.023f,.378f,.023f);
        // An uninsulated bulb on a loose cable by the service door.
        float outlet=door+.703f;
        f.add(3,outlet,2.464f,front+.379f,.061f,.06f,.771f);
        f.add(3,outlet,2.383f,front+.754f,.041f,.214f,.05f);
        f.add(6,outlet,2.235f,front+.754f,.12f,.16f,.12f);
        f.glow(outlet,2.173f,front+.785f,1.967f);
        f.add(18,door+.93f,.166f,front+.328f,.73f,.73f,.73f,0,1.39f,0,r(8254));
        f.solid(door+.93f,.381f,front+.328f,.997f,.467f,.412f);
        f.add(3,lx,2.153f,lz,.086f,.11f,.084f);
        for(int s=-1;s<=1;s+=2){
            float post=porchU+s*(porchW*.5f+.023f);
            f.add(3,post,1.207f,lip-.116f,.062f,2.273f,.061f);
            f.solid(post,1.207f,lip-.116f,.086f,2.271f,.083f);
        }
        if(kitchen){
            f.add(21,lx,.161f,lz,1,1,1,0,1.23f,0,r(606));
            f.solid(lx,.623f,lz,1.65f,.948f,1.536f);
        }else{
            f.add(18,lx,.161f,lz,1.08f,1.08f,1.08f,0,1.36f,0,r(606));
            f.solid(lx,.497f,lz,1.483f,.716f,.632f);
        }
        f.add(3,door,1.145f,front+.093f,1.23f,.061f,.084f);
        for(int j=0;j<5;j++)f.add(3,door-.445f+j*.218f,.719f,front+.093f,.168f,.782f,.093f);
        f.add(0,door,.209f,front+.271f,1.469f,.11f,.524f,0,.67f,0,.58f);
        // Patch pipes run from eave to gutter. Their elbow fittings stand
        // proud of the standing seams.
        for(int j=0;j<2;j++){
            float dx=u-.5f*tw+.137f+j*.146f;
            f.add(3,dx,.5f*lintel,front+.134f,.087f,lintel,.082f);
            for(int i=0;i<4;i++)f.add(3,dx,.39f+i*.674f,front+.134f,.124f,.111f,.117f);
        }
        if(out.mounts<Stream::maxMachines){
            out.machines[out.mounts++]={side.X(-td*.22f,.27f),side.y+1.9f,side.Z(-td*.22f,.27f),float(side.dir),1.13f,1.13f,1.13f,9,0,1.18f,0,r(294)};
            side.solid(-td*.22f,1.9f,.27f,1.34f,.963f,.571f);
        }
    }
    bool extra=(w*2-tw>4.32f && r(983)>.317f);
    float backU=u+.5f*tw+.32f,backW=w-backU-.41f,backD=d*(.53f+.397f*r(686));
    float backV=-d+.426f+backD*.5f,backH=2.226f+1.08f*r(247);
    if(extra){
        registerHome(dwelling,a);
        dwelling=Course(out);
        f.add(0,backU+backW*.5f,backH*.5f+.16f,backV,backW,backH,backD,0,.933f,0,r(98));
        f.solid(backU+backW*.5f,backH*.5f+.16f,backV,backW,backH,backD);
        sash(f,lod,backU+backW*.5f,1.498f,backV+backD*.5f,backW*.71f,1.39f,r(458),r(298)>.63f?.83f:-1.f);
        sheets(f,a,lod,backU+backW*.5f,backH+.383f,backV,backW+.64f,backD+.863f,.041f,1847);
    }else{
        sash(side,lod,0,1.531f,0,td*.308f,1.108f,r(482),kitchen?.69f:-1.f);
    }
    registerHome(dwelling,a,extra?8032:8031);
    Course workshop(out);
    // A second household, an equipment yard or an open-sided workshop
    // occupies the return. Its windows and eaves face the central passage.
    float edge=w-maximum(2.42f,minimum(.569f*w,backW-.02f));
    float start=extra?backV+.5f*backD+.46f:-d+3.637f;
    float end=d-2.08f-.917f*r(3537);
    float width=w-.226f-edge,depth=end-start,centre=(start+end)*.5f;
    float yard=r(5248);
    Front lane{out,f.X(edge,centre),f.y,f.Z(edge,centre),sn,-cs,(k+3)%4};
    if(depth>3.1f&&width>2.14f){
        float high=1.94f+.927f*r(9820);
        bool enclosed=yard<.493f;
        if(yard<.786f){
            if(enclosed){
                lane.add(0,0,high*.5f+.16f,-width*.5f,depth,high,width,0,.89f,0,r(637));
                lane.solid(0,high*.5f+.16f,-width*.5f,depth,high,width);
                int panes=depth>6.47f?3:2;
                for(int j=0;j<panes;j++){
                    float c=depth*((j+.5f)/panes-.5f),glass=r(2102+j);
                    sash(lane,lod,c,.57f*high+.149f,0,depth*.793f/panes,high*.557f,r(3106+j),glass<.411f?-1.f:.48f+glass*.787f);
                }
                sash(f,lod,edge+.495f*width,high*.57f+.208f,end,width*.644f,high*.584f,r(157),.772f);
            }else{
                for(int sideSign=-1;sideSign<=1;sideSign+=2){
                    for(int row=0;row<2;row++){
                        float j=sideSign*(depth*.5f-.17f),m=-.11f-row*(width-.22f);
                        lane.add(3,j,high*.5f+.24f,m,.083f,high+.247f,.083f);
                        lane.solid(j,high*.5f+.24f,m,.103f,high+.247f,.103f);
                    }
                }
                lane.add(3,0,high+.126f,-.121f,depth,.114f,.14f);
            }
            sheets(lane,a,lod,0,high+.361f,-width*.5f+.239f,depth+.737f,width+1.006f,.075f,2561);
            if(lod<2){
                if(enclosed){
                    lane.add(3,0,.72f,.277f,depth*.948f,.06f,.046f);
                    for(int i=-3;i<=3;i++)lane.add(3,depth*.15f*i,.469f,.277f,.035f,.621f,.047f);
                    if(out.mounts<Stream::maxMachines){
                        out.machines[out.mounts++]={lane.X(-depth*.32f,.308f),lane.y+.592f,lane.Z(-depth*.32f,.308f),float(lane.dir),1,1,1,9,0,1.16f,0,r(598)};
                        lane.solid(-depth*.32f,.598f,.312f,1.11f,.918f,.781f);
                    }
                    lane.add(17,0,.16f,.415f,1,1.245f,1,0,1.4f,0,r(827));
                    lane.solid(0,.638f,.434f,1.727f,.99f,.704f);
                }else{
                    lane.add(6,.17f*depth,high-.233f,-.32f,.145f,.201f,.145f);
                    lane.add(3,.17f*depth,high+.012f,-.32f,.036f,.42f,.036f);
                    lane.glow(.17f*depth,high-.268f,-.32f,2.38f);
                    lane.add(19,.17f*depth,.166f,-1.036f,1.279f,1.279f,1.279f,0,1.29f,0,r(2283));
                    lane.solid(.17f*depth,.993f,-1.036f,2.03f,1.686f,.947f);
                }
            }
        }
        float base=yard<.493f?high+.579f:.166f;
        float span=minimum(1.13f,depth*.283f);
        int units=depth>6.95f&&yard>.786f?2:1;
        for(int j=0;j<units;j++){
            float pos=(j-(units-1)*.5f)*2.857f*span-(yard>.493f&&yard<.786f?depth*.24f:0.f);
            if(lod<2)lane.add(22,pos,base,-width*.487f,span,span,span,0,1.211f,0,r(7173+j));
            else lane.add(3,pos,base+.59f,-width*.487f,span*2.55f,span*1.18f,span*1.39f);
            lane.solid(pos,base+.59f*span,-width*.487f,span*2.73f,span*1.27f,span*1.372f);
            if(!lod&&yard>.786f){
                for(int s=0;s<4;s++)lane.add(3,pos,.238f,-width*.43f+1.147f+s*.124f,3.264f*span,.104f,.099f);
            }
        }
    }
    registerHome(workshop,a,8033);
    // Tank pads can sit on the mechanical annex or on the open terrace.
    int tanks=backW>6.25f&&r(95)>.67f?3:backW>4.21f&&r(992)>.31f?2:1;
    float tz=extra?backV:-d+1.838f,ty=extra?backH+.678f:.16f;
    f.add(3,w-.548f-tanks*.993f,ty+.015f,tz,tanks*1.986f,.109f,1.937f);
    for(int j=0;j<tanks;j++){
        float tx=w-1.556f-j*1.986f,scale=.823f+.216f*r(325+j);
        if(lod<2)f.add(13,tx,ty+.065f,tz,scale,scale,scale,0,1.37f,0,r(304+j));
        else f.add(3,tx,ty+1.32f,tz,1.546f,2.34f,1.55f,0,.966f);
        f.solid(tx,ty+1.38f,tz,1.872f,2.66f,1.853f);
        if(!lod)f.add(3,tx,ty+.323f,tz+1.027f,.104f,.61f,.106f);
    }
    if(lod==2)return;
    if(r(213)>.42f)yagi(f,lod,w-.46f,d-.512f,.16f,3.663f+2.46f*r(534),r(621));
    if(r(531)<.81f&&yard>.493f){
        f.add(12,w-.987f,1.096f,d-1.734f,1,1,1,0,.99f);
        f.solid(w-.987f,.932f,d-1.734f,1.16f,1.56f,1.19f);
    }
    // Small water main and service cable beside the laundry walk.
    if(backW>4.7f&&depth>4.f&&yard<.786f){
        for(int i=0;i<3;i++){
            float wx=edge-.958f-.124f*i;
            f.add(3,wx,.249f,centre,.091f,.112f,depth+.87f,0,1.3f);
            f.add(3,wx,.505f,start-.352f,.075f,.698f,.083f);
            f.add(3,wx+.534f,.866f,start-.352f,1.133f,.094f,.096f);
        }
    }
    // Laundry runs along the parapet, leaving the middle open for walking.
    float left=maximum(-.28f*w,w-7.471f),right=w-.545f,len=right-left,zLine=d-.754f;
    if(r(412)<.875f){
        f.solid((left+right)*.5f,1.696f,zLine,len,1.308f,.138f);
        const float ends[]={left,right};for(float j:ends){
            f.add(3,j,1.335f,zLine,.048f,2.32f,.048f);
            f.solid(j,1.335f,zLine,.071f,2.32f,.071f);
        }
        int N=int(len/.784f);
        for(int j=0;j<N;j++){
            float t=(j+.5f)/N;
            float ux=left+t*len,hy=2.389f-t*(1-t)*.67f;
            out.box(f.X(ux,zLine),f.y+hy,f.Z(ux,zLine),k*1.570796327f,len/N+.02f,.019f,.019f,10,0,1,(t*2.f-1.f)*.67f/len,0);
            if(r(170+j)>.78f)continue;
            float height=.691f+.483f*r(219+j);
            f.add(7,ux,hy-height*.5f,zLine,.596f+r(2115+j)*.148f,height,.03f,r(911+j),1.41f,0,j%3==0?.128f:r(4131+j));
            if(!lod)for(int s=-1;s<=1;s+=2)f.add(3,ux+.167f*s,hy,zLine,.023f,.087f,.04f);
        }
    }
    // The domestic garden continues past the patio posts on some roofs.
    float run=d-lip-1.26f;
    if(run>2.67f){
        int pots=int(run/1.755f);
        Front fence{out,f.X(-w+.71f,lip+.221f),f.y,f.Z(-w+.71f,lip+.221f),-sn,cs,(k+1)%4};
        for(int j=0;j<pots;j++){
            float ph=1.05f+.86f*r(2873+j);
            fence.add(17,-1.18f-j*1.72f,.174f,0,1.03f,ph,1.17f,0,1.33f,0,r(2693+j));
            fence.solid(-1.18f-j*1.72f,.661f,0,1.641f,1.018f,.762f);
        }
        if(r(7742)>.286f){
            float center=-.43f*w;
            f.add(3,center,.657f,lip+.279f,.062f,1.049f,.062f);
            f.add(3,center,.673f,d-.958f,.062f,1.05f,.062f);
            f.add(3,center,1.134f,(lip+d-.679f)*.5f,.059f,.07f,run+.577f);
            f.solid(center,.676f,(lip+d-.679f)*.5f,.106f,1.062f,run+.577f);
            f.add(18,center-.791f,.161f,lip+1.628f,1.22f,1.22f,1.22f,0,1.34f,0,r(267));
            f.solid(center-.791f,.531f,lip+1.628f,1.57f,.763f,.71f);
            if(run>4.f){
                f.add(17,center-.432f,.163f,lip+2.466f,.926f,1.486f,.985f,0,1.369f,0,r(874));
                f.solid(center-.432f,.64f,lip+2.466f,1.576f,.947f,.663f);
            }
        }
    }
    int planters=2+int(r(103)*3.79f);
    for(int j=0;j<planters;j++){
        float pu=-w+1.287f+1.59f*j,pv=d-.668f-.187f*r(351+j);
        if(pu>left-.76f)break;
        f.add(17,pu,.164f,pv,.952f,.89f+.518f*r(382+j),1.094f,0,1.63f,0,r(809+j));
        f.solid(pu,.58f,pv,1.551f,.828f,.627f);
    }
    if(r(749)<.82f&&yard>.786f){
        f.add(18,w-.925f,.165f,d-3.17f,.91f,.93f,.91f,0,1.52f,0,r(847));
        f.solid(w-.925f,.478f,d-3.17f,1.297f,.577f,.556f);
    }
    f.solid(u-tw*.399f,.665f,front+.573f,1.042f,1.008f,.584f);
    f.add(17,u-tw*.399f,.161f,front+.573f,.63f,1.34f,.84f,0,1.73f,0,r(813));
    if(!lod){
        // Copper feeder curves from the awning to the wash pole.
        if(r(412)<.875f){
            float x0=porchU+porchW*.5f+.023f,z0=lip-.116f;
            float dx=right-x0,dz=zLine-z0;
            float distance=__builtin_sqrtf(dx*dx+dz*dz);
            if(distance>1.09f){
                float c=dx/distance,s=dz/distance;
                float ca=mag(c),sa=mag(s);
                float ratio=minimum(ca,sa)/maximum(ca,sa);
                float angle=ratio*(.971f-.1856f*ratio*ratio);
                if(sa>ca)angle=1.5707963f-angle;
                float phi=(s<0?1.f:-1.f)*(c<0?3.1415926f-angle:angle);
                for(int i=0;i<17;i++){
                    float t=(i+.5f)/17,px=x0+dx*t,pz=z0+dz*t;
                    float kx=(.174f-1.34f*(1.f-2.f*t))/distance;
                    out.box(f.X(px,pz),f.y+2.22f+.174f*t-1.34f*t*(1-t),f.Z(px,pz),k*1.5707963f+phi,distance*(1+.5f*kx*kx)/17.f+.023f,.024f,.024f,10,0,1,kx,0);
                }
            }
        }
        for(int j=0;j<3;j++){
            float sx=w-.273f-.128f*j;
            f.add(3,sx,.239f,-.171f*d,.096f,.118f,d*1.597f,.125f,1.29f);
            f.add(3,sx,(ty+.55f)*.5f,tz+1.104f,.079f,ty+.541f,.079f);
            f.add(3,w-.313f-tanks*.974f,ty+.304f+j*.106f,tz+1.104f,tanks*1.926f,.082f,.081f);
        }
    }
}

