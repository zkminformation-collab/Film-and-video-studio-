export const presets=[
 ['flat','sbs','2D → VR','ಹೆಡ್‌ಸೆಟ್‌ಗೆ ಒಂದೇ ದೃಶ್ಯ ಎರಡು ಕಡೆ ಕಾಣುತ್ತದೆ.'],
 ['flat','ai','2D → AI 3D','ಪ್ರತಿ ಫ್ರೇಮ್‌ನ ಆಳ ಅಂದಾಜಿಸಿ ಎರಡು ನೋಟಗಳನ್ನು ರಚಿಸುತ್ತದೆ. ಅಂಚುಗಳಲ್ಲಿ ದೋಷಗಳಿರಬಹುದು. ಮೊದಲು ಚಿಕ್ಕ ಭಾಗ ಪ್ರಯತ್ನಿಸಿ.'],
 ['flat','180sbs','2D → VR 180°','ಮುಂಭಾಗದಲ್ಲಿ ಮೂಲ ದೃಶ್ಯ ಕಾಣುತ್ತದೆ.'],
 ['flat','360','2D → VR 360°','360° ಗೋಳದ ಮುಂಭಾಗಕ್ಕೆ ವಿಡಿಯೋ ಜೋಡಿಸುತ್ತದೆ.'],
 ['flat','full','2D → Side-by-Side','ಎಡ ಮತ್ತು ಬಲಕ್ಕೆ ಒಂದೇ ದೃಶ್ಯವನ್ನು ಪೂರ್ಣ ಅಗಲದಲ್ಲಿ ಉಳಿಸುತ್ತದೆ.'],
 ['flat','tb','2D → Top-Bottom','ಮೇಲೆ ಮತ್ತು ಕೆಳಗೆ ಒಂದೇ ದೃಶ್ಯವನ್ನು ಉಳಿಸುತ್ತದೆ.'],
 ['sbs','180sbs','3D → VR 180°','ಎರಡು ವಿಭಿನ್ನ ನೋಟಗಳಿರುವ SBS ಅಥವಾ Top-Bottom ಮೂಲ ಬಳಸಿ.'],
 ['sbs','360tb','3D → VR 360°','ಎರಡೂ ಕಣ್ಣುಗಳ ನೋಟಗಳನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ಗೋಳದ ಮೇಲೆ ಜೋಡಿಸುತ್ತದೆ.'],
 ['360','normal','VR → ಸಾಮಾನ್ಯ ವಿಡಿಯೋ','ಮೂಲ ಪ್ರಕಾರ ಹೊಂದಿಸಿ. ಬೇಕಾದ ದಿಕ್ಕನ್ನು ಆರಿಸಿ ಒಂದೇ ನೋಟವನ್ನು MP4ಗೆ ಉಳಿಸಿ.'],
 ['360','pov','ವಿಡಿಯೋ → POV','180° ಅಥವಾ 360° ಮೂಲದಲ್ಲಿ ಸಮಯ ಮತ್ತು ದಿಕ್ಕು ಆರಿಸಿ. ಗುರುತುಗಳ ನಡುವೆ ಕ್ಯಾಮೆರಾ ತಿರುಗುತ್ತದೆ. ಪಾತ್ರದ ಕಣ್ಣುಗಳಿಂದ ಹೊಸ ದೃಶ್ಯ ಸೃಷ್ಟಿಯಾಗುವುದಿಲ್ಲ.'],
 ['360','interactive','Interactive VR','VR Cinema ದಲ್ಲಿ ಬೆರಳು ಅಥವಾ ಗೈರೋ ಬಳಸಿ. ಪ್ರತಿ ಪಾತ್ರಕ್ಕೆ ಅದೇ ಅವಧಿಯ ಪ್ರತ್ಯೇಕ ವಿಡಿಯೋ ಸೇರಿಸಿ.'],
 ['flat','scene','3D ಪರಿಸರ · PLY','Cinema ದಲ್ಲಿ ವಿಡಿಯೋ ನಿಲ್ಲಿಸಿ Studio ಮೂಲಕ ಫ್ರೇಮ್‌ನ ಅಂದಾಜು 3D ಬಿಂದುಗಳನ್ನು ಉಳಿಸಿ. 360° ಮೆಶ್‌ಗೆ 2:1 ಗೋಳದ ಚಿತ್ರ ಅಥವಾ ಪೂರ್ಣ ಸುತ್ತಿನ ವಿಡಿಯೋ ಬೇಕು.']
]
export const playerModes={flat:0,normal:0,pov:0,sbs:1,ai:1,full:1,tb:2,'360':3,'360sbs':4,'360tb':5,'180':6,'180sbs':7,'180tb':8,half:9}
export function dimensions(w,fmt){
 if(fmt==="cube"){const side=2*Math.floor(w/6);return [side*3,side*2]}
 if(fmt==='180tb')return [w/2,w]
 if(fmt==='180')return [w/2,w/2]
 if(fmt==='360tb')return [w,w]
 if(fmt==='360sbs')return [w,w/4]
 if(fmt==='360'||fmt==='180sbs')return [w,w/2]
 if(fmt==='full')return [w,Math.round(w*9/64)*2]
 if(fmt==='tb')return [w/2,Math.round(w*9/64)*4]
 return [w,w*9/16]
}
export function atTime(keys,t,fallback){
 if(!keys.length)return fallback
 const i=keys.findIndex(k=>k.t>=t)
 if(i<0)return keys.at(-1)
 if(!i)return keys[0]
 const a=keys[i-1],b=keys[i],f=(t-a.t)/(b.t-a.t)
 const dy=b.yaw-a.yaw
 return {yaw:a.yaw+(fallback?.mode?.startsWith('180')?dy:((dy+540)%360-180))*f,pitch:a.pitch+(b.pitch-a.pitch)*f}
}
