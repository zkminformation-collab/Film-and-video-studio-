import {open,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {layer,bus,validateFX,W,H} from '../../src/film/effects.mjs'

export async function effectArgs(dir:string,value:unknown,width:number,height:number,voiceSeconds:number){
 const fx=validateFX(value)
 const vf='fps=24,tpad=stop_mode=clone:stop_duration=0.25,format=yuv420p'
 if(!fx||(!fx.visual.length&&!fx.sound.length))return ['-map','0:v:0','-map','1:a:0','-vf',vf,'-af','apad']
 const args:string[]=[],filters:string[]=[]
 let n=2
 if(fx.visual.length){
  if(![width,height].every(i=>Number.isInteger(i)&&i>0&&i<=8192))throw Error('Invalid frame size')
  const path=join(dir,'overlay.rgba'),file=await open(path,'w')
  try{for(let i=0;i<120;i++)await file.writeFile(Buffer.from(layer(fx,i/24)))}finally{await file.close()}
  args.push('-f','rawvideo','-pixel_format','rgba','-video_size',W+'x'+H,'-framerate','24','-i',path)
  filters.push('[0:v]'+vf+'[base]','['+(n++)+':v]scale='+width+':'+height+'[fx]','[base][fx]overlay=shortest=1:format=yuv420[v]')
 }else filters.push('[0:v]'+vf+'[v]')
 if(fx.sound.length&&fx.level){
  const path=join(dir,'effects.pcm')
  await writeFile(path,Buffer.from(bus(fx,voiceSeconds).buffer))
  args.push('-f','s16le','-ar','24000','-ac','1','-i',path)
  filters.push('[1:a]apad,atrim=duration=5[voice]','[voice]['+n+':a]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.95:level=false:latency=true[a]')
 }else filters.push('[1:a]apad[a]')
 return [...args,'-filter_complex',filters.join(';'),'-map','[v]','-map','[a]']
}
