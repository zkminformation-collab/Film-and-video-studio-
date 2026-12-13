import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {rename,rm} from 'node:fs/promises';

const exec = promisify(execFile);
export type CastRole = 'hero' | 'heroine';

// Keep the uploaded artwork intact, including transparent edges. The resulting
// PNG is also the reference frame for the existing motion provider.
export async function placeCast(background:string, cast:Partial<Record<CastRole,string>>, aspect:string, scene:number) {
  const entries = Object.entries(cast).filter(([,file])=>file);
  if (!entries.length) return;
  const [w,h] = aspect === '9:16' ? [720,1280] : [1280,720];
  const out = background + '.cast.png';
  const sources = [background,...entries.map(([,file])=>file!)].flatMap(file=>
    ['-protocol_whitelist','file','-threads','1','-max_pixels','17000000','-i',file]);
  const filters = ['[0:v]scale='+w+':'+h+':force_original_aspect_ratio=increase,crop='+w+':'+h+',setsar=1,format=rgba[b0]'];
  const two = entries.length === 2;
  const zoom = [0.91,1,0.96][scene%3];
  entries.forEach(([role],i)=>{
    const x = two ? (role === 'hero' ? 0.27 : 0.73) : [0.43,0.5,0.57][scene%3];
    const width = Math.floor(w*(two ? 0.44 : 0.72)*zoom);
    const height = Math.floor(h*0.8*zoom);
    filters.push('['+(i+1)+':v]format=rgba,scale='+width+':'+height+':force_original_aspect_ratio=decrease,setsar=1[c'+i+']');
    filters.push('[b'+i+'][c'+i+']overlay=x=W*'+x+'-w/2:y=H*0.91-h:format=rgb[b'+(i+1)+']');
  });
  try {
    await exec('ffmpeg',['-v','error','-nostdin','-y','-filter_complex_threads','1',...sources,
      '-filter_complex',filters.join(';'),'-map','[b'+entries.length+']','-frames:v','1','-threads','1',out],{timeout:30000});
    await rename(out,background);
  } finally { await rm(out,{force:true}); }
}
