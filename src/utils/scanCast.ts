import {faces,compareFaces,points,type Box,type Verdict} from './castCheck.ts';

type Detector={detect:(source:HTMLCanvasElement)=>Promise<{boundingBox:Box}[]>};
export type CheckRow={scene:number;time:number;point:number;results:Verdict[]};

function wait(video:HTMLVideoElement,event:string,signal:AbortSignal,start:()=>void){
  return new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(fail,15000);
    function clean(){
      clearTimeout(timer);signal.removeEventListener('abort',fail);
      video.removeEventListener(event,done);video.removeEventListener('error',fail);
    }
    function done(){clean();resolve();}
    function fail(){clean();reject(new Error('Could not decode frame'));}
    signal.addEventListener('abort',fail,{once:true});
    video.addEventListener(event,done,{once:true});
    video.addEventListener('error',fail,{once:true});
    try{start();}catch{fail();}
  });
}

export async function scanCast(url:string,images:string[],scenes:{sceneNumber:number;durationSec:number}[],
  signal:AbortSignal,report:(rows:CheckRow[])=>void){
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)throw Error('Canvas unavailable');
  const Face=(window as unknown as {FaceDetector?:new(options:{maxDetectedFaces:number})=>Detector}).FaceDetector;
  let detector:Detector|undefined;
  try{if(Face)detector=new Face({maxDetectedFaces:8});}catch{/* use local fallback */}
  async function read(source:HTMLImageElement|HTMLVideoElement,w:number,h:number,detect?:Detector){
    signal.throwIfAborted();
    const factor=Math.min(1,512/Math.max(w,h));
    canvas.width=Math.round(w*factor);canvas.height=Math.round(h*factor);
    ctx!.fillStyle='#fff';ctx!.fillRect(0,0,canvas.width,canvas.height);
    ctx!.drawImage(source,0,0,canvas.width,canvas.height);
    const pixels=ctx!.getImageData(0,0,canvas.width,canvas.height);
    if(!detect)return faces(pixels);
    const boxes=await detect.detect(canvas);
    return boxes.length?faces(pixels,boxes.map(b=>b.boundingBox)):[];
  }
  const loaded=await Promise.all(images.map(async src=>{
    if(!/^\/api\/cartoon-assets\/ref-[\w-]+\.(png|jpe?g|webp)$/i.test(src))throw Error('Invalid reference');
    const image=new Image();image.src=src;await image.decode();return image;
  }));
  const references=async(d?:Detector)=>{
    const refs=[];
    for(const image of loaded)refs.push(await read(image,image.naturalWidth,image.naturalHeight,d));
    return refs;
  };
  let refs=await references(detector).catch(()=>[]);
  if(!refs.length || refs.some(r=>r.length!==1)){detector=undefined;refs=await references();}
  const video=document.createElement('video');
  video.muted=true;video.playsInline=true;video.preload='auto';
  const rows:CheckRow[]=[];
  try{
    signal.throwIfAborted();
    await wait(video,'loadeddata',signal,()=>{video.src=url;});
    let start=0;
    for(const scene of scenes){
      for(const [point,fraction] of points.entries()){
        signal.throwIfAborted();
        const time=start+scene.durationSec*fraction;
        if(!Number.isFinite(time)||time>=video.duration)throw Error('Incomplete video');
        await wait(video,'seeked',signal,()=>{video.currentTime=time;});
        const frame=await read(video,video.videoWidth,video.videoHeight,detector);
        rows.push({scene:scene.sceneNumber,time,point,results:compareFaces(refs,frame)});
      }
      start+=scene.durationSec;
      signal.throwIfAborted();
      if(rows.length<=30 || rows.length%30===0)report(rows.slice());
    }
    if(Math.abs(start-video.duration)>0.6)throw Error('Review scene timing');
    report(rows.slice());
  }finally{video.removeAttribute('src');video.load();}
}
