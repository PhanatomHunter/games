// Local device ergonomics only. No network, telemetry upload or gameplay changes.
export function phoneSupport({canvas,clearInputs,pause,isTouch,rtsAction,isPlaying}){
  const size=document.getElementById('controlSize'),left=document.getElementById('leftHanded');
  const output=document.getElementById('controlSizeValue'),status=document.getElementById('phoneStatus');
  let saved={};try{saved=JSON.parse(localStorage.getItem('ms4d-phone-v1')||'{}')||{};}catch{}
  size.value=Number.isFinite(+saved.size)?Math.max(80,Math.min(120,+saved.size)):100;
  left.checked=saved.left===true;
  function apply(save=false){
    document.documentElement.style.setProperty('--phone-scale',size.value/100);
    document.body.classList.toggle('left-handed',left.checked);
    output.textContent=size.value+'%';clearInputs();
    if(save)try{localStorage.setItem('ms4d-phone-v1',JSON.stringify({size:+size.value,left:left.checked}));}catch{}
  }
  size.addEventListener('input',()=>apply(true));left.addEventListener('change',()=>apply(true));apply();
  const dock=document.createElement('nav');dock.id='rtsTouchCommands';dock.setAttribute('aria-label','Touch squad commands');
  for(const [action,label,aria] of [['select','ALL','Select all troops'],['stop','STOP','Stop selected troops'],['ally','INF 100','Recruit infantry for 100'],['slug','TANK 300','Recruit tank for 300']]){
    const button=document.createElement('button');button.dataset.command=action;button.textContent=label;button.setAttribute('aria-label',aria);
    button.addEventListener('click',()=>{if(isPlaying())rtsAction(action);});dock.append(button);
  }
  document.body.append(dock);
  const bar=document.getElementById('bar');
  new MutationObserver(()=>{
    if(isTouch())bar.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }).observe(bar,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
  // Browser navigation, rotation and interrupted fingers must not leave fire held.
  window.addEventListener('pagehide',clearInputs);
  window.addEventListener('resize',clearInputs,{passive:true});
  window.addEventListener('orientationchange',clearInputs,{passive:true});
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();pause();status.textContent='Graphics interrupted. Waiting for the browser to restore the GPU…';
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    status.textContent='Graphics restored. Tap Resume when ready.';
  });
}
