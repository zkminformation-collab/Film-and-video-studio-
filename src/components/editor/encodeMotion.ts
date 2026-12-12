import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';

export async function encodeMotion(canvas: HTMLCanvasElement, seconds: number,
  render: (time:number)=>void, signal: AbortSignal, progress:(percent:number)=>void) {
  const fps = 24;
  const options = { width:canvas.width, height:canvas.height, frameRate:fps, bitrate:4_000_000 };
  const codec = await canEncodeVideo('avc', options) ? 'avc'
    : await canEncodeVideo('vp9', options) ? 'vp9' : null;
  if (!codec) throw Error('MP4 encoding requires a browser with WebCodecs AVC or VP9 support.');
  const output = new Output({format:new Mp4OutputFormat(),target:new BufferTarget()});
  const source = new CanvasSource(canvas,{codec,bitrate:options.bitrate,keyFrameInterval:1});
  output.addVideoTrack(source,{frameRate:fps});
  await output.start();
  try {
    for(let i=0;i<seconds*fps;i++){
      signal.throwIfAborted();
      render(i/fps);
      await source.add(i/fps,1/fps);
      if(i%4===0) {
        progress(Math.floor(100*i/(seconds*fps)));
        await new Promise(resolve=>setTimeout(resolve,0));
      }
    }
    source.close();
    await output.finalize();
    return new Blob([output.target.buffer!],{type:'video/mp4'});
  } catch(e) {
    await output.cancel().catch(()=>{});
    throw e;
  }
}
