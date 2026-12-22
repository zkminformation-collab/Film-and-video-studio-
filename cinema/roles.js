castController=(()=>{
 const cast=id('cast'),who=id('who'),only=id('only'),ref=id('refImage'),ctx=ref.getContext('2d',{willReadFrequently:true})
 const fresh=()=>Array.from({length:20},(_,i)=>({name:['ನಾಯಕ','ನಾಯಕಿ','ಖಳನಾಯಕ','ಸ್ನೇಹಿತ','ಸ್ನೇಹಿತೆ','ತಾಯಿ','ತಂದೆ'][i]||'ಪಾತ್ರ '+(i+1),rows:[],pins:[],follow:false}))
 let roles=fresh(),main=null,current=null,selected=0,reference,scan=false,cancel=false,ended=false,sourceTime=0
 const item=()=>roles[selected],fmt=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')
 const ready=()=>!!main&&!busy&&!waiting&&!scan
 const pano=()=>mode.selectedIndex>=3&&mode.selectedIndex<=8
 for(let i=0;i<20;i++)who.add(new Option('',i))
 function refreshNames(){
  roles.forEach((r,i)=>{role.options[i].text=who.options[i].text=r.name+(r.pov?' · POV':'')+(r.rows.length?' · '+r.rows.length:'')})
  role.value=who.value=selected
 }
 function lines(node,rows,suggest=false){
  node.replaceChildren()
  for(const row of rows){
   const [a,b]=row,box=document.createElement('div'),jump=document.createElement('button'),op=document.createElement('button')
   box.className='line';jump.textContent=fmt(a)+' – '+fmt(b);op.textContent=suggest?'+ ಸೇರಿಸಿ':'×'
   jump.onclick=()=>{if(!ready())return;only.checked=false;v.pause();v.currentTime=a;id('fromsec').value=a;id('tosec').value=b}
   op.onclick=()=>{if(!ready())return
    if(suggest){add(a,b);box.remove()}else{item().rows=item().rows.filter(x=>x!==row);display()}
   }
   box.append(jump,op);node.append(box)
  }
 }
 function display(){
  const r=item()
  const usable=r.lock&&r.lock.src===current&&r.lock.mode===mode.selectedIndex
  id('lockOn').checked=!!(usable&&r.tracking)
  lockStatus(usable?(r.tracking?'ಹಿಂಬಾಲಿಸಲು ಸಿದ್ಧ':'ಆಯ್ಕೆ ಉಳಿದಿದೆ.'):'ಫ್ರೇಮ್ ಹಿಡಿದು ಮುಖ ಮುಟ್ಟಿ.')
  if(usable&&!ref.original){
   reference={r:r.lock.state.initial,data:r.lock.state.original}
   ref.width=r.lock.w;ref.height=r.lock.h;id('tolerance').value=r.lock.limit
  }
  refreshNames();id('nickname').value=r.name
  id('sourceLabel').textContent=current?(current===main?'ಮೂಲ · ':'POV · ')+current.name:'ಮೊದಲು + ವಿಡಿಯೋ ಒತ್ತಿ'
  id('total').textContent=r.rows.length+' ದೃಶ್ಯಗಳು · '+fmt(r.rows.reduce((s,[a,b])=>s+b-a,0))
  lines(id('scenes'),r.rows)
  id('followView').checked=r.follow
  id('pinCount').textContent=r.pins.length+' ಗುರುತುಗಳು'
  if(!r.rows.length)only.checked=false
  ended=false
 }
 function clearScan(){reference=null;ref.original=null;ref.hidden=true;ref.style.outline='';id('candidates').replaceChildren();id('scanInfo').textContent=''}
 function clearMarks(){clearScan();id('fromsec').value=0;id('tosec').value=''}
 function entry(file){return {url:URL.createObjectURL(file),name:file.name,mode:mode.selectedIndex}}
 function release(src){if(src)URL.revokeObjectURL(src.url)}
 function seekOnly(t,repeat=false){
  if(!only.checked||!item().rows.length)return t
  const target=roleLogic.next(item().rows,t)
  return target===null&&repeat?item().rows[0][0]:target
 }
 function changeSource(i,src,kind){
  if(waiting||busy||scan){refreshNames();return}
  const time=kind==='main'?0:v.currentTime||0,playing=!v.paused||!main
  function commit(){
   if(kind==='main'){
    release(main);roles.forEach(r=>release(r.pov))
    roles=fresh();main=src;sourceTime=v.duration;only.checked=false
   }
   if(kind==='pov'){roles[i].lock=null;roles[i].tracking=false;release(roles[i].pov);roles[i].pov=src}
   if(kind==='detach'){roles[i].lock=null;roles[i].tracking=false;release(roles[i].pov);delete roles[i].pov}
   selected=active=i;current=src;waiting=false
   mode.selectedIndex=src.mode;id('center').click()
   duration=v.duration;id('seek').max=duration;v.playbackRate=parseFloat(id('speed').value)
   $('section').hidden=true;clearMarks();display()
   v.currentTime=Math.min(duration,seekOnly(time,true))
   if(playing)run()
  }
  if(!src){selected=i;display();return}
  if(src===current){commit();return}
  waiting=true;v.pause()
  function fail(){
   v.onloadedmetadata=v.onerror=null;waiting=false
   if(kind==='main'||kind==='pov')release(src)
   refreshNames();note('ವಿಡಿಯೋ ತೆರೆಯಲಿಲ್ಲ ಅಥವಾ ಮೂಲ ಅವಧಿಗೆ ಹೊಂದಲಿಲ್ಲ.')
   if(current){v.src=current.url;v.currentTime=time;if(playing)run()}
   else{v.removeAttribute('src');v.load()}
  }
  v.onerror=fail
  v.onloadedmetadata=()=>{
   if(!Number.isFinite(v.duration)||!v.videoWidth||v.duration<=0||(kind!=='main'&&Math.abs(v.duration-sourceTime)>.5))return fail()
   v.onloadedmetadata=null;v.onerror=()=>note('ವಿಡಿಯೋ ದೋಷ');commit()
  }
  v.src=src.url
 }
 function movie(file){
  if(!file||waiting||busy||scan)return
  if(main&&roles.some(r=>r.rows.length||r.pov||r.pins.length)&&!confirm('ಹೊಸ ಸಿನಿಮಾ ಆಯ್ಕೆ ಮಾಡಿದರೆ ಈ ಸೆಷನ್‌ನ ಪಾತ್ರ ಪಟ್ಟಿ ಬದಲಾಗುತ್ತದೆ. ಮುಂದುವರಿಯುವುದೇ?'))return
  changeSource(0,entry(file),'main')
 }
 function switchRole(e){
  const i=+e.target.value
  if(!waiting&&!busy&&only.checked&&roles[i].rows.length===0){only.checked=false;note('ಈ ಪಾತ್ರಕ್ಕೆ ದೃಶ್ಯ ಸೇರಿಸಿ. ಪೂರ್ಣ ಸಿನಿಮಾ ಆಯ್ಕೆಯಾಗಿದೆ.')}
  changeSource(i,roles[i].pov||main,'switch')
 }
 role.onchange=who.onchange=switchRole
 mode.addEventListener('change',()=>{if(current){current.mode=mode.selectedIndex;clearScan();display()}})
 id('povfile').onchange=e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  if(!ready())return note('ಮೊದಲು ಮೂಲ ಸಿನಿಮಾ ಆಯ್ಕೆ ಮಾಡಿ.')
  changeSource(selected,entry(file),'pov')
 }
 id('useMain').onclick=()=>{if(ready()&&current!==main)changeSource(selected,main,'detach')}
 id('nickname').onchange=e=>{item().name=e.target.value.trim().slice(0,40)||item().name;display()}
 id('castToggle').onclick=()=>{
  if(busy||scan)return
  studio.hidden=panel.hidden=true;cast.hidden=!cast.hidden;display()
 }
 id('closeCast').onclick=()=>{if(!scan)cast.hidden=true}
 function add(a,b){
  if(!ready())return note('ಮೊದಲು ವಿಡಿಯೋ ಆಯ್ಕೆ ಮಾಡಿ.')
  if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a||b>Math.min(sourceTime,duration)+.001)return note('ಆರಂಭ ಮತ್ತು ಅಂತ್ಯದ ಸಮಯ ಪರಿಶೀಲಿಸಿ.')
  item().rows=roleLogic.merge([...item().rows,[a,b]]);display()
 }
 id('addScene').onclick=()=>add(id('fromsec').valueAsNumber,id('tosec').valueAsNumber)
 id('whole').onclick=()=>add(0,Math.min(duration,sourceTime))
 id('inpoint').onclick=()=>{v.pause();id('fromsec').value=v.currentTime.toFixed(3)}
 id('outpoint').onclick=()=>{v.pause();id('tosec').value=v.currentTime.toFixed(3)}
 only.onchange=()=>{
  if(!item().rows.length||!ready()){only.checked=false;return note('ಮೊದಲು ದೃಶ್ಯ ಸೇರಿಸಿ.')}
  ended=false;if(only.checked)v.currentTime=seekOnly(v.currentTime,true)
 }
 function enforce(){
  if(!only.checked||!item().rows.length||scan||waiting||v.paused||v.seeking)return
  const t=v.currentTime,target=seekOnly(t)
  if(target===null){ended=true;v.pause();document.body.classList.remove('clean');note('ಆಯ್ದ ದೃಶ್ಯಗಳು ಮುಗಿದಿವೆ.')}
  else if(target>t+.001)v.currentTime=target
 }
 let raf=0
 function tick(){enforce();if(!v.paused)raf=requestAnimationFrame(tick)}
 v.addEventListener('play',()=>{
  if(only.checked&&item().rows.length&&(ended||seekOnly(v.currentTime)===null))v.currentTime=item().rows[0][0]
  ended=false;cancelAnimationFrame(raf);tick()
 })
 v.addEventListener('timeupdate',enforce)
 v.addEventListener('seeked',()=>{if(!scan&&v.paused&&seekOnly(v.currentTime)!==null)ended=false})
 async function startPlaylist(record){
  if(!ready()||!item().rows.length)return note('ಮೊದಲು ಪಾತ್ರಕ್ಕೆ ದೃಶ್ಯ ಸೇರಿಸಿ.')
  v.pause();only.checked=true;ended=false;cast.hidden=true
  try{
   await seek(item().rows[0][0])
   if(record)id('exp').click();else run()
  }catch{note('ಆರಂಭದ ಸಮಯ ತೆರೆಯಲಿಲ್ಲ.')}
 }
 id('playScenes').onclick=()=>startPlaylist(false)
 id('recordScenes').onclick=()=>startPlaylist(true)
 id('pinView').onclick=()=>{
  if(!ready()||!pano())return note('180° ಅಥವಾ 360° ಮೋಡ್ ಆಯ್ಕೆ ಮಾಡಿ.')
  const t=v.currentTime
  item().pins=item().pins.filter(p=>Math.abs(p.t-t)>.04)
  item().tracking=false;item().pins.push({t,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),pitch:Math.max(-1.57,Math.min(1.57,pitch))})
  item().pins.sort((a,b)=>a.t-b.t);item().follow=true;display()
 }
 id('resetView').onclick=()=>{item().pins=[];item().follow=false;display()}
 id('followView').onchange=e=>item().follow=e.target.checked
 function seek(t){
  if(Math.abs(t-v.currentTime)<.001&&!v.seeking&&v.readyState>=2)return Promise.resolve()
  return new Promise((resolve,reject)=>{
   const done=()=>{clearTimeout(timer);v.removeEventListener('seeked',end)}
   const end=()=>{done();resolve()}
   const timer=setTimeout(()=>{done();reject(Error('ಸಮಯ ತೆರೆಯಲಿಲ್ಲ.'))},10000)
   v.addEventListener('seeked',end);v.currentTime=t
  })
 }
 const mini=document.createElement('canvas'),miniCtx=mini.getContext('2d',{willReadFrequently:true})
 const lockStatus=t=>{if(id('lockStatus').textContent!==t)id('lockStatus').textContent=t}
 function tracking(){
  const r=item(),lock=r.lock
  if(!lock||!r.tracking||lock.src!==current||lock.mode!==mode.selectedIndex||scan||waiting||v.seeking||v.readyState<2)return null
  const delta=v.currentTime-lock.time
  if(Math.abs(delta)>.075){
   const {w,h,state}=lock
   if(mini.width!==w||mini.height!==h){mini.width=w;mini.height=h}
   miniCtx.drawImage(v,0,0,w,h)
   const reset=delta<0||delta>.45
   const point=roleLogic.advance(miniCtx.getImageData(0,0,w,h).data,w,h,state,lock.limit,reset)
   lock.time=v.currentTime
   if(point){
    const f=reset||!lock.point?1:.44
    lock.point={x:(lock.point?.x??0)*(1-f)+point.x*f,y:(lock.point?.y??0)*(1-f)+point.y*f}
    lockStatus('ಹಿಂಬಾಲಿಸುತ್ತಿದೆ · '+r.name)
   }else if(reset||state.lost>1){
    lock.point=null;lockStatus('ಹೊಂದಾಣಿಕೆ ಸಿಗಲಿಲ್ಲ. ಮೂಲ ನೋಟಕ್ಕೆ ಮರಳಿದೆ.')
   }
  }
  if(!lock.point)return null
  const {x,y}=lock.point
  if(pano())return {yaw:(x-.5)*(lock.mode===3?2:1)*Math.PI,pitch:(.5-y)*Math.PI}
  return {x,y,scale:1.6}
 }
 id('lockOn').onchange=()=>{
  const r=item()
  if(!r.lock||r.lock.src!==current||r.lock.mode!==mode.selectedIndex){
   id('lockOn').checked=false;return note('ಮೊದಲು ಈ ನೋಟದಲ್ಲಿ ಮುಖ ಅಥವಾ ಪಾತ್ರದ ಭಾಗವನ್ನು ಆರಿಸಿ.')
  }
  r.tracking=id('lockOn').checked
  r.lock.time=-10;lockStatus(r.tracking?'ಹಿಂಬಾಲಿಸಲು ಸಿದ್ಧ':'ಹಿಂಬಾಲಿಸುವಿಕೆ ನಿಂತಿದೆ.')
 }
 id('clearLock').onclick=()=>{item().lock=null;item().tracking=false;clearScan();display()}
 id('tolerance').onchange=()=>{if(item().lock)item().lock.limit=+id('tolerance').value}
 function capture(){
  ref.width=160;ref.height=Math.min(320,Math.max(48,Math.round(160*v.videoHeight/v.videoWidth)))
  ref.time=v.currentTime;ref.hidden=false;ctx.drawImage(v,0,0,ref.width,ref.height);ref.original=ctx.getImageData(0,0,ref.width,ref.height)
 }
 id('captureRef').onclick=()=>{
  if(!ready()||v.readyState<2)return note('ಮೊದಲು ವಿಡಿಯೋ ತೆರೆಯಿರಿ.')
  v.pause();clearScan();capture();id('scanInfo').textContent='ಚಿತ್ರದಲ್ಲಿ ಪಾತ್ರವನ್ನು ಮುಟ್ಟಿ.'
 }
 ref.onclick=e=>{
  if(!ready()||!ref.original)return
  const b=ref.getBoundingClientRect(),x=e.offsetX*ref.width/b.width,y=e.offsetY*ref.height/b.height
  const r=Math.max(6,Math.round(Math.min(ref.width,ref.height)*.11))
  const data=ref.original
  id('candidates').replaceChildren()
  ctx.putImageData(data,0,0);ctx.strokeStyle='#36ffab';ctx.lineWidth=1
  ctx.strokeRect(x-r,y-r,r*2,r*2)
  if([0,3,6].includes(mode.selectedIndex)){
   const state=roleLogic.tracker(data.data,ref.width,ref.height,x,y,r)
   if(!state){reference=null;item().lock=null;item().tracking=false;display();return note('ವಿವರಗಳು ಸ್ಪಷ್ಟವಿರುವ ಭಾಗ ಆರಿಸಿ.')}
   item().lock={src:current,mode:mode.selectedIndex,w:ref.width,h:ref.height,state,time:ref.time,limit:+id('tolerance').value,point:{x:x/ref.width,y:y/ref.height}}
   item().tracking=true;id('lockOn').checked=true;lockStatus('ಆಯ್ಕೆಯಾಗಿದೆ. ಪ್ಲೇ ಒತ್ತಿ.')
  }else note('ಹಿಂಬಾಲಿಸಲು Original ಅಥವಾ Mono ಆರಿಸಿ. ದೃಶ್ಯ ಹುಡುಕಾಟ ಲಭ್ಯವಿದೆ.')
  reference={r,data:roleLogic.patch(data.data,ref.width,ref.height,x,y,r)}
  ref.style.outline='2px solid #70f4d6';id('scanInfo').textContent='ಭಾಗ ಆಯ್ಕೆಯಾಗಿದೆ. ಹುಡುಕಿ ಒತ್ತಿ.'
 }
 id('cancelScan').onclick=()=>cancel=true
 id('scanRoles').onclick=async()=>{
  if(!ready()||!reference)return note('ಫ್ರೇಮ್ ಹಿಡಿದು ಭಾಗ ಆರಿಸಿ.')
  const before=v.currentTime,step=id('scanRate').value==='full' ? .5 :Math.max(.5,duration/Number(id('scanRate').value)),list=[],limit=+id('tolerance').value
  const tmp=document.createElement('canvas');tmp.width=ref.width;tmp.height=ref.height
  const x=tmp.getContext('2d',{willReadFrequently:true})
  scan=busy=true;v.pause();cancel=false;id('cancelScan').hidden=false
  const locked=[...document.querySelectorAll('button,input,select')].filter(el=>!el.disabled&&el.id!=='cancelScan')
  locked.forEach(el=>el.disabled=true);id('candidates').replaceChildren()
  try{
   for(let t=0;t<duration&&!cancel;t+=step){
    const b=Math.min(t+step,duration,sourceTime)
    if(b<=t)break
    await seek((t+b)/2)
    x.drawImage(v,0,0,tmp.width,tmp.height)
    const found=roleLogic.match(x.getImageData(0,0,tmp.width,tmp.height).data,tmp.width,tmp.height,reference)
    if(found&&found.error<limit)list.push([t,b])
    id('scanInfo').textContent=Math.round(b/duration*100)+'%'
   }
   const rows=roleLogic.merge(list)
   if(!cancel)lines(id('candidates'),rows,true)
   id('scanInfo').textContent=cancel?'ರದ್ದು ಮಾಡಲಾಗಿದೆ.':rows.length+' ಅಂದಾಜು ದೃಶ್ಯಗಳು · '+step.toFixed(2)+' ಸೆ. ಅಂತರ. ಪರಿಶೀಲಿಸಿ ಸೇರಿಸಿ.'
  }catch(e){id('scanInfo').textContent='ಹುಡುಕಾಟ ವಿಫಲ. '+e.message}
  finally{
   await seek(before).catch(()=>{});scan=busy=false;id('cancelScan').hidden=true
   locked.forEach(el=>el.disabled=false)
  }
 }
 id('saveCast').onclick=()=>{
  if(!ready())return note('ಮೊದಲು ವಿಡಿಯೋ ತೆರೆಯಿರಿ.')
  const payload={version:1,duration:sourceTime,roles:roles.map(({name,rows,pins,follow})=>({name,rows,pins,follow}))}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'}))
  a.download='ZKMAP-Roles.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 id('readCast').onchange=async e=>{
  const f=e.target.files[0],src=main;e.target.value=''
  if(!ready()||!f)return note('ಮೊದಲು ಸಿನಿಮಾ ತೆರೆಯಿರಿ.')
  try{
   if(f.size>2000000)throw Error()
   const data=JSON.parse(await f.text())
   if(main!==src||!ready()||data.version!==1||!Number.isFinite(data.duration)||Math.abs(data.duration-sourceTime)>.05||data.roles.length!==20)throw Error()
   const updated=data.roles.map(({name,rows,pins,follow},i)=>{
    if(typeof name!=='string'||!Array.isArray(rows)||!Array.isArray(pins)||rows.length>3000||pins.length>3000)throw Error()
    for(const [a,b] of rows)if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||a>=b||b>sourceTime+.05)throw Error()
    for(const p of pins)if(![p.t,p.yaw,p.pitch].every(Number.isFinite)||p.t<0||p.t>sourceTime+.5||Math.abs(p.yaw)>3.15||Math.abs(p.pitch)>1.58)throw Error()
    return {name:name.slice(0,40),rows:roleLogic.merge(rows),pins:pins.sort((a,b)=>a.t-b.t),follow:!!follow,pov:roles[i].pov}
   })
   roles=updated;only.checked=false;clearMarks();display()
  }catch{note('ಪಟ್ಟಿ ಅಥವಾ ಸಿನಿಮಾ ಅವಧಿ ಹೊಂದಿಲ್ಲ.')}
 }
 display()
 if(location.search==='?cast=1')cast.hidden=false
 return {movie,aim:()=>tracking()||(pano()&&item().follow&&!v.paused?roleLogic.path(item().pins,v.currentTime):null)}
})()
