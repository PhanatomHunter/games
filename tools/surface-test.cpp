// Test-only sampler. It shares the obstacle generator with the WebAssembly
// build but is never included in the game.
#include "desert.hpp"
struct Cell {float y,steepness,clearance;};
Cell cells[16*16];
EXPOSE(terrain) Cell* terrain(int x,int z){
    sim::stonesNear(land::centre(x,z));
    for(int i=0;i<16;i++)for(int j=0;j<16;j++){
        V2 p(48*x+3*i+1.5f,48*z+3*j+1.5f);
        float h=land::height(p),gap=12;
        for(int k=0;k<sim::obstacleCount;k++){
            auto &o=sim::obstacles[k];
            if(o.top<h+.18f||o.y>h+3.4f)continue;
            V2 d=p-o.p;
            if(dot(d,d)>sq(o.r+gap))continue;
            if(o.overhang){
                if(sim::cameraHeight(p)>h+1)gap=0;
                continue;
            }
            gap=min(gap,len(d)-o.r);
        }
        V3 n=land::normal(p,1.62f);
        float rough=abs(h-sim::wheelGround(p));
        cells[j*16+i]={h,len(n.xz())/max(.01f,n.y)+rough*.47f,gap};
    }
    return cells;
}
