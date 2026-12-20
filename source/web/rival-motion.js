// Lightweight rival motion, not a second copy of the native player physics.
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
export const blend=(a,b,t)=>a+(b-a)*t
export function spring(value,velocity,target,frequency,dt){
 // Analytic critically damped spring: stable without Euler overshoot.
 const displacement=value-target,j=(velocity+frequency*displacement)*dt,e=Math.exp(-frequency*dt)
 return {value:target+(displacement+j)*e,velocity:(velocity-frequency*j)*e}
}
export function trackingSpring(value,velocity,previousTarget,target,frequency,dt){
 // Follow a moving terrain surface without the steady uphill lag of a
 // spring chasing a stationary target at every step.
 const speed=(target-previousTarget)/dt,result=spring(value-previousTarget,velocity-speed,0,frequency,dt)
 return {value:target+result.value,velocity:speed+result.velocity}
}
export function smoothControls(c,turn,goal,dt){
 const rate=clamp(turn*5,-2.1,2.1)
 c.yawRate=(c.yawRate||0)+clamp(rate-(c.yawRate||0),-14*dt,14*dt)
 const wanted=clamp((goal-c.speed)*4,-5,2.7)
 c.acceleration=(c.acceleration||0)+clamp(wanted-(c.acceleration||0),-12*dt,12*dt)
 const speed=c.speed+c.acceleration*dt
 c.speed=goal>=c.speed?Math.min(goal,speed):Math.max(goal,speed)
 const steer=clamp(Math.atan2(c.yawRate*2.7,Math.max(3,Math.abs(c.speed))),-.55,.55)
 c.steer+=clamp(steer-c.steer,-1.9*dt,1.9*dt)
 c.braking=c.acceleration<-.35
}
export function safeAdvance(c,dt,grid){
 // Check the actual curved motion, not only a ray pointing at the goal.
 // Four short sweeps avoid tunneling across blocked sampled cells.
 const steps=4,h=dt/steps,finalYaw=c.yaw+(c.yawRate||0)*dt;let distance=0;c.blockedThisStep=false
 for(let i=0;i<steps;i++){
  const yaw=c.yaw+(c.yawRate||0)*h,heading=(c.yaw+yaw)*.5,nx=c.x+Math.sin(heading)*c.speed*h,nz=c.z+Math.cos(heading)*c.speed*h
  if(!grid.visible(c,{x:nx,z:nz})){c.blockedThisStep=true;c.blockedSweeps=(c.blockedSweeps||0)+1;if(Math.abs(c.speed)>.5)c.hardStops=(c.hardStops||0)+1;c.speed=0;c.acceleration=Math.min(0,c.acceleration||0);break}
  distance+=Math.hypot(nx-c.x,nz-c.z)*Math.sign(c.speed);c.x=nx;c.z=nz;c.yaw=yaw
 }
 // A blocked translation does not reset the angular controller.
 c.yaw=finalYaw
 return distance
}
export function stoppingRoom(c,grid,turn=0){
 // Forecast the curved velocity trajectory through the braking/reaction
 // horizon, using the same yaw acceleration bound as the integrator.
 if(c.speed<.05)return Infinity
 const speed=Math.abs(c.speed),horizon=Math.min(3.2,speed/3.5+.8),steps=Math.ceil(horizon/.12),dt=horizon/steps,target=c.yaw+turn
 let x=c.x,z=c.z,yaw=c.yaw,rate=c.yawRate||0,clear=0
 for(let i=0;i<steps;i++){
  const wanted=clamp(angle(target-yaw)*5,-2.1,2.1);rate+=clamp(wanted-rate,-14*dt,14*dt)
  const nextYaw=yaw+rate*dt,heading=(yaw+nextYaw)*.5,nx=x+Math.sin(heading)*c.speed*dt,nz=z+Math.cos(heading)*c.speed*dt
  if(!grid.visible({x,z},{x:nx,z:nz}))return Math.sqrt(7*Math.max(0,clear-.8-speed*.35))
  clear+=speed*dt;x=nx;z=nz;yaw=nextYaw
 }
 return Infinity
}

export function interpolatePose(c,t){
 c.drawX=blend(c.prevX,c.x,t);c.drawZ=blend(c.prevZ,c.z,t);c.drawYaw=c.prevYaw+angle(c.yaw-c.prevYaw)*t
 c.drawY=blend(c.prevY??c.y,c.y,t);c.drawPitch=blend(c.prevPitch??c.pitch,c.pitch,t);c.drawRoll=blend(c.prevRoll??c.roll,c.roll,t)
 c.drawSpin=c.prevSpin+angle(c.spin-c.prevSpin)*t;c.drawSteer=blend(c.prevSteer,c.steer,t)
 if(c.drawLift)for(let i=0;i<4;i++)c.drawLift[i]=blend(c.prevLift[i],c.lift[i],t)
}
