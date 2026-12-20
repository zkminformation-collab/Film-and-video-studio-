// Intervals are half-open and in seconds on the original media clock.
function filteredTime(parts, t) {
  return parts.reduce((sum,[a,b])=>sum+Math.max(0,Math.min(t,b)-a),0)
}
function mediaTime(parts, offset) {
  for (const [a,b] of parts) {
    if (offset < b-a) return a + Math.max(0,offset)
    offset -= b-a
  }
  return parts.at(-1)[1]
}
function groupFrame(groups, faces, start, end, thumbnail) {
  // Use each identity at most once per frame. Reject ambiguous matches.
  const occupied = new Set()
  for(const face of faces) {
    const scores = groups.map((g,i)=>{
      let d=0
      for(let j=0;j<face.descriptor.length;j++) d+=(g.ref[j]-face.descriptor[j])**2
      return {i,d:Math.sqrt(d)}
    }).filter(s=>!occupied.has(s.i)).sort((a,b)=>a.d-b.d)
    const best=scores[0]
    const ambiguous=best && best.d<.55 && scores[1] && scores[1].d-best.d<.055
    let index=best && best.d<.47 && !ambiguous ? best.i : groups.length
    if(index===groups.length) groups.push({ref:face.descriptor, parts:[], photo:thumbnail(face), review:!!best&&best.d<.6})
    occupied.add(index)
    const parts=groups[index].parts
    if(parts.length && parts.at(-1)[1]===start) parts.at(-1)[1]=end
    else parts.push([start,end])
  }
}
function youtubeId(value){
  const u = new URL(value)
  if(u.protocol!=='https:')throw Error()
  const path=u.pathname.split('/')
  const token=u.hostname==='youtu.be'?path[1]:
    ['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname)?
    (path[1]==='watch'?u.searchParams.get('v'):['shorts','embed','live'].includes(path[1])?path[2]:''):''
  if(!/^[a-zA-Z0-9_-]{11}$/.test(token||''))throw Error()
  return token
}
