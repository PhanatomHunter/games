#pragma once
#include "contact.hpp"

namespace sim {
// ANI DRIVE workshop coefficients. Stage zero is the original handling.
float tuningPower=1.f,tuningGrip=1.f,tuningDamping=1.f;
constexpr float dt=1.f/180, gravity=9.81f, radius=.59f;
constexpr float mass=2050.f, unsprung=68.f, restLoad=mass*gravity*.25f;
constexpr V3 inertia(4570,4270,2050), com(0,1.00f,-.12f);
constexpr V3 hubs[4]={{1.06f,.59f,1.38f},{-1.06f,.59f,1.38f},{1.06f,.59f,-1.62f},{-1.06f,.59f,-1.62f}};
constexpr float ratios[]={26.4f,20.75f,16.18f,13.84f,11.2f};
constexpr float lowRatio=52.4f,reverseRatio=37.f;
struct Wheel {
    float lift,rate,steer,omega,spin,load,slip,skid;
    float longitudinalDeflection,lateralDeflection;
    V3 centre,contact,normal;
    int surface;
};
struct Input {float gas,brake,steer,hand;};
struct Truck {
    V3 p,v,omega,accel; Q orientation;
    Wheel wheels[4];
    int gear,drive,touching;
    bool low,groundedBody,obstructed;
    float speed,side,rpm,steering,throttle,brake,shift,reverseDelay,impact,air,skid,rumble;
    float wheelRate;
    V3 localForceToAcc(V3 impulse){
        V3 f=orientation.inv()*impulse;
        return orientation*V3(f.x/inertia.x,f.y/inertia.y,f.z/inertia.z);
    }
    void hit(V3 n,V3 arm,float depth,float bounce=.09f){
        if(n.y<.78f)obstructed=true;
        p+=n*min(.24f,depth*.78f+.0005f);
        V3 pointV=v+cross(omega,arm);float inward=-dot(pointV,n);
        if(inward<=0)return;
        V3 angular=localForceToAcc(cross(arm,n));
        float amount=(1+bounce)*inward/(1/mass+dot(cross(angular,arm),n));
        v+=n*(amount/mass);omega+=angular*amount;
        V3 tangent=pointV+n*inward;
        v-=tangent*min(.45f,.34f*amount/(mass*max(.2f,len(tangent))));
        impact=max(impact,min(22,inward));
    }
    void collisions(V3 up,V3 forward){
        // A compound body with separate moving contact volumes at the hubs.
        // Use the closest point on the solid surface, avoiding the phantom
        // wall between jagged corners that a bounding cylinder would produce.
        struct Probe {V3 p;float radius;};
        constexpr Probe hull[]={
            {{.68f,-.006f,1.98f},.437f},{{-.68f,-.006f,1.98f},.437f},
            {{.68f,.01f,-1.89f},.43f},{{-.68f,.01f,-1.89f},.43f},
            {{0,.08f,1.92f},.489f},{{0,.06f,-1.89f},.48f},
            {{.51f,.32f,.26f},.603f},{{-.51f,.32f,.26f},.603f},
            {{.48f,.46f,-.91f},.591f},{{-.48f,.46f,-.91f},.591f},
            {{.36f,.981f,.387f},.445f},{{-.36f,.981f,.387f},.445f},
            {{.36f,.918f,-1.22f},.48f},{{-.36f,.918f,-1.22f},.48f}
        };
        for(int i=0;i<obstacleCount;i++){
            const auto& o=obstacles[i];
            V2 q=p.xz()-o.p;
            if(dot(q,q)>sq(o.r+2.72f)||p.y-2.62f>o.top||p.y+2.62f<o.y)continue;
            if(o.count){
                auto collide=[&](V3 off,float size){
                    V3 centre=p+off;
                    if(centre.y-size>o.top||centre.y+size<o.y)return;
                    float d2=size*size;V3 delta;
                    for(int j=o.first;j<o.first+o.count;j++){
                        const auto& t=facets[j];
                        if(!t.touches(centre,size))continue;
                        V3 v0=centre-t.nearest(centre);
                        float d=dot(v0,v0);
                        if(d<d2){d2=d;delta=v0;}
                    }
                    if(d2>=size*size||d2<.00000001f)return;
                    float distance=sqrt(d2);
                    V3 n=delta/distance;
                    if(n.y>.6f)groundedBody=true;
                    hit(n,off-n*size,size-distance,.045f);
                };
                for(int j=0;j<4;j++){
                    V3 hub=hubs[j]-com+Y*wheels[j].lift;hub.x*=.835f;
                    collide(orientation*hub,.455f);
                }
                for(auto probe:hull)collide(orientation*probe.p,probe.radius);
            }else{
                if(p.y-.76f>o.top||p.y+1.35f<o.y)continue;
                for(int j=-1;j<=1;j++){
                    V3 r=forward*(j*1.31f);V2 d=(p+r).xz()-o.p;
                    float a=dot(d,o.axis)/(o.r+1.07f),b=dot(d,o.axis.perp())/(o.aspect*o.r+1.07f);
                    float l=sqrt(a*a+b*b);
                    if(l<1.f&&l>.0001f){
                        V3 n(unit(o.axis*a+o.axis.perp()*(b/o.aspect)),0);
                        hit(n,r-n,(1-l)*(o.r+1.07f));
                    }
                }
            }
        }
        constexpr V3 contactPoints[]={
            {.78f,-.47f,-1.92f},{-.78f,-.47f,-1.92f},{.8f,-.39f,2.23f},{-.8f,-.39f,2.23f},
            {0,-.54f,0},{.88f,1.38f,.81f},{-.88f,1.38f,.81f},
            {.86f,1.28f,-1.52f},{-.86f,1.28f,-1.52f},{0,.82f,1.96f}
        };
        for(int i=0;i<(up.y>.71f?5:10);i++){
            V3 r=orientation*contactPoints[i],t=p+r;
            float h=land::height(t.xz());if(h<t.y)continue;
            V3 n=land::normal(t.xz());hit(n,r,(h-t.y)*n.y,.06f);
            groundedBody=true;
        }
        if(up.y<.31f){
            // When rolled onto an outer sidewall the tyre cannot produce
            // suspension traction, but its actual width still supports the truck.
            for(int i=0;i<4;i++){
                auto& w=wheels[i];
                V3 c=orientation*(hubs[i]-com+Y*w.lift);
                V3 a=orientation*V3(cos(w.steer),0,-sin(w.steer));
                V3 n=land::normal((p+c).xz());
                float t=dot(a,n);
                V3 r=c-a*(sign(t)*.218f)-(n-a*t)*min(2.22f,.568f/max(.04f,sqrt(max(0,1-t*t))));
                float h=land::height((p+r).xz())-(p+r).y;
                if(h>0){hit(n,r,h*n.y,.025f);groundedBody=true;}
            }
        }
        float spin=len(omega);if(spin>4.5f)omega*=4.5f/spin;
    }
    void gearbox(Input in){
        float pedal=drive>0?in.gas:in.brake,stop=drive>0?in.brake:in.gas;
        if(stop>.12f&&speed*drive<.68f&&pedal<.05f&&!in.hand){
            reverseDelay+=dt;
            if(reverseDelay>(drive>0?.20f:.09f)){
                drive=-drive;gear=0;reverseDelay=0;
                pedal=stop;stop=0;shift=.07f;
            }
        }else reverseDelay=0;
        if(speed*drive<-.92f&&pedal>0){stop=pedal;pedal=0;}
        throttle=approach(throttle,pedal,dt*(pedal>throttle?(low?1.05f:1.52f):5.3f));
        brake=approach(brake,stop,dt*9);
        float s=abs(speed);
        float desired=in.steer*.635f/(1.f+.0049f*s*s);
        steering=approach(steering,desired,dt*(sign(desired)!=sign(steering)?2.95f:1.77f)/(1+s*.038f));
        float rpmWheel=0;for(auto &w:wheels)rpmWheel+=abs(w.omega)*.25f;
        wheelRate=mix(wheelRate,rpmWheel,dt*13);
        float limit=min(wheelRate,s/radius+4.1f);
        shift=max(0,shift-dt);
        if(low||drive<0)gear=0;
        float ratio=low?lowRatio:drive<0?reverseRatio:ratios[gear];
        if(!low&&drive>0&&shift==0&&touching>=2){
            float crank=limit*9.5493f*ratio;
            if(crank>4810&&gear<4){++gear;shift=.246f;}
            else if(crank<2430&&gear>0){--gear;shift=.14f;}
        }
        float target=max(820+throttle*1030,wheelRate*ratio*9.5493f);
        rpm=mix(rpm,clamp(target,820,5800),dt*(shift>0?12:8));
    }
    void step(Input input){
        stonesNear(p.xz());
        V3 left=orientation*X,up=orientation*Y,forward=orientation*Z;
        speed=dot(v,forward);side=dot(v,left);gearbox(input);
        float s=abs(speed);
        float ratio=low?lowRatio:drive<0?reverseRatio:ratios[gear];
        float torqueCurve=1-.32f*sq((rpm-3370)/3250);
        float engineTorque=328.f*tuningPower*torqueCurve*ratio*.856f*throttle*drive*(1-smooth(5140,5580,rpm));
        if(shift>0)engineTorque*=.25f;
        // Short transfer ratio gives precise crawling and additional engine braking.
        float limit=low?3.97f:drive<0?5.62f:23.15f;
        engineTorque*=1-smooth(limit*(low?.65f:.821f),limit,s);
        float engineBrake=(1-throttle)*(low?1620:171)+max(0,s-limit)*(low?2180:386);
        float idleHold=(1-smooth(.8f,1.8f,s))*(1-smooth(0,.17f,throttle))*1720;
        V3 force=Y*(-mass*gravity)-v*(1.04f*len(v)),moment={};
        float spring[4];float maxImpact=0;
        // Heave is relative to the chassis, so climbing a hill at a steady
        // speed does not engage the extra damping needed for a landing.
        float heave=smooth(.42f,1.60f,abs(dot(v,up)));
        for(int i=0;i<4;i++){
            Wheel &w=wheels[i],&other=wheels[i^1];
            // Digressive damping lets the wheel absorb a sharp hit while
            // controlling slower body motion, especially on rebound.
            float bypass=w.rate>0
                ? 4250*min(w.rate,.44f)+1230*max(0,w.rate-.44f)
                : 6150*max(w.rate,-.55f)+2490*min(0,w.rate+.55f);
            // Close the bypass in deep compression or during a landing.
            float support=max(heave,smooth(.105f,.188f,w.lift));
            float damper=mix(bypass,w.rate*(w.rate>0?3580:6800),support)*tuningDamping;
            // Progressive springs and end stops with softer coupling in 4L.
            float stop=196000*max(0,w.lift-.172f)-142000*max(0,-.268f-w.lift);
            float springRate=w.lift>0?29600+23700*w.lift:28700+34100*w.lift;
            spring[i]=restLoad+springRate*w.lift+clamp(damper,-12300,13200)
                +stop+(low?3320:5590)*(w.lift-other.lift);
        }
        touching=0;skid=0;rumble=0;
        for(int i=0;i<4;i++){
            Wheel& w=wheels[i];
            V3 offset=orientation*(hubs[i]-com+Y*w.lift);
            w.centre=p+offset;
            V2 xy=w.centre.xz();
            V3 n=wheelNormal(xy,.41f);
            float gap=(w.centre.y-wheelGround(xy))*n.y;
            w.normal=n;w.surface=land::surface(xy);
            w.contact=w.centre-n*radius;
            V3 arm=w.contact-p;
            V3 contactVelocity=v+cross(omega,arm)+up*w.rate;
            float vz=dot(contactVelocity,n);
            // Tyre envelope has its own compliance, separate from spring travel.
            float depth=radius-gap;
            w.load=depth>0&&up.y>.15f?clamp(326000*depth-4550*vz*smooth(0,.012f,depth),0,48000):0;
            if(w.load>120){touching++;maxImpact=max(maxImpact,-vz);}
            rumble+=clamp(abs(w.rate)*.15f,0,.25f);
            // Ackermann correction. +X is the driver's left, +Z forward.
            w.steer=i<2?steering/(1.f-hubs[i].x*steering/3.f):0;
            V3 d=forward*cos(w.steer)+left*sin(w.steer);
            V3 tangent=unit(d-n*dot(n,d)),lateral=cross(n,tangent);
            float vl=dot(tangent,contactVelocity),vs=dot(lateral,contactVelocity);
            float grip=w.surface==1?1.095f:w.surface==2?.745f:.958f;
            float roll=w.surface==1?.028f:w.surface==2?.088f:.041f;
            float cap=grip*tuningGrip*w.load;
            float bias=clamp((wheelRate-abs(w.omega))*.061f,-.35f,.35f);
            // All four wheels are driven. Limited-slip coupling redirects
            // torque to the slow side. Cap at the traction control threshold.
            float torque=engineTorque*(i<2?.235f:.265f)*(1+bias);
            if(w.load>0){
                float tc=low?.95f:1.09f;
                torque=clamp(torque,-tc*cap*radius-60,tc*cap*radius+60);
            }
            float lock=brake*(i<2?3970:2780)+(i>=2?input.hand*8800:0)+engineBrake+idleHold;
            float invI=1/9.6f;
            float omegaFree=approach(w.omega+dt*invI*torque,0,lock*dt*invI);
            bool locked=abs(omegaFree)<.001f&&lock>1420;
            float slip=omegaFree*radius-vl;
            float slope=cap/(.50f+.068f*abs(vl));
            float fx=slip*slope/(1+slope*dt*radius*radius*invI*(locked?0.f:1.f));
            float fy=-vs*cap*(i<2?7.35f:8.72f)/(abs(vl)+2.18f);
            // At walking speed a relative-velocity model alone lets a parked
            // truck creep on any incline. Retain the elastic displacement of
            // the contact patch while stuck, releasing it as the tyre rolls.
            if(locked&&w.load>120&&abs(vl)<.94f){
                w.longitudinalDeflection=clamp(w.longitudinalDeflection+vl*dt,-.049f,.049f);
                fx-=cap*w.longitudinalDeflection*21.f;
            }else w.longitudinalDeflection=0;
            if(w.load>120&&abs(vl)<.86f&&abs(vs)<.87f&&abs(w.omega)<1.26f){
                float relief=smooth(.12f,.86f,abs(vl));
                w.lateralDeflection=clamp(w.lateralDeflection+vs*dt,-.053f,.053f)*(1-relief*.19f);
                fy-=cap*w.lateralDeflection*19.3f*(1-relief);
            }else w.lateralDeflection=0;
            if(input.hand&&i>=2){fy*=.18f;cap*=.61f;}
            fx-=clamp(vl*2,-1,1)*w.load*roll;
            float scale=min(1,cap/max(.001f,sqrt(fx*fx+fy*fy)));
            w.skid=1-scale;
            fx*=scale;fy*=scale;
            // Rolling resistance acts at the hub, not as an accelerating tyre torque.
            float contactFx=fx+clamp(vl*2,-1,1)*w.load*roll*scale;
            w.omega=locked?0:clamp(omegaFree-contactFx*dt*radius*invI,-92,92);
            w.spin=wrap(w.spin+w.omega*dt,TAU);
            w.slip=radius*w.omega-vl;
            if(w.load>120)skid=max(skid,w.skid);
            V3 tyre=n*w.load+tangent*fx+lateral*fy;
            // Project the unsprung mass onto the strut axis. The complementary
            // reaction and the contact patch moment act on the sprung body.
            float transmitted=dot(tyre,up);
            float acceleration=(transmitted-spring[i])/unsprung-gravity*up.y-dot(accel,up);
            float oldLift=w.lift;
            w.rate=clamp(w.rate+acceleration*dt,-12,12);
            w.lift=clamp(oldLift+w.rate*dt,-.325f,.278f);
            float constraint=unsprung*(w.rate-(w.lift-oldLift)/dt)/dt;
            if(w.lift<=-.325f||w.lift>=.278f)w.rate=0;
            V3 reaction=up*(spring[i]-transmitted+clamp(constraint,-29000,29000));
            force+=tyre+reaction;moment+=cross(arm,tyre)+cross(offset,reaction);
        }
        impact=max(impact*max(0,1-9*dt),max(0,maxImpact-2.8f));
        // Steering damper, progressive yaw damping, and mild air resistance.
        V3 localW=orientation.inv()*omega;
        V3 angMomentum=orientation*(localW*inertia);
        moment-=cross(omega,angMomentum);
        moment-=orientation*V3(localW.x*(touching?3420:2130),localW.y*(touching?2250:1360),localW.z*(touching?2260:1440));
        if(touching>=3&&s>5&&!input.hand&&speed>0)
            moment+=up*clamp((side-1.5f*dot(omega,up))*490,-3550,3550);
        accel=force/mass;
        v+=accel*dt;p+=v*dt;
        omega+=localForceToAcc(moment)*dt;
        orientation=(Q(omega*(.5f*dt),1)*orientation).normalized();
        groundedBody=obstructed=false;collisions(up,forward);
        air=touching||groundedBody?0:air+dt;
    }
    void spawn(V2 where,V2 direction){
        *this={};drive=1;rpm=820;
        V3 n=land::normal(where,1.35f);
        orientation=between(Y,n)*axis(Y,atan2(direction.x,direction.z));
        p=land::point(where,com.y+.06f);
        for(int i=0;i<240;++i)step({0,0,0,1});
        v=omega=accel={};speed=side=wheelRate=0;rpm=820;
        for(auto &w:wheels){w.omega=w.rate=w.skid=w.slip=0;}
        impact=0;reverseDelay=0;drive=1;gear=0;brake=0;
    }
};
} // namespace sim
