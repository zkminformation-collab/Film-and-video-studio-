// 24 fps mouth curves. Band energies approximate opening, rounding and sibilance.
const clamp=x=>Math.max(0,Math.min(1,x))
export function analyse(data,rate=48000){
 const frames=Math.ceil(data.length*24/rate), energies=[]
 const a=[120,520,1550,4000].map(f=>1-Math.exp(-2*Math.PI*f/rate))
 const z=[0,0,0,0]
 for(let n=0;n<frames;n++){
  const band=[0,0,0,0],start=Math.round(n*rate/24),end=Math.min(data.length,Math.round((n+1)*rate/24))
  for(let i=start;i<end;i++){
   const v=data[i]
   for(let b=0;b<4;b++)z[b]+=a[b]*(v-z[b])
   for(let b=0;b<4;b++)band[b]+=((b===3?v:z[b+1])-z[b])**2
  }
  const [lo,mid,hi,air]=band.map(x=>Math.sqrt(x/Math.max(1,end-start)))
  energies.push({level:lo+.95*mid+.46*hi+.16*air,lo,mid,hi,air})
 }
 const sorted=energies.map(x=>x.level).sort((a,b)=>a-b)
 const peak=Math.max(.012,sorted[Math.floor(frames*.94)]||0)
 const floor=Math.max(.002,Math.min(peak*.19,1.85*(sorted[Math.floor(frames*.14)]||0)))
 const raw=energies.map(({level,lo,mid,hi,air})=>{
  const strength=Math.sqrt(clamp((level-floor)/(peak-floor)))
  const hiss=clamp((hi+air)/(lo+mid+hi+air+1e-6)*2-.55)
  const round=clamp((lo-1.45*mid)/(lo+mid+.0001))
  return {open:strength*(1-.64*hiss),wide:strength*(.18+.26*hiss-.57*round),round:round*strength}
 })
 return raw.map((v,i)=>Object.fromEntries(Object.keys(v).map(k=>[k,.22*(raw[i-1]||v)[k]+.56*v[k]+.22*(raw[i+1]||v)[k]])))
}
export function mouthAt(curve,t,offset=0,gain=1){
 const pos=(t-offset)*24,i=Math.floor(pos),mix=pos-i
 const a=curve[i],b=curve[i+1]||a
 const val=k=>a?a[k]*(1-mix)+b[k]*mix:0
 return [1+val('wide'),.18+1.03*clamp(val('open')*gain),1+.20*val('round')]
}
