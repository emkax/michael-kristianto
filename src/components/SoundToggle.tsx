"use client";

import { useEffect, useRef, useState } from "react";

// Quiet, slowly beating fifths. Create the audio graph only on explicit opt-in.
function createPad() {
  const context = new AudioContext();
  const level = context.createGain();
  level.gain.value = 0;
  level.connect(context.destination);
  for (const [i, frequency] of [110, 110.23, 164.81, 220, 277.18, 329.63, 493.88].entries()) {
    const oscillator = context.createOscillator();
    const amplitude = context.createGain();
    const tremolo = context.createOscillator();
    const depth = context.createGain();
    oscillator.frequency.value = frequency;
    amplitude.gain.value = .048 / (i + 1);
    tremolo.frequency.value = .049 + i * .018;
    depth.gain.value = amplitude.gain.value * .8;
    tremolo.connect(depth).connect(amplitude.gain);
    oscillator.connect(amplitude).connect(level);
    tremolo.start();
    oscillator.start();
  }
  let timeout: number;
  return {
    play(on: boolean) {
      clearTimeout(timeout);
      if (on) void context.resume();
      level.gain.setTargetAtTime(on ? .72 : 0, context.currentTime, on ? .6 : .075);
      if (!on) timeout = window.setTimeout(() => void context.suspend(), 500);
    },
    dispose() {
      clearTimeout(timeout);
      void context.close();
    },
  };
}

export function SoundToggle() {
  const pad = useRef<ReturnType<typeof createPad> | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        pad.current?.play(false);
        setOn(false);
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      pad.current?.dispose();
      pad.current = null;
    };
  }, []);
  return (
    <button type="button" className="sound" aria-label="Ambient sound" aria-pressed={on}
      title={on ? "Mute sound" : "Enable sound"}
      onClick={() => {
        pad.current ??= createPad();
        pad.current.play(!on);
        setOn(!on);
      }}>
      {[5, 12, 19, 9, 15, 6].map((h, i) => (
        <span key={h} style={{ height: h, animationDelay: `-${i * .19}s` }} />
      ))}
    </button>
  );
}
