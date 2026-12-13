import fs from 'node:fs';
import path from 'node:path';

const DAY = 86400000;
export const retentionDays = 80;
const managed = /^proj-(?:[0-9]+|[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\.mp4$/i;
type Project = {id:string; name:string; renderJob?:{renderedAt?:string;fileName?:string;verified?:boolean}};

function inspect(dir: string, name: string, project?: Project) {
  if (!managed.test(name)) return;
  const file = path.join(dir, name);
  const stat = fs.lstatSync(file, {throwIfNoEntry:false});
  if (!stat?.isFile() || stat.mtimeMs <= 0) return;
  const rendered = Date.parse(project?.renderJob?.renderedAt || '');
  // Never shorten the lifetime of a replaced or restored file.
  const created = Math.max(stat.mtimeMs, Number.isFinite(rendered) ? rendered : 0);
  return {file, bytes:stat.size, expiresAt: Math.ceil(created + retentionDays * DAY)};
}

export function renderReport(dir:string, projects:Project[], now = Date.now()) {
  const videos = projects.flatMap(p => {
    const item = inspect(dir, p.id + '.mp4', p);
    if (!item) return [];
    return [{id:p.id, title:p.renderJob?.fileName || p.name, bytes:item.bytes,
      expiresAt:item.expiresAt, days:Math.max(0, Math.ceil((item.expiresAt - now)/DAY)),
      downloadable:Boolean(p.renderJob?.verified && item.expiresAt > now)}];
  }).sort((a,b)=>a.expiresAt-b.expiresAt);
  return {retentionDays, videos};
}

// Called synchronously in the same process that publishes completed renders.
// Only the renderer's final filenames are eligible, including orphaned exports.
export function expireRenders(dir:string, projects:Project[], busy:(id:string)=>boolean, now=Date.now()) {
  const deleted = new Set<string>();
  if (!fs.existsSync(dir) || !fs.lstatSync(dir).isDirectory()) return deleted;
  const byId = new Map(projects.map(p=>[p.id,p]));
  for (const name of fs.readdirSync(dir)) {
    if (!managed.test(name)) continue;
    const id = name.slice(0,-4);
    if (busy(id)) continue;
    try {
      const item = inspect(dir,name,byId.get(id));
      if (!item || item.expiresAt > now) continue;
      fs.unlinkSync(item.file);
      deleted.add(id);
    } catch {
      console.warn('Expired MP4 cleanup failed. Will retry next sweep.',id);
    }
  }
  return deleted;
}
