import {verdict} from './facePolicy.ts';
let models:Promise<typeof import('@vladmandic/face-api')>|undefined;
function loadModels(){
  return models??=import('@vladmandic/face-api').then(async f=>{
    await Promise.all([f.nets.ssdMobilenetv1,f.nets.faceLandmark68Net,f.nets.faceRecognitionNet]
      .map(net=>net.loadFromUri('/face-v1')));
    return f;
  }).catch(err=>{models=undefined;throw err});
}
function waitFor(v:HTMLVideoElement,event:string,signal:AbortSignal){
  return new Promise<void>((resolve,reject)=>{
    const timeout=setTimeout(fail,20000);
    function clean(){
      clearTimeout(timeout);v.removeEventListener(event,done);v.removeEventListener('error',fail);
      signal.removeEventListener('abort',fail);
    }
    function done(){clean();resolve()}
    function fail(){clean();reject(Error('Video unavailable'))}
    v.addEventListener(event,done);v.addEventListener('error',fail);
    signal.addEventListener('abort',fail,{once:true});
  });
}
export async function scan(role:'hero'|'heroine',id:number,url:string,signal:AbortSignal,
  update:(time:number,result:string)=>void){
  signal.throwIfAborted();
  const f=await loadModels();
  signal.throwIfAborted();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')!;
  function detect(){
    return f.detectAllFaces(canvas,new f.SsdMobilenetv1Options({minConfidence:.55,maxResults:6}))
      .withFaceLandmarks().withFaceDescriptors();
  }
  const img=new Image();
  img.src='/cast/'+role+Math.ceil(id/25)+'.webp';
  await img.decode();
  canvas.width=canvas.height=320;
  const i=(id-1)%25,w=img.width/5,h=img.height/5;
  ctx.drawImage(img,i%5*w,Math.floor(i/5)*h,w,h,0,0,320,320);
  const refs=await detect();
  if(refs.length!==1)throw Error('reference');
  signal.throwIfAborted();
  const v=document.createElement('video');
  v.crossOrigin='anonymous';v.muted=true;v.playsInline=true;v.preload='auto';
  try{
    const ready=waitFor(v,'loadeddata',signal);v.src=url;await ready;
    if(!Number.isFinite(v.duration)||v.duration<=0)throw Error('duration');
    const count=Math.min(11,Math.max(5,Math.ceil(v.duration)));
    const scale=Math.min(1,960/Math.max(v.videoWidth,v.videoHeight));
    canvas.width=Math.round(v.videoWidth*scale);canvas.height=Math.round(v.videoHeight*scale);
    for(let j=0;j<count;j++){
      signal.throwIfAborted();
      const time=v.duration*(.04+.92*j/(count-1));
      const ready=waitFor(v,'seeked',signal);v.currentTime=time;await ready;
      ctx.drawImage(v,0,0,canvas.width,canvas.height);
      let faces=await detect();
      if(!faces.length){
        ctx.drawImage(v,v.videoWidth*.25,0,v.videoWidth*.5,v.videoHeight*.5,0,0,canvas.width,canvas.height);
        faces=await detect();
      }
      signal.throwIfAborted();
      update(time,verdict(faces.filter(face=>face.detection.box.width>=40)
        .map(face=>f.euclideanDistance(refs[0].descriptor,face.descriptor))));
    }
  }finally{v.removeAttribute('src');v.load()}
}
