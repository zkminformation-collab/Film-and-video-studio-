// Local artwork consistency heuristic, not a biometric identity classifier.
export type Pixels={width:number;height:number;data:Uint8ClampedArray};
export type Box={x:number;y:number;width:number;height:number};
export type Patch={x:number;y:number;scale:number;values:number[]};
export type Verdict='similar'|'review'|'uncertain'|'absent'|'reference';
export const points=[0.12,0.5,0.88];

function sample(p:Pixels,x:number,y:number,dx:number,dy:number):Patch|null {
  const values:number[]=[];
  let sum=0,squares=0;
  for(let row=0;row<16;row++)for(let col=0;col<16;col++){
    const u=(col-7.5)/8,v=(row-6)/8;
    const a=Math.round(x+dx*u-dy*v),b=Math.round(y+dy*u+dx*v);
    if(a<0||b<0||a>=p.width||b>=p.height)return null;
    const i=4*(b*p.width+a);
    const r=p.data[i],g=p.data[i+1],blue=p.data[i+2];
    const light=(r+2*g+blue)/4;
    sum+=light;squares+=light*light;
    values.push(light,r-g,blue-g);
  }
  const mean=sum/256,sd=Math.sqrt(Math.max(0,squares/256-mean*mean));
  if(sd<14)return null;
  for(let i=0;i<values.length;i+=3)values[i]=(values[i]-mean)/sd;
  return {x,y,scale:Math.hypot(dx,dy),values};
}

export function faces(p:Pixels,boxes:Box[]=[]):Patch[]{
  if(boxes.length) return boxes.map(b=>sample(p,b.x+b.width/2,b.y+b.height*0.42,b.width*0.47,0))
    .filter((v):v is Patch=>!!v);
  // Cartoon fallback: pairs of compact dark eye shapes surrounded by lighter pixels.
  const {width:w,height:h,data}=p;
  const mask=new Uint8Array(w*h);
  for(let i=0;i<mask.length;i++){
    const j=i*4;
    if(data[j+3]>170 && data[j]+2*data[j+1]+data[j+2]<340)mask[i]=1;
  }
  const eyes:{x:number;y:number;size:number}[]=[];
  const queue=new Int32Array(mask.length);
  for(let i=0;i<mask.length;i++)if(mask[i]){
    let head=0,tail=1,left=w,right=0,top=h,bottom=0;
    mask[i]=0;queue[0]=i;
    while(head<tail){
      const k=queue[head++],x=k%w,y=Math.floor(k/w);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(const n of [k-w,k+w,x?k-1:-1,x<w-1?k+1:-1])if(mask[n]){
        mask[n]=0;queue[tail++]=n;
      }
    }
    const a=right-left+1,b=bottom-top+1;
    if(tail>=6 && a>=2 && b>=2 && a/b>0.3 && a/b<2.5 && tail/(a*b)>0.36 && a<w/6 && b<h/5)
      eyes.push({x:(left+right)/2,y:(top+bottom)/2,size:Math.sqrt(tail)});
  }
  const candidates:Patch[]=[];
  const sorted=eyes.sort((a,b)=>b.size-a.size).slice(0,64);
  for(const a of sorted)for(const b of sorted){
    const dx=b.x-a.x,dy=b.y-a.y;
    if(dx<10 || Math.abs(dy)>dx*0.28 || a.size/b.size<0.62 || a.size/b.size>1.62 ||
       dx<2.1*Math.max(a.size,b.size)||dx>7*Math.min(a.size,b.size))continue;
    const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
    if(candidates.some(c=>Math.hypot(x-c.x,y-c.y)<Math.max(c.scale,dx)*0.8))continue;
    const face=sample(p,x,y,dx,dy);
    if(face)candidates.push(face);
    if(candidates.length>=12)return candidates;
  }
  return candidates;
}

function distance(a:Patch,b:Patch){
  let total=0;
  for(let i=0;i<a.values.length;i+=3){
    total+=Math.min(2,Math.abs(a.values[i]-b.values[i]))*0.7+
      Math.min(2,(Math.abs(a.values[i+1]-b.values[i+1])+Math.abs(a.values[i+2]-b.values[i+2]))/120)*0.3;
  }
  return total/256;
}

export function compareFaces(refs:Patch[][],frame:Patch[]):Verdict[]{
  const rankings=refs.map(ref=>ref.length===1?frame.map((f,i)=>({i,d:distance(ref[0],f)})).sort((a,b)=>a.d-b.d):[]);
  return rankings.map((rank,index)=>{
    if(refs[index].length!==1)return 'reference';
    if(!rank.length)return 'absent';
    const best=rank[0];
    if(best.d>0.43)return 'review';
    if(best.d>0.27 || (rank[1] && rank[1].d-best.d<0.08))return 'uncertain';
    if(rankings.some((other,j)=>j!==index && other[0]?.i===best.i && other[0].d<=best.d+0.08))return 'uncertain';
    return 'similar';
  });
}
