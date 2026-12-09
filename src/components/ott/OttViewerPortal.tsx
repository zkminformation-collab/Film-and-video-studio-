import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Film,
  Flag,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Tv,
} from 'lucide-react';
import { StudioTheme } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { HlsVideoPlayer, PlayerSubtitleTrack } from './HlsVideoPlayer';
import { LegalPagesModal, LegalDocTab } from '../legal/LegalPagesModal';

interface OttCategory {
  id: string;
  name: string;
  slug: string;
}

interface OttEpisode {
  id: string;
  titleId: string;
  seasonNo: number;
  epNo: number;
  name: string;
  hlsUrl: string;
  fallbackMp4Url: string;
  subtitleUrl: string;
  subtitles: PlayerSubtitleTrack[];
  durationSec: number;
}

interface OttTitle {
  id: string;
  title: string;
  slug: string;
  type: 'series' | 'film';
  categorySlug: string;
  language: string;
  isKids: boolean;
  description: string;
  posterUrl: string;
  episodes: OttEpisode[];
}

interface WatchHistoryEntry {
  episodeId: string;
  progressSec: number;
}

const WATCHLIST_KEY = 'zkmap_ott_watchlist_v1';

export const OttViewerPortal: React.FC<{ theme: StudioTheme }> = ({ theme }) => {
  const { firebaseUser } = useAuth();
  const isLight = theme === 'elevenlabs';

  const [categories, setCategories] = useState<OttCategory[]>([]);
  const [titles, setTitles] = useState<OttTitle[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [kidsMode, setKidsMode] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const [activeTitle, setActiveTitle] = useState<OttTitle | null>(null);
  const [activeEpisode, setActiveEpisode] = useState<OttEpisode | null>(null);
  const [historyMap, setHistoryMap] = useState<Record<string, number>>({});
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WATCHLIST_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [reportOpen, setReportOpen] = useState<boolean>(false);
  const [reportReason, setReportReason] = useState<'playback_error' | 'inappropriate' | 'copyright' | 'other'>('playback_error');
  const [reportDetails, setReportDetails] = useState<string>('');
  const [reportStatus, setReportStatus] = useState<string>('');
  const [legalTab, setLegalTab] = useState<LegalDocTab | null>(null);

  useEffect(() => {
    fetch('/api/ott/categories')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.categories)) setCategories(data.categories);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (kidsMode) params.set('kidsOnly', 'true');

    fetch(`/api/ott/titles?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        const list: OttTitle[] = Array.isArray(data.titles) ? data.titles : [];
        setTitles(list);
        if (list.length > 0 && (!activeTitle || !list.some((t) => t.id === activeTitle.id))) {
          setActiveTitle(list[0]);
          setActiveEpisode(list[0].episodes[0] || null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedCategory, searchQuery, kidsMode]);

  useEffect(() => {
    if (!firebaseUser) return;
    firebaseUser
      .getIdToken()
      .then((token) =>
        fetch('/api/ott/watch-history', { headers: { Authorization: `Bearer ${token}` } }),
      )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.history)) return;
        const map: Record<string, number> = {};
        (data.history as WatchHistoryEntry[]).forEach((entry) => {
          map[entry.episodeId] = entry.progressSec;
        });
        setHistoryMap(map);
      })
      .catch(() => {});
  }, [firebaseUser]);

  const toggleWatchlist = (titleId: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(titleId) ? prev.filter((id) => id !== titleId) : [titleId, ...prev];
      try {
        localStorage.setItem(WATCHLIST_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSaveProgress = async (seconds: number) => {
    if (!activeEpisode) return;
    setHistoryMap((prev) => ({ ...prev, [activeEpisode.id]: seconds }));
    if (!firebaseUser) return;
    try {
      const token = await firebaseUser.getIdToken();
      await fetch('/api/ott/watch-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ episodeId: activeEpisode.id, progressSec: seconds }),
      });
    } catch {
      // Non-blocking progress save
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportStatus('');
    try {
      const token = firebaseUser ? await firebaseUser.getIdToken() : null;
      const res = await fetch('/api/ott/report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          titleId: activeTitle?.id,
          episodeId: activeEpisode?.id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      if (res.ok) {
        setReportStatus('ವರದಿ ಸಲ್ಲಿಸಲಾಗಿದೆ / Report submitted.');
        setReportDetails('');
        setTimeout(() => setReportOpen(false), 1200);
      } else {
        setReportStatus('Failed to submit report.');
      }
    } catch {
      setReportStatus('Network error submitting report.');
    }
  };

  const watchlistTitles = useMemo(
    () => titles.filter((t) => watchlist.includes(t.id)),
    [titles, watchlist],
  );

  return (
    <div
      className={`flex-1 overflow-y-auto p-6 space-y-6 font-kannada ${
        isLight ? 'bg-[#FAFAFB] text-neutral-900' : 'bg-[#090b11] text-slate-100'
      }`}
    >
      {/* Top OTT Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-500">
            <Tv className="w-4 h-4" />
            ZKMAP OTT &amp; Cartoon Streaming
          </div>
          <h1 className="text-2xl font-bold mt-1">ಚಿತ್ರಗಳು ಮತ್ತು ಕನ್ನಡ ಕಾರ್ಟೂನ್‌ಗಳು</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ಶೀರ್ಷಿಕೆ ಹುಡುಕಿ / Search..."
              className={`pl-9 pr-3 py-2 text-xs rounded-xl border focus:outline-none ${
                isLight
                  ? 'bg-white border-neutral-200 text-neutral-900'
                  : 'bg-slate-900 border-slate-700 text-slate-100'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={() => setKidsMode((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              kidsMode
                ? 'bg-emerald-600 text-white border-emerald-500'
                : isLight
                ? 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Kids Mode (COPPA) {kidsMode ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
            selectedCategory === 'all'
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
              : isLight
              ? 'bg-white border border-neutral-200 text-neutral-700'
              : 'bg-slate-900 border border-slate-800 text-slate-300'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.slug)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              selectedCategory === cat.slug
                ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                : isLight
                ? 'bg-white border border-neutral-200 text-neutral-700'
                : 'bg-slate-900 border border-slate-800 text-slate-300'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Active Player Stage */}
      {activeTitle && activeEpisode && (
        <div
          className={`rounded-2xl border p-5 space-y-4 ${
            isLight ? 'bg-white border-neutral-200' : 'bg-[#0f131d] border-slate-800'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <span>{activeTitle.language}</span>
                <span>•</span>
                <span>{activeTitle.isKids ? 'Kids Safe' : 'General'}</span>
              </div>
              <h2 className="text-lg font-bold mt-0.5">{activeTitle.title}</h2>
              <p className="text-xs text-neutral-500 mt-1">{activeEpisode.name}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWatchlist(activeTitle.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                  isLight
                    ? 'border-neutral-200 hover:bg-neutral-100'
                    : 'border-slate-700 hover:bg-slate-800'
                }`}
              >
                {watchlist.includes(activeTitle.id) ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" /> Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" /> Watchlist
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                  isLight
                    ? 'border-neutral-200 text-rose-600 hover:bg-rose-50'
                    : 'border-slate-700 text-rose-400 hover:bg-slate-800'
                }`}
              >
                <Flag className="w-3.5 h-3.5" /> Report
              </button>
            </div>
          </div>

          <HlsVideoPlayer
            hlsUrl={activeEpisode.hlsUrl}
            fallbackMp4Url={activeEpisode.fallbackMp4Url}
            posterUrl={activeTitle.posterUrl}
            subtitles={activeEpisode.subtitles}
            initialProgressSec={historyMap[activeEpisode.id] || 0}
            onProgress={handleSaveProgress}
          />

          {activeTitle.episodes.length > 1 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {activeTitle.episodes.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => setActiveEpisode(ep)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border ${
                    activeEpisode.id === ep.id
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : isLight
                      ? 'bg-neutral-50 border-neutral-200 text-neutral-700'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  <Play className="w-3 h-3" />
                  {ep.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Watchlist Section */}
      {watchlistTitles.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            My Watchlist ({watchlistTitles.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {watchlistTitles.map((item) => (
              <button
                key={`wl-${item.id}`}
                type="button"
                onClick={() => {
                  setActiveTitle(item);
                  setActiveEpisode(item.episodes[0] || null);
                }}
                className={`text-left rounded-xl border p-3 transition-all ${
                  isLight ? 'bg-white border-neutral-200 hover:shadow-md' : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="font-semibold text-xs truncate">{item.title}</div>
                <div className="text-[11px] text-neutral-500 mt-0.5">{item.language}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Catalog Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <Film className="w-4 h-4" />
          Browse Catalog ({titles.length})
        </h3>
        {loading ? (
          <div className="text-xs text-neutral-500">Loading titles...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {titles.map((item) => {
              const firstEp = item.episodes[0];
              const savedSec = firstEp ? historyMap[firstEp.id] || 0 : 0;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    setActiveTitle(item);
                    setActiveEpisode(item.episodes[0] || null);
                  }}
                  className={`cursor-pointer rounded-2xl border overflow-hidden transition-all ${
                    activeTitle?.id === item.id ? 'ring-2 ring-indigo-500' : ''
                  } ${
                    isLight
                      ? 'bg-white border-neutral-200 hover:shadow-md'
                      : 'bg-[#0f131d] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="aspect-video bg-neutral-900 overflow-hidden relative">
                    <img
                      src={item.posterUrl}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    {item.isKids && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600 text-white">
                        KIDS
                      </span>
                    )}
                    {savedSec > 0 && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/80 text-white">
                        Resume {savedSec}s
                      </span>
                    )}
                  </div>
                  <div className="p-3 space-y-1">
                    <div className="font-semibold text-sm line-clamp-1">{item.title}</div>
                    <div className="text-[11px] text-neutral-500 line-clamp-2">{item.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className={`w-full max-w-md rounded-2xl border p-5 space-y-4 ${
              isLight ? 'bg-white border-neutral-200 text-neutral-900' : 'bg-slate-900 border-slate-700 text-slate-100'
            }`}
          >
            <h3 className="font-bold text-base">ವೀಡಿಯೊ ವರದಿ ಮಾಡಿ / Report Content</h3>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as typeof reportReason)}
              className="w-full rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
            >
              <option value="playback_error">Playback / Buffering Error</option>
              <option value="inappropriate">Inappropriate Content</option>
              <option value="copyright">Copyright / DMCA Issue</option>
              <option value="other">Other</option>
            </select>
            <textarea
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="ವಿವರಗಳನ್ನು ಬರೆಯಿರಿ / Describe the issue..."
              className="w-full rounded-xl border border-neutral-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
            />
            {reportStatus && <div className="text-xs text-emerald-500 font-medium">{reportStatus}</div>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-3 py-1.5 rounded-xl text-xs border border-neutral-300 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}

      <footer className="pt-6 border-t border-neutral-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500">
        <span>ZKMAP Film &amp; Cartoon Platform</span>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => setLegalTab('privacy')} className="hover:underline">Privacy Policy</button>
          <button type="button" onClick={() => setLegalTab('terms')} className="hover:underline">Terms of Service</button>
          <button type="button" onClick={() => setLegalTab('dmca')} className="hover:underline">DMCA / Copyright</button>
          <button type="button" onClick={() => setLegalTab('coppa')} className="hover:underline">COPPA Kids Safety</button>
        </div>
      </footer>

      <LegalPagesModal
        activeTab={legalTab}
        onSelectTab={setLegalTab}
        onClose={() => setLegalTab(null)}
        isLight={isLight}
      />
    </div>
  );
};
