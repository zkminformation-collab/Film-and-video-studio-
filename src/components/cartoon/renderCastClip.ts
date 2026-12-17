import {proportions,type Shapes} from './bodyShape.ts';
import * as T from 'three';
import {AudioBufferSource,BufferTarget,CanvasSource,Mp4OutputFormat,Output,canEncodeAudio,canEncodeVideo} from 'mediabunny';
import {buildBust} from './castBust.ts';
import {motionRig} from './motionRig.ts';
import {analyseVoice} from './voiceTrack.ts';
import type {Cast} from './IndianCast';
import type {Motion} from '../../data/characterMotions';

export function clipSettings(seconds:number,vertical:boolean,cast:Cast){
  const ids=(['hero','heroine'] as const).filter(role=>cast[role]!=null);
  if(!ids.length||ids.some(role=>!Number.isInteger(cast[role])||cast[role]!<1||cast[role]!>50))throw Error('Select a valid cast.');
  if(!Number.isFinite(seconds)||seconds<1||seconds>30)throw Error('Choose a clip between 1 and 30 seconds.');
  const width=vertical?720:1280,height=vertical?1280:720;
  return {width,height,frames:Math.round(seconds*24),ids,bitrate:Math.min(3200000,Math.floor(68e6/seconds))};
}

export async function renderCastClip(options:{
  shapes?:Shapes;cast:Cast;vertical:boolean;seconds:number;motion:Motion;audio?:File;backdrop?:File;
  speaker:keyof Cast;signal:AbortSignal;progress:(n:number)=>void
}){
  const {cast,vertical,seconds,motion,audio,backdrop,speaker,signal,progress}=options;
  signal.throwIfAborted();
  const {width,height,frames,ids,bitrate}=clipSettings(seconds,vertical,cast);
  if(!await canEncodeVideo('avc',{width,height,bitrate}))throw Error('ಈ ಸಾಧನದಲ್ಲಿ H.264 ಲಭ್ಯವಿಲ್ಲ. ಬೇರೆ ಬ್ರೌಸರ್ ಅಥವಾ Step 7 MP4 Upload ಬಳಸಿ.');
  let sound:AudioBuffer|undefined;
  if(audio){
    if(!await canEncodeAudio('aac',{numberOfChannels:1,sampleRate:48000}))throw Error('AAC ಲಭ್ಯವಿಲ್ಲ. ಧ್ವನಿ ಇಲ್ಲದೆ ತಯಾರಿಸಿ Step 8ರಲ್ಲಿ ಸೇರಿಸಿ.');
    const ctx=new OfflineAudioContext(1,Math.round(seconds*48000),48000);
    const source=ctx.createBufferSource();
    source.buffer=await ctx.decodeAudioData(await audio.arrayBuffer());
    source.connect(ctx.destination);source.start();
    sound=await ctx.startRendering();
  }
  const voice=sound&&analyseVoice(sound.getChannelData(0),sound.sampleRate);
  signal.throwIfAborted();
  const scene=new T.Scene();
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  const output=new Output({format:new Mp4OutputFormat(),target:new BufferTarget()});
  let texture:T.Texture|undefined,bitmap:ImageBitmap|undefined;
  try {
    renderer.setSize(width,height,false);
    const canvas=renderer.domElement;
    const video=new CanvasSource(canvas,{codec:'avc',bitrate});
    output.addVideoTrack(video,{frameRate:24});
    const track=sound?new AudioBufferSource({codec:'aac',bitrate:96000}):undefined;
    if(track)output.addAudioTrack(track);
    if(backdrop){
      bitmap=await createImageBitmap(backdrop,{imageOrientation:"flipY"});
      texture=new T.Texture(bitmap);texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
      const ratio=(width/height)/(bitmap.width/bitmap.height);
      texture.repeat.set(Math.min(1,ratio),Math.min(1,1/ratio));
      texture.offset.set((1-texture.repeat.x)/2,(1-texture.repeat.y)/2);
      scene.background=texture;
    }else{
      scene.background=new T.Color(0x253449);
      const ground=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshStandardMaterial({color:0x485569}));
      ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
      scene.fog=new T.Fog(0x253449,4,10);
    }
    const camera=new T.PerspectiveCamera(34,width/height,.03,40);
    const size=Math.max(options.shapes&&ids.some(r=>options.shapes?.[r]?.height)?1.1:1,...ids.map(role=>proportions(options.shapes?.[role]).scale));
    const distance=(vertical&&ids.length===2?4.85:3.55)*size;
    const key=new T.DirectionalLight(0xffefdc,1.65);
    key.position.set(2,4,3);
    if(!backdrop){renderer.shadowMap.enabled=true;key.castShadow=true;key.shadow.normalBias=.008}
    const rim=new T.DirectionalLight(0x9ecbff,1.7);rim.position.set(-2,2,-3);
    scene.add(key,rim,new T.HemisphereLight(0xfffaff,0xd6dbe6,1.9));
    const actors=[];
    for(const role of ids){
      signal.throwIfAborted();
      const rig=motionRig(await buildBust(role,cast[role]!,options.shapes?.[role]?.face),options.shapes?.[role]);
      const offset=ids.length===1?0:(role==='hero'?-.405:.405)*size;
      rig.root.position.x=offset;rig.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true});
      scene.add(rig.root);actors.push({role,rig,offset});
    }
    signal.throwIfAborted();
    await output.start();
    for(let i=0;i<frames;i++){
      signal.throwIfAborted();
      const time=i/24,phase=i/frames;
      for(const {rig,role,offset} of actors){
        const mouth=voice?(role===speaker?voice.sample(time):{open:0,round:0,wide:0}):undefined;
        rig.pose(motion,time+(offset>0 ? .15 : 0),mouth);
        rig.root.rotation.y=-offset*.44;
      }
      camera.position.set(.21*Math.sin(phase*Math.PI*2),1.03*size,distance-.09*phase);
      camera.lookAt(0,.86*size,0);
      if(renderer.getContext().isContextLost())throw Error('WebGL context lost. Retry the clip.');
      renderer.render(scene,camera);
      await video.add(time,1/24);
      if(i%6===0){progress(Math.floor(95*i/frames));await new Promise(r=>setTimeout(r,0))}
    }
    video.close();
    if(track&&sound){await track.add(sound);track.close()}
    await output.finalize();
    const bytes=output.target.buffer;
    if(!bytes||bytes.byteLength<1024)throw Error('MP4 generation failed.');
    return new File([bytes],'ZKMAP-Cast-'+Date.now()+'.mp4',{type:'video/mp4'});
  } finally {
    if(output.state==='started')await output.cancel().catch(()=>{});
    const skeletons=new Set<T.Skeleton>();
    scene.traverse(o=>{if(o instanceof T.Mesh){
      o.geometry.dispose();o.material.map?.dispose();o.material.dispose();
      if(o instanceof T.SkinnedMesh)skeletons.add(o.skeleton);
    }});
    skeletons.forEach(s=>s.dispose());
    texture?.dispose();bitmap?.close();renderer.dispose();renderer.forceContextLoss();
  }
}
