import {FaceEditor} from './FaceEditor';
import React,{useState} from 'react';
import {fields,keys,choices,readProfile,type Profile} from '../../../shared/characterProfile.ts';

type Entry={id:string;name:string;role:string;profile?:Profile;avatarUrl:string};
export function CharacterEditor({cast,save,leads}:{leads?:import('./IndianCast').Cast;cast:Entry[];save:(body:unknown)=>Promise<void>}){
  const [selected,select]=useState('');
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [preview,setPreview]=useState('');
  const [reading,setReading]=useState(false);
  const current=cast.find(c=>c.id===selected);
  const number=current?cast.indexOf(current)+1:cast.length+1;
  const input='block w-full min-w-0 rounded-lg border border-slate-400 bg-white text-slate-900 p-2 text-base';
  const defaults:Partial<Profile>=current?.profile??{
    name:current?.name,role:current?(/heroine/i.test(current.role)?'Heroine':/lead|hero|protagonist/i.test(current.role)?'Hero':'Supporting'):cast.length?'Supporting':'Hero',
    nationality:'Indian',language:'Kannada',style:'Photorealistic'
  };
  return <details open={!cast.length} className="rounded-xl border p-4 text-sm">
    <summary className="cursor-pointer font-bold">ಪಾತ್ರದ ಮೂಲ ಮಾಹಿತಿ · Add / Edit Character</summary>
    <label className="block my-3">ಪಾತ್ರ ಆಯ್ಕೆ
      <select className={input} value={selected} disabled={busy||reading} onChange={e=>{select(e.target.value);setPreview('');setMessage('')}}>
        <option value="">＋ ಹೊಸ ಪಾತ್ರ</option>
        {cast.map((c,i)=><option key={c.id} value={c.id}>#{i+1} · {c.name}</option>)}
      </select>
    </label>
    <form key={selected+'-'+cast.length} onSubmit={async e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      const file=data.get('image') as File;
      setBusy(true);setMessage('');
      try{
        const profile=readProfile({...Object.fromEntries(data),face:JSON.parse(String(data.get('faceSettings')||'{}'))});
        if(file?.size&&!preview)throw Error('ಚಿತ್ರವನ್ನು ಮತ್ತೆ ಆಯ್ಕೆ ಮಾಡಿ');
        await save({id:current?.id,profile,image:preview?{name:file.name,mimeType:file.type,dataUrl:preview}:undefined});
        setMessage(profile.name+' · ಉಳಿಸಲಾಗಿದೆ');setPreview('');select('');
      }catch(error){setMessage('ಉಳಿಸಲಾಗಿಲ್ಲ · '+(error instanceof Error?error.message:'Retry'))}
      finally{setBusy(false)}
    }}>
      <fieldset disabled={busy||reading} className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
        <label>Character ID<input className={input} readOnly value={'#'+number+(current?' · '+current.id:' · Auto')}/></label>
        {keys.map(k=>{
          const numeric=['age','height','weight'].includes(k);
          const props={name:k,className:input,defaultValue:defaults[k]??'',required:k==='name'||k==='role'};
          return <label className="min-w-0" key={k}>{fields[k]} {props.required?'*':''}
            {choices[k]?<select {...props}><option value="">ಆಯ್ಕೆ ಮಾಡಿ</option>
              {choices[k]!.map(v=><option key={v}>{v}</option>)}</select>:
              <input {...props} maxLength={120} type={numeric?'number':'text'} list={k==='language'?'castLanguages':undefined}
                min={k==='age'?0:numeric?0.01:undefined} max={k==='age'?100:undefined} step={k==='age'?1:'any'}/>}
          </label>
        })}
        <FaceEditor initial={current?.profile?.face} cast={leads}/>
        <datalist id="castLanguages"><option value="Kannada"/><option value="English"/><option value="Hindi"/></datalist>
        <label className="min-w-0">ಮಾದರಿ ಚಿತ್ರ · JPG / PNG / WebP · 10 MB
          <input className="block w-full my-2" type="file" name="image" accept="image/jpeg,image/png,image/webp"
            onChange={e=>{
              const el=e.currentTarget,file=el.files?.[0];setPreview('');setMessage('');
              if(!file)return;
              if(file.size>10485760||!['image/jpeg','image/png','image/webp'].includes(file.type)){
                el.value='';setMessage('JPG / PNG / WebP · 10 MB ಮಿತಿ');return;
              }
              const reader=new FileReader();setReading(true);
              reader.onload=()=>setPreview(String(reader.result));
              reader.onerror=()=>setMessage('ಚಿತ್ರ ಓದಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ');
              reader.onloadend=()=>setReading(false);reader.readAsDataURL(file);
            }}/>
        </label>
        {(preview||current?.avatarUrl)&&<img alt="ಮಾದರಿ ಚಿತ್ರ" className="rounded-lg w-24 h-24 object-cover" src={preview||current?.avatarUrl}/>}
        <button type="submit" className="bg-violet-700 text-white rounded-lg p-3">{busy?'ಉಳಿಸಲಾಗುತ್ತಿದೆ…':current?'ಬದಲಾವಣೆ ಉಳಿಸಿ':'ಪಾತ್ರ ಸೇರಿಸಿ'}</button>
      </fieldset>
    </form>
    <p role="status" className="mt-2">{message}</p>
  </details>
}