// Shared race navigation for HUD, north-up survey and car-up minimap.
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
export function raceRoute(race){
 if(race.mapRoutes)return race.mapRoutes
 const start=race.start||race.director?.start||race.points[0]
 return race.mapRoutes=race.points.map((p,i)=>race.navigation?.paths[i]||[i?race.points[i-1]:start,p])
}
export function courseAim(race,player){
 const gate=race.points[race.index];if(!gate)return null
 const path=raceRoute(race)[race.index]||[gate];if(path.length<2)return gate
 let best=Infinity,at=0,projection=player
 for(let i=0;i<path.length-1;i++){const a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz,t=l2?Math.max(0,Math.min(1,((player.x-a.x)*dx+(player.z-a.z)*dz)/l2)):0,p={x:a.x+dx*t,z:a.z+dz*t},d=(p.x-player.x)**2+(p.z-player.z)**2;if(d<best){best=d;at=i+1;projection=p}}
 // When off line, first return to the safe corridor rather than pointing
 // straight through rocks toward a distant gate.
 if(best>100)return projection
 let aim=path[Math.min(at,path.length-1)]||gate
 for(let i=at;i<path.length;i++){aim=path[i];if(Math.hypot(aim.x-player.x,aim.z-player.z)>8)break}
 return aim
}
export function raceTelemetry(race,player){
 if(!race||!race.points.length)return null
 const laps=race.spec.laps||1,gates=race.spec.gatesPerLap||race.points.length,index=Math.min(race.index,race.points.length-1),lap=Math.min(laps,Math.floor(index/gates)+1),gate=race.points[index],aim=courseAim(race,player)||gate,bearing=Math.atan2(aim.x-player.x,aim.z-player.z),relative=angle((player.yaw||0)-bearing),distance=Math.hypot(gate.x-player.x,gate.z-player.z)
 const arrows=['↑','↗','→','↘','↓','↙','←','↖'],arrow=arrows[(Math.round(relative/(Math.PI/4))+8)%8],wrongWay=Math.abs(angle(relative+((player.speed||0)<-.5?Math.PI:0)))>Math.PI*.65&&Math.abs(player.speed||0)>2
 return {lap,laps,gate:index%gates+1,gates,overallGate:index+1,totalGates:race.points.length,distance,aim,bearing,relative,arrow,wrongWay,direction:wrongWay?'TURN AROUND':Math.abs(relative)<Math.PI/8?'CONTINUE':relative>0?'BEAR RIGHT':'BEAR LEFT',place:race.director?.placing(race.index,player.x,player.z)||1,field:(race.director?.cars.length||0)+1,remaining:Math.max(0,race.spec.time-race.elapsed),raceName:race.spec.name}
}
export function mapPoint(player,point,metres,width,height,yaw=0){
 const dx=(player.x-point.x)/metres,dz=(player.z-point.z)/metres,cos=Math.cos(yaw),sin=Math.sin(yaw)
 return {x:width*.5+dx*cos-dz*sin,y:height*.5+dx*sin+dz*cos}
}
function strokePath(ctx,points,project,color,width){
 if(points.length<2)return
 ctx.beginPath();points.forEach((p,i)=>{const q=project(p);if(i)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y)});ctx.strokeStyle='#211916bb';ctx.lineWidth=width+3;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
}
function arrow(ctx,x,y,rotation,color,size=6){
 ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.beginPath();ctx.moveTo(0,-size);ctx.lineTo(size*.65,size*.65);ctx.lineTo(0,size*.3);ctx.lineTo(-size*.65,size*.65);ctx.closePath();ctx.fillStyle=color;ctx.strokeStyle='#191b20';ctx.lineWidth=1.4;ctx.fill();ctx.stroke();ctx.restore()
}
export function paintRaceMap(ctx,race,player,project,{mini=false,yaw=0}={}){
 const info=raceTelemetry(race,player),routes=raceRoute(race),gates=race.spec.gatesPerLap||race.points.length,lapStart=Math.floor(race.index/gates)*gates,end=Math.min(routes.length,lapStart+gates)
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round'
 for(let i=lapStart;i<end;i++)strokePath(ctx,routes[i],project,i<race.index?'#729b8b':i===race.index?'#ffbf39':'#e9d6a9',mini?2.2:4)
 // Flow arrows repeat along each corridor and point in actual race order,
 // including reversed layouts. Duplicate future laps are not overpainted.
 for(let i=Math.max(lapStart,race.index);i<end;i++)for(let k=1;k<routes[i].length;k++){const a=project(routes[i][k-1]),b=project(routes[i][k]),dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),spacing=mini?32:62;for(let d=spacing*.5;d<length;d+=spacing){const t=d/length;arrow(ctx,a.x+dx*t,a.y+dy*t,Math.atan2(dx,-dy),i===race.index?'#fff6dd':'#ffd87f',mini?3.8:5.5)}}
 for(let i=lapStart;i<end;i++){const p=project(race.points[i]),active=i===race.index,done=i<race.index;ctx.beginPath();ctx.arc(p.x,p.y,mini?(active?5:3):(active?14:10),0,Math.PI*2);ctx.fillStyle=active?'#ffb528':done?'#66d9ae':'#342b26';ctx.fill();ctx.lineWidth=active?2.5:1.4;ctx.strokeStyle=active?'#fff4cf':'#fff0cd';ctx.stroke();if(!mini){ctx.font='800 12px Gauge, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=active||done?'#211a18':'#fff3d4';ctx.fillText(i%gates===gates-1?'F':i%gates+1,p.x,p.y)}}
 const labels=[]
 for(const c of race.director?.cars||[]){const p=project({x:c.drawX??c.x,z:c.drawZ??c.z});arrow(ctx,p.x,p.y,-(c.drawYaw??c.yaw)+yaw,c.kind==='supercar'?'#ff4f54':c.kind==='buggy'?'#ff984f':'#a4c9ff',mini?4.8:8);if(!mini){ctx.font='800 11px Gauge, sans-serif';ctx.textAlign='center';ctx.fillStyle='#181c23';let ly=p.y+20;while(labels.some(l=>Math.abs(l.x-p.x)<75&&Math.abs(l.y-ly)<13))ly+=13;labels.push({x:p.x,y:ly});ctx.fillText(c.name+(c.finishTime!==null?' ✓':''),p.x,ly)}}
 // Off-map next gate remains visible as an edge arrow on the minimap.
 if(mini&&info){const p=project(race.points[Math.min(race.index,race.points.length-1)]),d=Math.hypot(p.x,p.y);if(d>76){arrow(ctx,p.x*77/d,p.y*77/d,Math.atan2(p.x,-p.y),'#ffbc36',7)}}
 ctx.restore();return info
}
