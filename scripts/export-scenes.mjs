// Local CLI only. Never accept arbitrary source paths in a web route.
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, writeFileSync, rmSync, copyFileSync, constants} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export function validate(data, seconds) {
  if(!Number.isFinite(seconds)||!Number.isFinite(data.duration)||Math.abs(data.duration-seconds)>.25 ||
     !Array.isArray(data.ranges)||!data.ranges.length||data.ranges.length>10000)throw Error('Check the selected source and cut list')
  let last=0,total=0
  for(const range of data.ranges){
    if(!Array.isArray(range)||range.length!==2)throw Error('Invalid range')
    const [a,b]=range
    if(!Number.isFinite(a)||!Number.isFinite(b)||a<last||b<=a||b>seconds+.05)throw Error('Invalid or overlapping selection')
    total+=b-a;last=b
  }
  return total
}
function probe(file){
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-protocol_whitelist','file','-show_entries','format=duration:stream=codec_type','-of','json',file],{encoding:'utf8'}))
  if(!info.streams.some(s=>s.codec_type==='video'))throw Error('No video')
  return {seconds:Number(info.format.duration),audio:info.streams.some(s=>s.codec_type==='audio')}
}
function run(source,list,destination){
  if(!destination?.toLowerCase().endsWith('.mp4'))throw Error('Usage: node scripts/export-scenes.mjs input.mp4 zkmap-scenes.json output.mp4')
  const file=resolve(source), input=probe(file), data=JSON.parse(readFileSync(list,'utf8'))
  const expected=validate(data,input.seconds)
  const dir=mkdtempSync(join(tmpdir(),'zk-scenes-'))
  const ff=(...args)=>execFileSync('ffmpeg',['-nostdin','-v','error','-n',...args],{cwd:dir})
  try {
    const names=[]
    for(const [a,b] of data.ranges){
      const name=names.length+'.mkv'
      ff('-ss',String(a),'-protocol_whitelist','file','-i',file,'-t',String(b-a),'-map','0:v:0','-map','0:a:0?',
        '-c:v','libx264','-pix_fmt','yuv420p','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-crf','18','-c:a','pcm_s16le',name)
      names.push('file '+name)
    }
    writeFileSync(join(dir,'cuts.txt'),names.join('\n')+'\n')
    ff('-f','concat','-safe','1','-i','cuts.txt','-c:v','copy','-c:a','aac','-movflags','+faststart','out.mp4')
    const out=join(dir,'out.mp4'), result=probe(out)
    if(!Number.isFinite(result.seconds)||Math.abs(expected-result.seconds)>.25||input.audio!==result.audio)throw Error('Output duration or audio mismatch')
    copyFileSync(out,resolve(destination),constants.COPYFILE_EXCL)
    console.log(result)
  } finally {rmSync(dir,{recursive:true,force:true})}
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)run(...process.argv.slice(2))
