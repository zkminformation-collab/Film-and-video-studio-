import type { AssetSource } from '../../data/libraryData';

export type SourceFilter = AssetSource | 'all' | 'studio';
export function scopeMedia<T extends { id:string; source:AssetSource }>(
  items: readonly T[], source: SourceFilter, sampleIds:ReadonlySet<string>,
) {
  if (source==='all') return items;
  if (source==='studio') return items.filter(item=>!sampleIds.has(item.id));
  return items.filter(item=>item.source===source);
}
