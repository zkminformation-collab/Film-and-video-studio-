export type Mouth={open:number;round:number;wide:number};
export type VoiceTrack={duration:number;sample:(seconds:number)=>Mouth};
const rest={open:0,round:0,wide:0};
const clamp=(n:number)=>Math.min(1,Math.max(0,n));

// Optional timed visemes in Rhubarb mouthCues format. Timestamps are seconds.
export function timedVoice(input:unknown):VoiceTrack {
  const cues=(input as {mouthCues?:unknown})?.mouthCues;
  const shapes:Record<string,number[]>={A:[0,0,0],B:[.12,0,.6],C:[.52,0,.75],D:[1,0,.05],E:[.62,.68,0],F:[.22,1,0],G:[.06,0,.1],H:[.32,0,.23],X:[0,0,0]};
  if(!Array.isArray(cues)||!cues.length)throw Error('Expected mouthCues JSON');
  let end=0;
  const frames=cues.map(c=>{
    if(!Number.isFinite(c?.start)||!Number.isFinite(c?.end)||c.start<end||c.end<=c.start||!Object.hasOwn(shapes,c.value))throw Error('Invalid viseme timing or shape');
    end=c.end;
    const [open,round,wide]=shapes[c.value];return {start:c.start,end:c.end,pose:{open,round,wide}};
  });
  return {duration:end,sample(t){
    let a=0,b=frames.length;
    while(a<b){const mid=(a+b)>>1;if(frames[mid].end<=t)a=mid+1;else b=mid}
    return frames[a]&&frames[a].start<=t?frames[a].pose:rest;
  }};
}

// Offline audio analysis at 100 Hz. No audio is sent to a provider.
export function analyseVoice(samples:Float32Array,rate:number):VoiceTrack {
  const hop=Math.max(1,Math.round(rate/100));
  const levels:number[]=[],ratios:number[]=[];
  let peak=.005;
  for(let i=0;i<samples.length;i+=hop){
    let sum=0,diff=0,prev=samples[i];
    const stop=Math.min(i+2*hop,samples.length);
    for(let k=i;k<stop;k++){
      const x=samples[k];sum+=x*x;diff+=(x-prev)**2;prev=x;
    }
    const level=Math.sqrt(sum/(stop-i));
    levels.push(level);peak=Math.max(peak,level);
    ratios.push(clamp(Math.sqrt(diff/(sum+1e-10))*rate/7200));
  }
  const poses=levels.map((level,i)=>{
    const power=(level*2+(levels[i-1]||0)+(levels[i+1]||0))/4;
    const v=Math.sqrt(clamp((power-peak*.04)/(peak*.75)));
    const high=ratios[i];
    return {open:v*(1-.7*high),round:v*clamp(.7-high*2),wide:v*high};
  });
  return {duration:samples.length/rate,sample:t=>poses[Math.floor(t*rate/hop)]||rest};
}
