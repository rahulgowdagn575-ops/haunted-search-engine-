import React, { useEffect, useRef, useState } from 'react';
import { horrorAudio } from '../audio/horrorAudio';

export type TransitionMode = 'to-home' | 'to-404' | 'to-game';

interface HauntedTransitionProps {
  mode?: TransitionMode;
  title?: string;
  subtitle?: string;
  onComplete: () => void;
}

interface SmokeWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
}

const GHOST_PORTRAIT = '/src/assets/images/ghost_close_apparition_1795962478371.jpg';
const GHOST_MIST = '/src/assets/images/ghost_apparition_mist_1795962477619.jpg';
const TUNNEL_EXIT = '/src/assets/images/haunted_tunnel_exit_1795962480173.jpg';
const COBWEB_TEX = '/src/assets/images/cobweb_dark_corner_1795962479482.jpg';

export const HauntedTransition: React.FC<HauntedTransitionProps> = ({
  mode = 'to-home',
  title = '404',
  subtitle = 'Leaving the burning pitch...',
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'enter' | 'peak' | 'fade'>('enter');
  const [ghostFlash, setGhostFlash] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const duration = mode === 'to-home' ? 2200 : 1050;

  useEffect(() => {
    horrorAudio.playHauntedTransition(mode);
    const t1 = window.setTimeout(() => setPhase('peak'), 140);
    const tFlashOn = window.setTimeout(() => setGhostFlash(true), mode === 'to-home' ? 520 : 220);
    const tFlashOff = window.setTimeout(() => setGhostFlash(false), mode === 'to-home' ? 1280 : 620);
    const t2 = window.setTimeout(() => setPhase('fade'), duration - 480);
    const t3 = window.setTimeout(() => onCompleteRef.current(), duration);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(tFlashOn);
      window.clearTimeout(tFlashOff);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [duration, mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const wisps: SmokeWisp[] = Array.from({ length: 24 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 50,
      vy: -20 - Math.random() * 40,
      radius: 90 + Math.random() * 200,
      alpha: 0.08 + Math.random() * 0.14,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const w = canvas.width;
      const h = canvas.height;

      ctx.clearRect(0, 0, w, h);

      // Drifting dark smoke wisps over the photograph
      for (let i = 0; i < wisps.length; i++) {
        const s = wisps[i];
        s.x += s.vx * 0.016;
        s.y += s.vy * 0.016;
        if (s.y < -s.radius) {
          s.y = h + s.radius;
          s.x = Math.random() * w;
        }
        const g = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, s.radius);
        const flickerAlpha = s.alpha * (0.7 + 0.3 * Math.sin(elapsed * 3.5 + s.phase));
        g.addColorStop(0, `rgba(22, 12, 12, ${flickerAlpha})`);
        g.addColorStop(0.55, `rgba(10, 5, 5, ${flickerAlpha * 0.5})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 35mm dark cinema film grain
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      for (let g = 0; g < 110; g++) {
        const gx = Math.random() * w;
        const gy = Math.random() * h;
        ctx.fillRect(gx, gy, 2, 1.5);
      }

      // Occasional VHS horizontal static tear
      if (Math.random() < 0.28) {
        const tearY = Math.random() * h;
        ctx.fillStyle = 'rgba(185, 28, 28, 0.2)';
        ctx.fillRect(0, tearY, w, 1 + Math.random() * 3.5);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const primaryPhoto = mode === 'to-game' ? TUNNEL_EXIT : GHOST_MIST;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-black transition-opacity duration-500 ${
        phase === 'fade' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Realistic Base Horror Photo with Slow Push-In */}
      <img
        src={primaryPhoto}
        alt=""
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover transition-transform duration-[2000ms] ease-out ${
          phase === 'peak' ? 'scale-115 opacity-70' : 'scale-100 opacity-35'
        }`}
      />

      {/* Emerging Photorealistic Ghost Apparition Portrait */}
      {mode === 'to-home' && (
        <img
          src={GHOST_PORTRAIT}
          alt=""
          referrerPolicy="no-referrer"
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 w-full h-full object-cover mix-blend-lighten transition-all duration-300 ${
            ghostFlash ? 'opacity-75 scale-105' : 'opacity-15 scale-100'
          }`}
        />
      )}

      {/* Heavy Realistic Cobweb Overlays Framing the Corners */}
      <img
        src={COBWEB_TEX}
        alt=""
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 w-80 sm:w-[460px] h-80 sm:h-[460px] object-cover mix-blend-screen opacity-55"
        style={{
          maskImage: 'radial-gradient(circle at top left, black 25%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(circle at top left, black 25%, transparent 78%)',
        }}
      />
      <img
        src={COBWEB_TEX}
        alt=""
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 w-80 sm:w-[460px] h-80 sm:h-[460px] object-cover mix-blend-screen opacity-55 rotate-180"
        style={{
          maskImage: 'radial-gradient(circle at top left, black 25%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(circle at top left, black 25%, transparent 78%)',
        }}
      />

      {/* Real-time Smoke & Film Grain Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />

      {/* Pulsing Heartbeat Dark Vignette */}
      <div
        className="heartbeat-vignette absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, rgba(0,0,0,0.15) 20%, rgba(12, 3, 3, 0.85) 75%, #000 100%)',
          boxShadow: 'inset 0 0 150px 55px rgba(0, 0, 0, 0.98)',
        }}
      />

      {/* Sweeping Scanline */}
      <div className="scanline-sweep pointer-events-none absolute inset-x-0 h-20 bg-gradient-to-b from-transparent via-red-700/15 to-transparent" />

      {/* Realistic Chromatic Horror Title */}
      <div
        className={`relative z-10 text-center px-6 transition-transform duration-700 ${
          phase === 'peak' ? 'scale-105' : 'scale-95'
        }`}
      >
        <div className="font-display text-5xl sm:text-7xl font-bold tracking-widest text-stone-100 haunted-flicker drop-shadow-[0_4px_24px_rgba(0,0,0,0.95)]">
          {title}
        </div>
        <p className="mt-4 font-mono text-sm sm:text-base tracking-wider text-stone-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.98)]">
          {subtitle}
        </p>
        <p className="mt-2 text-xs font-mono tracking-widest text-red-400/90 uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.98)]">
          {mode === 'to-home'
            ? 'Returning to Home Page'
            : 'Plunging Into The Cursed Track'}
        </p>
      </div>
    </div>
  );
};
