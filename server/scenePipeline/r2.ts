import { DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { studioStorage } from '../studioObjectStorage.ts';

function cloudflareStorage() {
  const {R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET} = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
    throw new Error('R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET are required.');
  }
  if (!/^[a-f0-9]{32}$/i.test(R2_ACCOUNT_ID)) throw new Error('R2_ACCOUNT_ID is invalid.');
  const client = new S3Client({
    region: 'auto', endpoint: 'https://' + R2_ACCOUNT_ID + '.r2.cloudflarestorage.com',
    credentials: {accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY},
    forcePathStyle: true, requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return { Bucket: R2_BUCKET, client };
}

export function sceneR2() {
  const provider = process.env.SCENE_STORAGE_PROVIDER || 'r2';
  if (provider !== 'r2' && provider !== 'studio-s3') throw new Error('Unknown SCENE_STORAGE_PROVIDER.');
  if (provider === 'studio-s3' && !process.env.STUDIO_S3_ENDPOINT) {
    throw new Error('STUDIO_S3_ENDPOINT is required for scene storage.');
  }
  const storage = provider === 'r2' ? cloudflareStorage() : studioStorage();
  if (!storage) throw new Error('Configure the private Studio S3 bucket and credentials.');
  const { Bucket, client } = storage;
  return {
    provider,
    close:()=>client.destroy(),
    async firstKey(){
      const r=await client.send(new ListObjectsV2Command({Bucket,Prefix:'scene-pipeline/',MaxKeys:8}),{abortSignal:AbortSignal.timeout(5000)})
      return r.Contents?.find(x=>Number(x.Size)>0)?.Key
    },
    async readByte(Key:string){
      const r=await client.send(new GetObjectCommand({Bucket,Key,Range:'bytes=0-0'}),{abortSignal:AbortSignal.timeout(5000)})
      try{
        if(!r.Body||r.$metadata.httpStatusCode!==206||r.ContentLength!==1)return false
        return (await r.Body.transformToByteArray()).length===1
      }finally{if(r.Body && 'destroy' in r.Body)r.Body.destroy()}
    },
    put: (Key: string, Body: Buffer, ContentType: string) => client.send(
      new PutObjectCommand({Bucket, Key, Body, ContentType}), {abortSignal: AbortSignal.timeout(45000)}),
    async get(Key: string) {
      const {Body} = await client.send(new GetObjectCommand({Bucket, Key}), {abortSignal: AbortSignal.timeout(45000)});
      if (!Body) throw new Error('Scene storage object could not be read.');
      return Buffer.from(await Body.transformToByteArray());
    },
    backupPut: (Key:string,ContentLength:number)=>getSignedUrl(client,new PutObjectCommand({
      Bucket,Key,ContentLength,ContentType:'application/octet-stream',IfNoneMatch:'*'
    }),{expiresIn:900,signableHeaders:new Set(['content-length','if-none-match'])}),
    backupSize: async(Key:string)=>(await client.send(new HeadObjectCommand({Bucket,Key}),{abortSignal:AbortSignal.timeout(15000)})).ContentLength,
    removeBackup: (Key:string)=>{
      if(!/^studio-backups\/v1\/[a-f0-9-]{36}$/.test(Key))throw Error('Invalid backup key');
      return client.send(new DeleteObjectCommand({Bucket,Key}),{abortSignal:AbortSignal.timeout(15000)});
    },
    sign: (Key: string, filename?: string,expiresIn=600) => getSignedUrl(client, new GetObjectCommand({
      Bucket, Key, ResponseContentDisposition: filename && 'attachment; filename="' + filename + '"',
    }), {expiresIn}),
  };
}
