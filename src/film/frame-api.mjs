const labels={openai:'OpenAI (',flux:'Black Forest Labs (',stability:'Stability AI ('}
export function requestFor(film,scene,provider){
 if(!Object.hasOwn(labels,provider))throw Error('ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿ.')
 const people=scene.roles.filter(id=>id!==scene.povId).map(id=>{
  const p=film.characters[id-1]
  return [p.name,p.gender,p.age,p.body,p.skin,p.hair,p.eyes,p.clothes,p.expression].filter(Boolean).join(', ')
 })
 return {provider,projectName:film.title,titlePrefix:film.title+' '+scene.id,
  prompt:[scene.description,...people,'One cinematic live-action frame. Natural skin, believable anatomy, no text, no watermark.'].join('\n'),
  requireGeneratedImage:true,count:1,aspectRatio:'16:9',style:'Photorealistic',folder:'Film Scenes',resolution:'1024px'}
}
export function parseFrame(data,provider){
 const img=data?.images?.[0]
 if(!Object.hasOwn(labels,provider)||!data?.success||data.images?.length!==1||
    !img?.provider?.startsWith(labels[provider])||!/^\/api\/library-uploads\/img-[a-z0-9-]+\.(png|jpg|jpeg|webp)$/i.test(img.url))
  throw Error('ಆಯ್ದ AI ಸೇವೆಯಿಂದ ಮಾನ್ಯ ಚಿತ್ರ ಸಿಗಲಿಲ್ಲ.')
 return {url:img.url,provider:img.provider}
}
export function range(rows,start,count){
 const i=rows.findIndex(r=>r.id===start)
 if(i<0||!Number.isInteger(count)||count<1||count>120||i+count>rows.length)return []
 return rows.slice(i,i+count)
}

export function plateRequest(title,environment,provider){
 if(!Object.hasOwn(labels,provider)||(!environment.place&&!environment.detail))throw Error('ಸ್ಥಳ ಮತ್ತು AI ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿ.')
 return {provider,projectName:title,titlePrefix:title+' • Environment',
  prompt:['Empty photorealistic cinematic background plate, wide establishing shot.',environment.cue,
   'Realistic scale and atmospheric depth. Keep foreground clear for actors. No people, characters, text or watermark.'].join('\n'),
  requireGeneratedImage:true,count:1,aspectRatio:'16:9',style:'Photorealistic',folder:'Backgrounds',resolution:'1024px'}
}
