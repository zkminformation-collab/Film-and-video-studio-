export const maxSeconds=3*3600
export function checkClip(start,end,duration){
 if(!(start>=0&&end>start&&end<=duration+.001))throw Error('ಆರಂಭ ಮತ್ತು ಅಂತ್ಯದ ಸಮಯ ಪರಿಶೀಲಿಸಿ.')
 if(end-start>maxSeconds+.001)throw Error('ಒಮ್ಮೆ ಗರಿಷ್ಠ 3 ಗಂಟೆ ಆಯ್ಕೆ ಮಾಡಿ.')
}
export function sizeText(bytes){
 return bytes>=1073741824?(bytes/1073741824).toFixed(2)+' GB':(bytes/1048576).toFixed(2)+' MB'
}
export async function aviInfo(file){
 const bytes=new Uint8Array(await file.slice(0,1048576).arrayBuffer()),v=new DataView(bytes.buffer)
 const tag=i=>String.fromCharCode(...bytes.subarray(i,i+4))
 if(tag(0)!=='RIFF'||tag(8)!=='AVI ')return null
 for(let i=12;i+48<=bytes.length;i+=2){
  if(tag(i)!=='avih'||v.getUint32(i+4,true)<40)continue
  const read=n=>v.getUint32(i+8+n,true)
  const fps=1e6/read(0),width=read(32),height=read(36),duration=read(16)/fps
  if(width&&height&&duration>0&&Number.isFinite(fps))return {width,height,duration,fps,avi:true}
 }
 throw Error('AVI header')
}
export async function inspect(f,read){
 if(!f.size)throw Error('ಖಾಲಿ ಫೈಲ್')
 const avi=await aviInfo(f)
 if(avi)return avi
 const input=read(f)
 try{
  const track=await input.getPrimaryVideoTrack()
  if(!track)throw Error('No video')
  const [width,height,stats,codec,metadata]=await Promise.all([track.getDisplayWidth(),track.getDisplayHeight(),track.computePacketStats(120).catch(()=>null),track.getCodec(),input.getDurationFromMetadata()])
  const duration=metadata||await input.computeDuration()
  if(!width||!height||!Number.isFinite(duration)||duration<=0)throw Error('Invalid media')
  return {width,height,duration,fps:stats?.averagePacketRate,codec}
 }finally{input.dispose()}
}
