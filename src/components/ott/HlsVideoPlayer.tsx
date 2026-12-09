import React, { useEffect, useRef, useState } from 'react';
import { Gauge, Globe, Subtitles } from 'lucide-react';

export interface PlayerSubtitleTrack {
  lang: 'kn' | 'en';
  label: string;
  url: string;
}

interface HlsQualityLevel {
  index: number;
  label: string;
}

interface HlsInstanceLike {
  loadSource(src: string): void;
  attachMedia(media: HTMLVideoElement): void;
  on(event: string, cb: (_ev?: unknown, data?: { levels?: Array<{ height?: number }> }) => void): void;
  destroy(): void;
  currentLevel: number;
  levels?: Array<{ height?: number }>;
}

interface HlsConstructorLike {
  isSupported(): boolean;
  Events: { MANIFEST_PARSED: string };
  new (): HlsInstanceLike;
}

declare global {
  interface Window {
    Hls?: HlsConstructorLike;
  }
}

interface HlsVideoPlayerProps {
  hlsUrl?: string;
  fallbackMp4Url?: string;
  posterUrl?: string;
  subtitles?: PlayerSubtitleTrack[];
  initialProgressSec?: number;
  onProgress?: (seconds: number) => void;
}

let hlsLoaderPromise: Promise<HlsConstructorLike | null> | null = null;

function loadHlsLibrary(): Promise<HlsConstructorLike | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.Hls) return Promise.resolve(window.Hls);
  if (hlsLoaderPromise) return hlsLoaderPromise;
  hlsLoaderPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
    script.async = true;
    script.onload = () => resolve(window.Hls || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
  return hlsLoaderPromise;
}

export const HlsVideoPlayer: React.FC<HlsVideoPlayerProps> = ({
  hlsUrl,
  fallbackMp4Url,
  posterUrl,
  subtitles = [],
  initialProgressSec = 0,
  onProgress,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<HlsInstanceLike | null>(null);
  const lastReportedRef = useRef<number>(0);

  const [qualities, setQualities] = useState<HlsQualityLevel[]>([]);
  const [selectedQuality, setSelectedQuality] = useState<number>(-1);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [activeSubLang, setActiveSubLang] = useState<'off' | 'kn' | 'en'>('off');

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    setQualities([]);
    setSelectedQuality(-1);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const useHls = Boolean(hlsUrl && hlsUrl.trim().length > 0);
    if (useHls && hlsUrl) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = hlsUrl;
      } else {
        loadHlsLibrary().then((HlsLib) => {
          if (cancelled || !videoRef.current) return;
          if (HlsLib && HlsLib.isSupported()) {
            const hls = new HlsLib();
            hlsRef.current = hls;
            hls.loadSource(hlsUrl);
            hls.attachMedia(videoRef.current);
            hls.on(HlsLib.Events.MANIFEST_PARSED, (_ev, data) => {
              const levels = data?.levels || hls.levels || [];
              setQualities(
                levels.map((lvl, index) => ({
                  index,
                  label: lvl.height ? `${lvl.height}p` : `Level ${index + 1}`,
                })),
              );
            });
          } else if (fallbackMp4Url) {
            videoRef.current.src = fallbackMp4Url;
          }
        });
      }
    } else if (fallbackMp4Url) {
      video.src = fallbackMp4Url;
    } else {
      video.removeAttribute('src');
    }

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [hlsUrl, fallbackMp4Url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || initialProgressSec <= 1) return;
    const handleLoaded = () => {
      if (Number.isFinite(video.duration) && initialProgressSec < video.duration - 1) {
        video.currentTime = initialProgressSec;
      }
    };
    video.addEventListener('loadedmetadata', handleLoaded, { once: true });
    return () => video.removeEventListener('loadedmetadata', handleLoaded);
  }, [initialProgressSec, hlsUrl, fallbackMp4Url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    for (let i = 0; i < video.textTracks.length; i++) {
      const track = video.textTracks[i];
      track.mode = activeSubLang !== 'off' && track.language === activeSubLang ? 'showing' : 'hidden';
    }
  }, [activeSubLang, subtitles]);

  const handleQualityChange = (levelIndex: number) => {
    setSelectedQuality(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !onProgress) return;
    const current = Math.floor(video.currentTime);
    if (Math.abs(current - lastReportedRef.current) >= 4) {
      lastReportedRef.current = current;
      onProgress(current);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-neutral-800 shadow-xl">
        <video
          ref={videoRef}
          controls
          playsInline
          crossOrigin="anonymous"
          poster={posterUrl}
          onTimeUpdate={handleTimeUpdate}
          className="w-full h-full object-contain bg-black"
        >
          {subtitles.map((sub) => (
            <track
              key={`${sub.lang}-${sub.url}`}
              kind="subtitles"
              srcLang={sub.lang}
              label={sub.label}
              src={sub.url}
            />
          ))}
        </video>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-200 font-medium">
            <Globe className="w-3.5 h-3.5" />
            {hlsUrl ? 'HLS Adaptive (.m3u8)' : 'Direct MP4 Stream'}
          </span>

          {qualities.length > 0 && (
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-200">
              <span>Quality</span>
              <select
                value={selectedQuality}
                onChange={(e) => handleQualityChange(Number(e.target.value))}
                className="bg-transparent font-semibold focus:outline-none"
              >
                <option value={-1}>Auto</option>
                {qualities.map((q) => (
                  <option key={q.index} value={q.index}>
                    {q.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-200">
            <Gauge className="w-3.5 h-3.5" />
            <select
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              className="bg-transparent font-semibold focus:outline-none"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>
          </label>

          {subtitles.length > 0 && (
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-200">
              <Subtitles className="w-3.5 h-3.5" />
              <select
                value={activeSubLang}
                onChange={(e) => setActiveSubLang(e.target.value as 'off' | 'kn' | 'en')}
                className="bg-transparent font-semibold focus:outline-none"
              >
                <option value="off">Subtitles Off</option>
                {subtitles.map((s) => (
                  <option key={s.lang} value={s.lang}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>
    </div>
  );
};
