import fs from 'node:fs';
import path from 'node:path';

type ProjectRow = {
  id: string; ownerUserId: string; name: string;
  renderJob?: { verified?: boolean; status?: string; renderedAt?: string; fileName?: string; fileSizeBytes?: number };
};

export function renderInventory(root:string, owner:string, now=Date.now()) {
  const db=path.join(root,'cartoon-projects.json');
  if (!owner || !fs.existsSync(db)) return [];
  const projects: ProjectRow[]=JSON.parse(fs.readFileSync(db,'utf8'));
  if (!Array.isArray(projects)) throw Error('Invalid render inventory');
  return projects.flatMap(project=>{
    const job=project?.renderJob;
    if (project?.ownerUserId!==owner || !/^[a-zA-Z0-9_-]+$/.test(project.id) ||
      !job?.verified || job.status!=='completed') return [];
    const file=path.join(root,'renders',project.id+'.mp4');
    const stat=fs.lstatSync(file,{throwIfNoEntry:false});
    const bytes=stat?.isFile()?stat.size:0;
    const stamp=Date.parse(job.renderedAt || '');
    const expiry=Number.isFinite(stamp)?stamp+80*86400000:null;
    return [{
      id:project.id, name:job.fileName || project.name, bytes,
      available:bytes>0 && (!job.fileSizeBytes || job.fileSizeBytes===bytes),
      remainingDays:expiry===null?null:Math.max(0,Math.ceil((expiry-now)/86400000)),
      expiresAt:expiry===null?null:new Date(expiry).toISOString()
    }];
  });
}
