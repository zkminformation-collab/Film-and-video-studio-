import React,{useState} from 'react';
import type {Profile} from '../../../shared/characterProfile';
import type {Cast} from './IndianCast';
import {CastClip} from './CastClip';
const Model=React.lazy(()=>import('./CastModel'));

export function ProfileModel({profile,cast}:{profile:Profile;cast?:Cast}){
  const [open,setOpen]=useState(false);
  const role=profile.role==='Heroine'||(profile.role==='Supporting'&&profile.gender==='Female')?'heroine':'hero';
  const id=cast?.[role]||1;
  return <details className="mt-2" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer font-bold">3D ದೇಹ · 360° / GLB / MP4</summary>
    {open&&<>
      <p className="my-2">{[profile.height&&profile.height+' cm',profile.weight&&profile.weight+' kg',profile.bodyType].filter(Boolean).join(' · ')}
      {' '}· {role} #{id}</p>
      <p>ದೇಹದ ಪ್ರಮಾಣ ಅಂದಾಜು. ಎತ್ತರ 50–250 cm ವ್ಯಾಪ್ತಿಯಲ್ಲಿ ತೋರಿಸಲಾಗುತ್ತದೆ. ಮುಖವು 3D ಮಾದರಿಯದು.</p>
      <React.Suspense fallback={<p>Loading…</p>}>
        <Model sceneMode role={role} id={id} shape={profile}/>
      </React.Suspense>
      <CastClip key={JSON.stringify([role,id,profile])} cast={{[role]:id}} shapes={{[role]:profile}} action="walk" aspect="9:16"/>
    </>}
  </details>
}