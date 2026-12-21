
const sets=[
['An adult Karnataka couple on a village riverbank in golden sunlight. If a couple photo is supplied, match the faces and clothes. He wears a teal shirt. She has a jasmine braid, orange embroidered kurta and navy dupatta.','They cup one sapling by the root ball, lower it into a hole and pat soil around it. They exchange smiles. The woman speaks to the man, who nods.','ಇಬ್ಬರೂ ಸಸಿಯನ್ನು ಹಿಡಿಯುತ್ತಾರೆ.','ಬೇರಿನ ಮಣ್ಣನ್ನು ಗುಂಡಿಯಲ್ಲಿ ಇಟ್ಟು ಮಣ್ಣು ಒತ್ತುತ್ತಾರೆ.','ನಾಯಕಿ ನಗುತ್ತಾ ಹೇಳುತ್ತಾಳೆ. ನಾಯಕ ತಲೆಯಾಡಿಸುತ್ತಾನೆ.','ಎಲೆಗಳು ಅಲುಗಾಡುತ್ತವೆ. ಇಬ್ಬರೂ ಸಸಿಯನ್ನು ನೋಡುತ್ತಾರೆ.','ನಮ್ಮ ಪುಟ್ಟ ಗಿಡ ನಾಳೆ ಎಷ್ಟೋ ಜನರಿಗೆ ನೆರಳು ಕೊಡುತ್ತೆ!','हमारा नन्हा पौधा एक दिन कितनों को छाँव देगा!','river water, leaves, soft soil'],
['Respectful original depiction of adult Rama in ochre forest attire with his bow slung across his back and Sita in a saffron sari at a forest hermitage. Use any supplied reference for light and rendering style only.','Sita pours water from a small copper vessel onto a young plant. Rama supports the stem gently. Sita speaks, Rama smiles and a droplet glints on a leaf.','ಸೀತೆ ನೀರಿನ ಪಾತ್ರೆಯನ್ನು ಸಸಿಯ ಬಳಿ ತರುತ್ತಾಳೆ.','ರಾಮ ಸಸಿಯನ್ನು ಹಿಡಿಯುತ್ತಾನೆ. ಸೀತೆ ಬೇರುಗಳಿಗೆ ನೀರು ಹಾಕುತ್ತಾಳೆ.','ಸೀತೆ ರಾಮನನ್ನು ನೋಡಿ ಮಾತನಾಡುತ್ತಾಳೆ. ರಾಮ ನಗುತ್ತಾನೆ.','ಎಲೆಯ ಮೇಲೆ ನೀರಿನ ಹನಿ ಹೊಳೆಯುತ್ತದೆ.','ನೋಡಿ, ನೀರು ಸಿಕ್ಕ ತಕ್ಷಣ ಎಲೆಗಳು ಹೇಗೆ ಅರಳಿವೆ!','देखिए, पानी मिलते ही पत्तियाँ कैसे खिल उठीं!','forest birds and pouring water'],
['An expressive fluffy white rabbit with pink ears in a sunny flower meadow holding one fresh carrot.','The rabbit lifts its carrot, bites off the tip with a crunch, chews and swallows. It looks into the lens, speaks with a small paw gesture and smiles. Keep the bite mark visible.','ಮೊಲ ಕ್ಯಾರೆಟ್ ಎತ್ತುತ್ತದೆ.','ಕ್ಯಾರೆಟ್ ಕಚ್ಚಿ ಜಗಿದು ನುಂಗುತ್ತದೆ.','ಕ್ಯಾಮೆರಾ ಕಡೆಗೆ ನೋಡಿ ಒಂದು ಮುಂಗಾಲು ಎತ್ತಿ ಮಾತನಾಡುತ್ತದೆ.','ನಗುತ್ತಾ ಕ್ಯಾರೆಟ್ ಹಿಡಿಯುತ್ತದೆ.','ವಾಹ್! ಎಷ್ಟು ತಾಜಾ ಕ್ಯಾರೆಟ್! ನನಗೆ ತುಂಬಾ ಇಷ್ಟ!','वाह! ये गाजर कितनी ताज़ा है! मुझे बहुत पसंद है!','birds, one crisp carrot crunch before speech']
]
const el=id=>document.getElementById(id),buttons=[...document.querySelectorAll('nav button')];let k=0
function refresh(){
 const a=sets[k],l=el('lang').selectedIndex
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===k))
 el('line').textContent='“'+a[6+l]+'”'
 el('beats').innerHTML=a.slice(2,6).map((v,i)=>'<article><b>'+['0–1 s','1–3 s','3–7.5 s','7.5–8 s'][i]+'</b>'+v+'</article>').join('')
 el('script').value=['Generate an 8-second portrait video, 9:16, 720x1280, 24 fps. Cinematic stylized 3D with expressive eyes, finely detailed materials, soft rim light and shallow focus. Use a quick physical action followed by one spoken line.',a[0],a[1],'0-1s establish, 1-3s physical action, 3-7.5s dialogue, final half second hold the reaction. One uninterrupted shot, subtle slow push-in. Animate gaze, blink, breathing and accurate object contact. Preserve faces, costumes and object continuity. No extra limbs, captions or text.','Audio: '+a[8]+'. One clear '+(l?'Hindi':'Kannada')+' voice with phoneme-synced mouth motion. Only the speaker moves their lips. Say exactly: '+a[6+l]].join('\n')
 el('status').textContent='';download()
}
function download(){el('save').href='data:text/plain;charset=utf-8,'+encodeURIComponent(el('script').value)}
buttons.forEach((b,i)=>b.onclick=()=>{k=i;refresh()});el('lang').onchange=refresh;el('script').oninput=download
el('copy').onclick=async()=>{try{await navigator.clipboard.writeText(el('script').value);el('status').textContent='ನಕಲಾಗಿದೆ'}catch{el('script').select();el('status').textContent=document.execCommand('copy')?'ನಕಲಾಗಿದೆ':'ಆಯ್ದ ಪಠ್ಯವನ್ನು ನಕಲಿಸಿ'}}
refresh()
function display(id,file){
 const obj=el(id)
 if(obj.src)URL.revokeObjectURL(obj.src)
 obj.hidden=!file
 if(file)obj.src=URL.createObjectURL(file);else obj.removeAttribute('src')
}
el('local').onchange=e=>display('preview',e.target.files[0])
el('photo').onchange=e=>{el('include').checked=false;display('ref',e.target.files[0])}
const state=el('state'),run=el('generate')
fetch('/status').then(r=>r.json()).then(({ready})=>{
 state.textContent=ready?'AI ವಿನಂತಿಗೆ ಸಿದ್ಧ. ಫಲಿತಾಂಶ ಪಡೆಯಲು ಈ ಪುಟ ತೆರೆದಿಡಿ.':'AI ಸಂಪರ್ಕಕ್ಕೆ ಸರ್ವರ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳು ಬಾಕಿ. ಮೇಲಿನ ಪ್ರಾಂಪ್ಟ್‌ಗಳನ್ನು ಈಗಲೇ ಬಳಸಬಹುದು.'
 el('gate').hidden=!ready;run.disabled=!ready
}).catch(()=>state.textContent='ಸರ್ವರ್ ಸಂಪರ್ಕ ಸಿಗಲಿಲ್ಲ.')
run.onclick=async()=>{
 if(!el('ok').checked||!el('code').value){state.textContent='ಪ್ರವೇಶ ಕೋಡ್ ಮತ್ತು ಅನುಮತಿ ಅಗತ್ಯ.';return}
 const file=el('include').checked?el('photo').files[0]:null
 if(el('include').checked&&(!file||file.size>4000000||!['image/jpeg','image/png'].includes(file.type))){state.textContent='4 MB ಒಳಗಿನ JPEG ಅಥವಾ PNG ಆಯ್ಕೆ ಮಾಡಿ.';return}
 run.disabled=true;el('ok').checked=false;state.textContent='ತಯಾರಾಗುತ್ತಿದೆ… ಪುಟ ತೆರೆದಿಡಿ.'
 try{
  const prompt=el('script').value
  const reference=file?await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)}):null
  const r=await fetch('/generate',{method:'POST',headers:{'Content-Type':'application/json','X-Studio-Code':el('code').value},body:JSON.stringify({prompt,reference,approved:true})})
  if(!r.ok){state.textContent=({403:'ಪ್ರವೇಶ ಕೋಡ್ ಪರಿಶೀಲಿಸಿ.',429:'ಮಿತಿ ತಲುಪಿದೆ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.',400:'ಪ್ರಾಂಪ್ಟ್ ಮತ್ತು ಚಿತ್ರ ಪರಿಶೀಲಿಸಿ.'})[r.status]||'ವಿಡಿಯೋ ಸಿಗಲಿಲ್ಲ. ಮರುಪ್ರಯತ್ನಕ್ಕೆ ಮೊದಲು ಬಳಕೆಯ ವಿವರ ಪರಿಶೀಲಿಸಿ.';return}
  const clip=await r.blob()
  display('result',clip);window.dispatchEvent(new CustomEvent('newClip',{detail:clip}));el('download').href=el('result').src;el('download').hidden=false
  state.textContent='ವಿಡಿಯೋ ಸಿದ್ಧ. ಪುಟ ಮುಚ್ಚುವ ಮೊದಲು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ.'
 }catch{state.textContent='ಸಂಪರ್ಕ ಕಡಿತವಾಗಿದೆ. ಮರುಪ್ರಯತ್ನಕ್ಕೆ ಮೊದಲು ಬಳಕೆಯ ವಿವರ ಪರಿಶೀಲಿಸಿ.'}
 finally{run.disabled=false;el('code').value=''}
}
