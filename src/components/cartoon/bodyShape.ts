export type Measurements={face?:import("../../../shared/faceDesign.ts").Face;height?:string;weight?:string;bodyType?:string};
export type Shapes=Partial<Record<'hero'|'heroine',Measurements>>;
export function leadShapes(cast:{profile?:Measurements;role:string}[]):Shapes{
  const pick=(role:string)=>{
    const p=cast.find(c=>c.profile&&c.role===role)?.profile;
    return p?{face:p.face,height:p.height,weight:p.weight,bodyType:p.bodyType}:undefined;
  };
  return {hero:pick('Hero'),heroine:pick('Heroine')};
}
// Art direction for a stylised adult rig, not a body measurement estimator.
export function proportions(p:Measurements={}){
  const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));
  const cm=clamp(Number(p.height)||165.6,50,250);
  const kg=Number(p.weight);
  const mass=kg>0?clamp(Math.pow(kg/(65*(cm/165.6)**2),.34),.76,1.38):1;
  const [chest,waist,hips,arm,leg]=
    p.bodyType==='Athletic'?[1.13,.94,1,1.17,1.09]:
    p.bodyType==='Heavy'?[1.1,1.23,1.14,1.12,1.14]:
    p.bodyType==='Slim'?[.91,.86,.91,.87,.9]:[1,1,1,1,1];
  return {scale:cm/165.6,chest:chest*mass,waist:waist*mass,hips:hips*mass,
    arm:arm*mass,leg:leg*mass};
}