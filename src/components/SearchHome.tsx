import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Globe,
  ExternalLink,
  Loader2,
  ArrowRight,
  CheckCircle2,
  X,
  Flame,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { horrorAudio } from '../audio/horrorAudio';
import {
  BrokenUrlContext,
  SearchCategory,
  SearchResponseData,
  UrlCheckResponse,
} from '../types/app';

interface SearchHomeProps {
  onTrigger404: (ctx: BrokenUrlContext) => void;
}

const STADIUM_BG = '/src/assets/images/haunted_stadium_backdrop_1795962477388.jpg';
const GHOST_MIST_BG = '/src/assets/images/ghost_apparition_mist_1795962477619.jpg';
const COBWEB_TEX = '/src/assets/images/cobweb_dark_corner_1795962479482.jpg';

export const SearchHome: React.FC<SearchHomeProps> = ({ onTrigger404 }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('web');
  const [loading, setLoading] = useState(false);
  const [searchData, setSearchData] = useState<SearchResponseData | null>(null);
  const [verifiedUrl, setVerifiedUrl] = useState<UrlCheckResponse | null>(null);
  const [ghostPulse, setGhostPulse] = useState(false);
  const [muted, setMuted] = useState(() => horrorAudio.isMuted());
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    horrorAudio.startHomeAmbience();
    return () => {
      horrorAudio.stopAmbience();
    };
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    horrorAudio.setMuted(next);
    if (!next) {
      horrorAudio.unlock();
    }
  };

  // Periodic subtle ghost apparition flicker in the distant mist
  useEffect(() => {
    const interval = window.setInterval(() => {
      setGhostPulse(true);
      window.setTimeout(() => setGhostPulse(false), 1600);
    }, 6500);
    return () => window.clearInterval(interval);
  }, []);

  // Live drifting mist, ash & ember particle canvas
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const embers = Array.from({ length: 30 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vy: 14 + Math.random() * 24,
      vx: (Math.random() - 0.5) * 12,
      size: 0.9 + Math.random() * 1.8,
      alpha: 0.2 + Math.random() * 0.4,
      phase: Math.random() * Math.PI * 2,
    }));

    const fogs = Array.from({ length: 12 }, () => ({
      x: Math.random() * canvas.width,
      y: canvas.height * (0.4 + Math.random() * 0.6),
      vx: (Math.random() - 0.5) * 20,
      r: 150 + Math.random() * 220,
      alpha: 0.05 + Math.random() * 0.07,
    }));

    let rafId = 0;
    let last = performance.now();

    const renderBg = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const w = canvas.width;
      const h = canvas.height;
      const t = now / 1000;

      ctx.clearRect(0, 0, w, h);

      // Drifting low graveyard mist
      for (const f of fogs) {
        f.x += f.vx * dt;
        if (f.x < -f.r) f.x = w + f.r;
        if (f.x > w + f.r) f.x = -f.r;
        const g = ctx.createRadialGradient(f.x, f.y, 12, f.x, f.y, f.r);
        g.addColorStop(0, `rgba(148, 163, 184, ${f.alpha * 0.65})`);
        g.addColorStop(0.6, `rgba(45, 32, 30, ${f.alpha * 0.5})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Faint floating ash & embers
      for (const e of embers) {
        e.y -= e.vy * dt;
        e.x += (e.vx + Math.sin(t * 1.4 + e.phase) * 9) * dt;
        if (e.y < -10) {
          e.y = h + 10;
          e.x = Math.random() * w;
        }
        const flicker = e.alpha * (0.6 + 0.4 * Math.sin(t * 6 + e.phase));
        ctx.fillStyle = `rgba(251, 146, 60, ${flicker})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(renderBg);
    };

    rafId = requestAnimationFrame(renderBg);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const isClientLikelyUrl = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('/') || trimmed.startsWith('\\')) return true;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:(\/\/|\/|\\)/.test(trimmed)) return true;
    if (/^(https?|ftp|file|ws|wss|htp|htps|htttp|htttps):/i.test(trimmed)) return true;
    if (/^(https?|www)\s+/i.test(trimmed)) return true;
    if (/^www\./i.test(trimmed)) return true;
    if (/^localhost([:/?#]|$)/i.test(trimmed)) return true;
    if (/^\d{1,3}(\.\d{1,3}){3}([:/?#]|$)/.test(trimmed)) return true;
    if (/\s\.(com|org|net|edu|gov|io|co|uk|in|ai|dev|app|xyz|info|biz|me|us|ca|de|fr)\b/i.test(trimmed)) {
      return true;
    }
    if (!/\s/.test(trimmed)) {
      if (/^[a-zA-Z0-9.-]+:\d+([/?#].*)?$/.test(trimmed)) return true;
      if (trimmed.includes('/')) return true;
      if (trimmed.includes('.') && !/^\d+(\.\d+)?$/.test(trimmed)) return true;
    }
    return false;
  };

  const executeInput = async (rawInput: string, activeCategory: SearchCategory = category) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    setQuery(trimmed);
    setLoading(true);
    setVerifiedUrl(null);

    const looksLikeUrl = isClientLikelyUrl(trimmed);
    const goToGround = (reason: string, targetUrl: string = trimmed, status = 404) => {
      onTrigger404({
        url: targetUrl,
        reason,
        status,
      });
    };

    try {
      const checkRes = await fetch('/api/check-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: trimmed }),
      });

      if (!checkRes.ok) {
        goToGround('Destination not found (404).');
        return;
      }

      const checkData: UrlCheckResponse = await checkRes.json();

      if (checkData.isUrl || looksLikeUrl) {
        if (!checkData.exists) {
          goToGround(
            checkData.reason || 'Destination not found (404).',
            checkData.normalizedUrl || trimmed,
            checkData.status || 404
          );
          return;
        }
        setSearchData(null);
        setVerifiedUrl(checkData);
        setLoading(false);
        return;
      }

      const searchRes = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed, category: activeCategory }),
      });

      if (!searchRes.ok) {
        goToGround('Search lost in the pitch.', `/${encodeURIComponent(trimmed)}`, searchRes.status || 404);
        return;
      }

      const payload = (await searchRes.json()) as SearchResponseData;
      if (!payload.summary && (!payload.results || payload.results.length === 0)) {
        goToGround('No living results found.', `/${encodeURIComponent(trimmed)}`, 404);
        return;
      }

      setSearchData(payload);
    } catch {
      goToGround('Connection swallowed by the pitch.', looksLikeUrl ? trimmed : `/${encodeURIComponent(trimmed)}`);
      return;
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeInput(query, category);
  };

  const handleCategorySwitch = (nextCat: SearchCategory) => {
    setCategory(nextCat);
    if (query.trim() && searchData) {
      executeInput(query, nextCat);
    }
  };

  const enterGroundDirectly = () => {
    onTrigger404({
      url: '/burning-pitch',
      reason: 'Entered the 404 burning football ground.',
      status: 404,
    });
  };

  const hasResults = Boolean(searchData || verifiedUrl);

  return (
    <div className="relative min-h-screen flex flex-col bg-[#060404] text-[#ede6de] overflow-x-hidden">
      {/* Photorealistic Abandoned Haunted Stadium Photograph */}
      <img
        src={STADIUM_BG}
        alt=""
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full object-cover opacity-50 z-0"
      />

      {/* Spectral Ghost Apparition Blending Through the Mist */}
      <img
        src={GHOST_MIST_BG}
        alt=""
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 w-full h-full object-cover mix-blend-lighten transition-opacity duration-[1500ms] z-0 ${
          ghostPulse ? 'opacity-30' : 'opacity-10'
        }`}
      />

      {/* Realistic Cobweb Corner Photography Overlays */}
      <img
        src={COBWEB_TEX}
        alt=""
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 w-72 sm:w-96 h-72 sm:h-96 object-cover mix-blend-screen opacity-40 z-0"
        style={{
          maskImage: 'radial-gradient(circle at top left, black 25%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(circle at top left, black 25%, transparent 75%)',
        }}
      />
      <img
        src={COBWEB_TEX}
        alt=""
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className="pointer-events-none fixed top-0 right-0 w-72 sm:w-96 h-72 sm:h-96 object-cover mix-blend-screen opacity-40 scale-x-[-1] z-0"
        style={{
          maskImage: 'radial-gradient(circle at top left, black 25%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(circle at top left, black 25%, transparent 75%)',
        }}
      />

      {/* Delicate Gossamer Spider Web Silk Strands (Top Corners) */}
      <svg
        viewBox="0 0 240 240"
        className="pointer-events-none fixed top-0 left-0 w-44 sm:w-60 h-44 sm:h-60 opacity-35 z-10"
        aria-hidden="true"
      >
        <g stroke="#d6d3d1" strokeWidth="0.6" fill="none">
          <path d="M0 0 L220 35 M0 0 L185 95 M0 0 L130 165 M0 0 L65 215" />
          <path d="M40 6 Q32 32 10 42" />
          <path d="M85 13 Q70 55 24 88" />
          <path d="M135 21 Q110 92 42 145" />
          <path d="M185 29 Q150 128 56 190" />
        </g>
      </svg>
      <svg
        viewBox="0 0 240 240"
        className="pointer-events-none fixed top-0 right-0 w-44 sm:w-60 h-44 sm:h-60 opacity-35 scale-x-[-1] z-10"
        aria-hidden="true"
      >
        <g stroke="#d6d3d1" strokeWidth="0.6" fill="none">
          <path d="M0 0 L220 35 M0 0 L185 95 M0 0 L130 165 M0 0 L65 215" />
          <path d="M40 6 Q32 32 10 42" />
          <path d="M85 13 Q70 55 24 88" />
          <path d="M135 21 Q110 92 42 145" />
          <path d="M185 29 Q150 128 56 190" />
        </g>
      </svg>

      {/* Live Mist & Ash Canvas */}
      <canvas
        ref={bgCanvasRef}
        className="pointer-events-none fixed inset-0 w-full h-full z-0"
        aria-hidden="true"
      />

      {/* Measured Contrast Scrim */}
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-black/70 via-black/45 to-[#060404]/95"
        style={{
          boxShadow: 'inset 0 0 150px 35px rgba(0, 0, 0, 0.9)',
        }}
        aria-hidden="true"
      />

      {/* 3-Zone Top Bar Contract */}
      <header className="relative z-10 w-full border-b border-stone-800/80 bg-[#080505]/80">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSearchData(null);
              setVerifiedUrl(null);
            }}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="7" stroke="#f97316" strokeWidth="2.4" />
              <path d="M16.5 16.5L21 21" stroke="#dc2626" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <span>Vesper</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-300">
            <button
              type="button"
              onClick={() => handleCategorySwitch('web')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === 'web'
                  ? 'text-white underline underline-offset-8 decoration-orange-500 decoration-2'
                  : 'hover:text-white'
              }`}
            >
              Web
            </button>
            <button
              type="button"
              onClick={() => handleCategorySwitch('news')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === 'news'
                  ? 'text-white underline underline-offset-8 decoration-orange-500 decoration-2'
                  : 'hover:text-white'
              }`}
            >
              News
            </button>
            <button
              type="button"
              onClick={() => handleCategorySwitch('images')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === 'images'
                  ? 'text-white underline underline-offset-8 decoration-orange-500 decoration-2'
                  : 'hover:text-white'
              }`}
            >
              Media
            </button>
            <button
              type="button"
              onClick={enterGroundDirectly}
              className="whitespace-nowrap shrink-0 text-stone-300 hover:text-orange-400 transition-colors cursor-pointer"
            >
              404 Ground
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex items-center justify-center p-2.5 rounded-lg bg-[#100a08]/90 border border-stone-800 text-stone-300 hover:text-white transition-colors shrink-0 cursor-pointer min-h-[40px] min-w-[40px]"
              aria-label={muted ? 'Unmute horror sound' : 'Mute horror sound'}
              title={muted ? 'Unmute horror sound' : 'Mute horror sound'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-red-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-orange-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                horrorAudio.unlock();
                enterGroundDirectly();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-950/90 hover:bg-orange-700 border border-red-700/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              <span>Enter the Ground</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`relative z-10 flex-1 w-full max-w-4xl mx-auto px-6 ${
          hasResults ? 'pt-8 pb-16' : 'flex flex-col justify-center pb-24'
        }`}
      >
        {!hasResults && (
          <div className="mb-8 text-center">
            <div className="font-mono text-xs tracking-[0.28em] text-orange-400/85 uppercase mb-2">
              Haunted Web Gateway
            </div>
            <h1 className="font-display text-5xl sm:text-7xl font-bold tracking-wider text-stone-100 drop-shadow-[0_6px_28px_rgba(0,0,0,0.95)]">
              VESPER
            </h1>
            <p className="mt-3 text-base text-stone-300 max-w-lg mx-auto drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
              Search the living web, or enter a broken URL to step onto the burning pitch.
            </p>
          </div>
        )}

        {/* Cobweb-draped Obsidian Search Bar */}
        <form onSubmit={handleSubmit} className="relative w-full">
          {/* Subtle cobweb strand draped over top-right corner of search bar */}
          <svg
            viewBox="0 0 90 90"
            className="pointer-events-none absolute -top-1 -right-1 w-16 h-16 opacity-35 z-20 scale-x-[-1]"
            aria-hidden="true"
          >
            <g stroke="#e7e5e4" strokeWidth="0.7" fill="none">
              <path d="M0 0 L80 18 M0 0 L62 52 M0 0 L28 78" />
              <path d="M24 5 Q18 22 7 28" />
              <path d="M48 11 Q36 42 15 54" />
            </g>
          </svg>

          <div className="relative flex items-center bg-[#0d0807]/90 border border-stone-700/80 focus-within:border-orange-500/85 focus-within:ring-2 focus-within:ring-orange-600/25 rounded-xl shadow-[0_14px_45px_rgba(0,0,0,0.85)] transition-all">
            <Search className="w-5 h-5 text-stone-400 ml-4 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the web or enter any URL..."
              aria-label="Search query or URL"
              className="w-full px-3.5 py-4 text-base text-stone-100 placeholder:text-stone-500 bg-transparent focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="p-2 text-stone-400 hover:text-stone-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="mr-2 px-5 py-2.5 rounded-lg bg-orange-700 hover:bg-orange-600 disabled:opacity-40 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] flex items-center gap-1.5"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Search</span>}
            </button>
          </div>
        </form>

        {!hasResults && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-stone-400">
            <button
              type="button"
              onClick={() => executeInput('World Cup 2026 host cities')}
              className="text-stone-300 hover:text-orange-400 underline underline-offset-4 cursor-pointer"
            >
              World Cup 2026 host cities
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => executeInput('Most haunted stadiums in the world')}
              className="text-stone-300 hover:text-orange-400 underline underline-offset-4 cursor-pointer"
            >
              Haunted stadiums
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => executeInput('/ghost-cup-final')}
              className="font-mono text-red-400 hover:text-orange-400 underline underline-offset-4 cursor-pointer"
            >
              /ghost-cup-final
            </button>
          </div>
        )}

        {loading && (
          <div className="mt-10 py-12 flex flex-col items-center text-stone-300">
            <Loader2 className="w-6 h-6 animate-spin text-orange-500 mb-3" />
            <p className="text-sm font-mono">Searching through the mist...</p>
          </div>
        )}

        {!loading && verifiedUrl && verifiedUrl.exists && (
          <div className="mt-8 p-6 rounded-xl bg-[#0e0908]/95 border border-stone-800">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 mb-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>HTTP {verifiedUrl.status || 200}</span>
              <span aria-hidden="true">·</span>
              <span>Destination reachable</span>
            </div>
            <h2 className="text-xl font-semibold text-stone-100">
              {verifiedUrl.title || verifiedUrl.normalizedUrl}
            </h2>
            <p className="mt-1 text-sm font-mono text-stone-400 break-all">
              {verifiedUrl.normalizedUrl}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={verifiedUrl.normalizedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold hover:bg-orange-500 transition-colors"
              >
                <span>Open Destination</span>
                <ExternalLink className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => executeInput(`about ${verifiedUrl.normalizedUrl}`)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-700 text-sm font-medium text-stone-300 hover:border-stone-500 transition-colors cursor-pointer"
              >
                <span>Search info about this site</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {!loading && searchData && (
          <div className="mt-8 space-y-8">
            {searchData.summary && (
              <section className="p-6 rounded-xl bg-[#0e0908]/95 border border-stone-800">
                <div className="flex items-center justify-between text-xs text-stone-400 mb-2.5">
                  <span className="font-medium text-orange-400">Search Overview</span>
                  <span className="font-mono tabular-nums">
                    {searchData.results.length} sources
                  </span>
                </div>
                <p className="text-[15px] leading-relaxed text-stone-200 whitespace-pre-line">
                  {searchData.summary}
                </p>
              </section>
            )}

            <section className="space-y-6 bg-[#0b0706]/85 p-6 rounded-xl border border-stone-800/80">
              {searchData.results.length === 0 ? (
                <p className="text-sm text-stone-400">
                  No direct web links returned for this query. Try broadening your search terms.
                </p>
              ) : (
                searchData.results.map((item, idx) => (
                  <article
                    key={`${item.url}-${idx}`}
                    className="pb-6 border-b border-stone-800/80 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2 text-xs text-stone-400 mb-1">
                      <Globe className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                      <span className="font-mono truncate">{item.domain}</span>
                    </div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-lg font-semibold text-stone-100 hover:text-orange-400 transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>{item.title}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    </a>
                    <p className="mt-1.5 text-sm leading-relaxed text-stone-300 max-w-3xl">
                      {item.snippet}
                    </p>
                  </article>
                ))
              )}
            </section>

            {searchData.relatedQueries.length > 0 && (
              <section className="pt-2">
                <div className="text-xs font-medium text-stone-400 mb-2">Related searches</div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  {searchData.relatedQueries.map((rq) => (
                    <button
                      key={rq}
                      type="button"
                      onClick={() => executeInput(rq)}
                      className="text-stone-300 hover:text-orange-400 underline underline-offset-4 cursor-pointer"
                    >
                      {rq}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <footer className="relative z-10 border-t border-stone-800/80 py-4 px-6 bg-[#080505]/85">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-stone-400">
          <span>Vesper Search</span>
          <button
            type="button"
            onClick={enterGroundDirectly}
            className="hover:text-orange-400 transition-colors cursor-pointer"
          >
            404 Burning Pitch
          </button>
        </div>
      </footer>
    </div>
  );
};
