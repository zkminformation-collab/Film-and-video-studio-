// Distances are not accuracy percentages. Ambiguous frames require review.
export function verdict(distances:number[]){
  const sorted=distances.filter(d=>Number.isFinite(d)&&d>=0).sort((a,b)=>a-b);
  if(!sorted.length)return 'unknown';
  if(sorted[0]>=.6)return 'different';
  if(sorted[0]>.48||(sorted.length>1&&sorted[1]-sorted[0]<.09))return 'unknown';
  return 'match';
}
export function passed(samples:string[]){
  return samples.length>=5&&samples.every(v=>v==='match');
}
