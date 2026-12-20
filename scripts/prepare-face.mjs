import {mkdirSync,copyFileSync} from 'node:fs';
const root='node_modules/@vladmandic/face-api', out='public/face-v1';
mkdirSync(out,{recursive:true});
for(const model of ['ssd_mobilenetv1','face_landmark_68','face_recognition']){
  for(const suffix of ['.bin','-weights_manifest.json']){
    const file=model+'_model'+suffix;
    copyFileSync(root+'/model/'+file,out+'/'+file);
  }
}
copyFileSync(root+'/dist/face-api.js',out+'/face-api.js');
copyFileSync(root+'/LICENSE',out+'/LICENSE.txt');
