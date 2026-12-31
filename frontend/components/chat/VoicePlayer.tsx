'use client';

import { Pause, Play } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { duration as formatDuration } from '@/lib/format';

const bars = (seed: number) =>
  Array.from({ length: 34 }, (_, i) => 28 + Math.abs(Math.sin(seed * 1.7 + i * 1.3) * 46 + Math.sin(i * 0.6 + seed) * 26));

export default function VoicePlayer({ src, seconds, seed, own }: { src: string; seconds: number; seed: number; own: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const ratio = seconds > 0 ? Math.min(1, position / seconds) : 0;

  const toggle = async () => {
    const el = audio.current!;
    if (!el.paused) return el.pause();
    document.querySelectorAll('audio').forEach((other) => other !== el && other.pause());
    try {
      await el.play();
    } catch {
      toast.error('این صدا پخش نشد');
    }
  };

  return (
    <div className="flex w-[min(260px,58vw)] items-center gap-3 py-1">
      <audio
        ref={audio}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPosition(0)}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
      />
      <button
        onClick={toggle}
        aria-label={playing ? 'توقف' : 'پخش پیام صوتی'}
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${own ? 'bg-white/20 dark:bg-black/15' : 'bg-coral text-coral-ink'}`}
      >
        {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="relative flex h-7 items-center gap-[2px]" dir="ltr">
          {bars(seed).map((h, i) => (
            <span
              key={i}
              className={`flex-1 rounded-full bg-current ${i / 34 <= ratio && ratio > 0 ? '' : 'opacity-35'}`}
              style={{ height: `${h}%` }}
            />
          ))}
          <input
            type="range"
            min={0}
            max={seconds}
            step={0.1}
            value={position}
            aria-label="جای پخش"
            onChange={(e) => {
              const value = Number(e.target.value);
              if (audio.current) audio.current.currentTime = value;
              setPosition(value);
            }}
            className="absolute inset-0 w-full cursor-pointer opacity-0"
          />
        </div>
        <span className="text-xs opacity-75">{formatDuration(playing || position > 0 ? position : seconds)}</span>
      </div>
    </div>
  );
}
