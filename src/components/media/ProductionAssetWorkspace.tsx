import { ScenePictureLibrary } from './ScenePictureLibrary';
import { useMemo, useState } from 'react';
import { builtinProductionAssets, type ProductionAssetFolder } from '../../data/builtinProductionAssets';
import { productionAssetVariants } from '../../data/productionAssetVariants';

const assets = [...builtinProductionAssets, ...productionAssetVariants];
const folders = ['VFX', 'Audio', 'Video', 'Film Production'] as const;
const pageSize = 24;

export const productionLibraryAssetCount = assets.length;

export function ProductionAssetWorkspace() {
  const [query, setQuery] = useState('');
  const [folder, setFolder] = useState<ProductionAssetFolder | 'all'>('all');
  const [page, setPage] = useState(0);
  const [previewId, setPreviewId] = useState<string>();
  const matches = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return assets.filter(asset => {
      if (folder !== 'all' && asset.folder !== folder) return false;
      const searchable = [asset.name, asset.assetId, asset.folder, asset.subfolder, asset.format].join(' ').toLowerCase();
      return terms.every(term => searchable.includes(term));
    });
  }, [folder, query]);
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));

  return (
    <section className="flex-1 min-h-0 overflow-auto p-4 text-slate-100 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">Production Assets · {assets.length.toLocaleString('en-IN')}</h2>
        <div className="flex flex-wrap gap-2 text-sm">
          <label className="grid gap-1">Search assets
            <input value={query} placeholder="Fire, rain, WAV, variant 032"
              onChange={event => { setQuery(event.target.value); setPage(0); }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" />
          </label>
          <label className="grid gap-1">Category
            <select value={folder} onChange={event => {
              setFolder(event.target.value as ProductionAssetFolder | 'all'); setPage(0);
            }} className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2">
              <option value="all">All categories</option>
              {folders.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
      </div>
      <ScenePictureLibrary />
      <p className="mt-3 text-sm text-slate-400" role="status">
        {matches.length.toLocaleString('en-IN')} matching assets{matches.length ? ' · Page ' + (page + 1) + ' of ' + pages : ''}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {matches.slice(page * pageSize, (page + 1) * pageSize).map(asset => {
          const opened = previewId === asset.assetId;
          return (
            <article key={asset.assetId} className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <h3 className="font-semibold">{asset.name}</h3>
              <p className="mt-1 text-xs text-slate-400">{asset.folder} · {asset.subfolder} · {asset.format}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-sm text-cyan-300">
                {asset.format !== 'CSV' && <button type="button" aria-expanded={opened}
                  onClick={() => setPreviewId(opened ? undefined : asset.assetId)}>
                  {opened ? 'Close preview' : 'Preview'}
                </button>}
                <a href={asset.url} download={asset.slug + '.' + asset.format.toLowerCase()} className="underline">Download {asset.format}</a>
              </div>
              {opened && <div className="mt-2">
                {asset.format === 'SVG' && <img src={asset.url} alt={asset.name} className="h-36 w-full rounded bg-slate-950 object-contain" />}
                {asset.format === 'WebM' && <video src={asset.url} controls muted playsInline preload="metadata"
                  aria-label={asset.name} className="h-36 w-full rounded bg-slate-950" />}
                {asset.format === 'WAV' && <audio src={asset.url} controls preload="none" aria-label={asset.name} className="w-full" />}
              </div>}
            </article>
          );
        })}
      </div>
      {pages > 1 && (
        <nav aria-label="Production asset pages" className="mt-4 flex gap-2 text-sm">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}
            className="rounded border border-slate-700 px-3 py-1 disabled:opacity-40">Previous</button>
          <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}
            className="rounded border border-slate-700 px-3 py-1 disabled:opacity-40">Next</button>
        </nav>
      )}
    </section>
  );
}
