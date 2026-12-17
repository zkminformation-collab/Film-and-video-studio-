import React,{useEffect,useState} from 'react';
import {passed} from './facePolicy.ts';
import {scan} from './faceScan';

export function AutoFace({role,id,video,seek,auto=false}:{
  role:'hero'|'heroine';id:number;video:string;seek:(time:number)=>void;auto?:boolean
}){
  const [run,setRun]=useState(auto?1:0);
  const [rows,setRows]=useState<{time:number;result:string}[]>([]);
  const [state,setState]=useState('idle');
  useEffect(()=>{
    setRows([]);
    if(!run){setState('idle');return}
    const controller=new AbortController();
    setState('checking');
    scan(role,id,video,controller.signal,(time,result)=>setRows(old=>[...old,{time,result}]))
      .then(()=>{if(!controller.signal.aborted)setState('done')})
      .catch(()=>{if(!controller.signal.aborted)setState('error')});
    return ()=>controller.abort();
  },[role,id,video,run]);
  const ok=passed(rows.map(r=>r.result));
  return <section className="my-2 text-sm space-y-2">
    <button type="button" className="border rounded px-3 py-2" onClick={()=>setRun(state==='checking'?0:run+1)}>
      {state==='checking'?'Cancel':'Auto Face Check'} · {role} #{id}
    </button>
    <p role="status">
      {state==='checking'&&'ಮುಖ ಹೋಲಿಸಲಾಗುತ್ತಿದೆ… '+rows.length}
      {state==='error'&&'ಸ್ವಯಂ ಪರಿಶೀಲನೆ ಸಾಧ್ಯವಾಗಿಲ್ಲ. ಮೂಲ ಚಿತ್ರ ಮತ್ತು ವಿಡಿಯೋ ಕೈಯಾರೆ ಹೋಲಿಸಿ.'}
      {state==='done'&&(ok?'ಮಾದರಿ ಫ್ರೇಮ್‌ಗಳಲ್ಲಿ ಮುಖ ಹೊಂದಿದೆ.':'ಮರುಪರಿಶೀಲಿಸಿ.')+
        ' '+rows.filter(r=>r.result==='match').length+'/'+rows.length}
    </p>
    <div className="flex gap-2 flex-wrap">{rows.map(({time,result})=>
      <button type="button" onClick={()=>seek(time)} key={time}
        className={'rounded border px-2 py-1 '+(result==='match'?'':'bg-amber-100 text-amber-950')}>
        {time.toFixed(2)}s · {result==='match'?'ಹೊಂದಿದೆ':result==='different'?'ವ್ಯತ್ಯಾಸ':'ಅಸ್ಪಷ್ಟ'}
      </button>)}</div>
    <small>ಸಾಧನದಲ್ಲೇ ಆಯ್ದ ಫ್ರೇಮ್‌ಗಳ ಹೋಲಿಕೆ. ಮುಖದ ಡೇಟಾ ಉಳಿಸುವುದಿಲ್ಲ. ವಿಡಿಯೋ ಬದಲಾಗುವುದಿಲ್ಲ.</small>
  </section>
}
