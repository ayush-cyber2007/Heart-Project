import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';

const STATUS_STEPS = [
  'Preparing your experience...',
  'Discovering beautiful moments...',
  'Setting everything in place...',
  'Welcome to HEART.',
];

export default function Preloader({ appReady = false, onDone }) {
  const [progress, setProgress] = useState(12);
  const [fontsReady, setFontsReady] = useState(false);
  const [domReady, setDomReady] = useState(() => typeof document !== 'undefined' && document.readyState === 'complete');
  const [timedOut, setTimedOut] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (document.readyState === 'complete') {
      setDomReady(true);
    } else {
      const onLoad = () => setDomReady(true);
      window.addEventListener('load', onLoad, { once: true });
      return () => window.removeEventListener('load', onLoad);
    }
  }, []);

  useEffect(() => {
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => setFontsReady(true)).catch(() => setFontsReady(true));
    } else {
      setFontsReady(true);
    }
    const maxTimer = setTimeout(() => setTimedOut(true), 2800);
    return () => clearTimeout(maxTimer);
  }, []);

  useEffect(() => {
    const target =
      (domReady ? 35 : 15) +
      (fontsReady ? 30 : 0) +
      (appReady || timedOut ? 35 : 0);

    const id = setInterval(() => {
      setProgress((prev) => {
        if (prev >= target) return prev;
        const step = Math.max(1, Math.ceil((target - prev) * 0.28));
        return Math.min(target, prev + step);
      });
    }, 35);
    return () => clearInterval(id);
  }, [domReady, fontsReady, appReady, timedOut]);

  useEffect(() => {
    if (progress >= 100 && !exiting) {
      const t1 = setTimeout(() => setExiting(true), 160);
      const t2 = setTimeout(() => onDone && onDone(), 720);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [progress, exiting, onDone]);

  const stepIndex = progress < 35 ? 0 : progress < 68 ? 1 : progress < 98 ? 2 : 3;

  return (
    <div className={`preloader-curtain ${exiting ? 'exiting' : ''}`} role="status" aria-label="Loading HEART">
      <div className="preloader-orb preloader-orb-1" />
      <div className="preloader-orb preloader-orb-2" />

      <div className="preloader-core">
        <div className="preloader-rings">
          <span className="pulse-ring ring-1" />
          <span className="pulse-ring ring-2" />
          <span className="pulse-ring ring-3" />
          <div className="preloader-heart-badge">
            <Heart size={38} fill="currentColor" strokeWidth={1.6} />
          </div>
        </div>

        <div className="preloader-wordmark">
          {'HEART'.split('').map((ch, idx) => (
            <span key={ch} style={{ animationDelay: `${idx * 70}ms` }}>{ch}</span>
          ))}
        </div>
        <div style={{ fontFamily: 'var(--serif)', fontSize: '1.08rem', color: 'var(--text-muted)', marginTop: -8 }}>
          Every Moment Matters.
        </div>

        <div className="preloader-status">{STATUS_STEPS[stepIndex]}</div>

        <div className="preloader-bar-wrap">
          <div className="preloader-bar-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="preloader-pct">{progress}%</div>
      </div>
    </div>
  );
}
