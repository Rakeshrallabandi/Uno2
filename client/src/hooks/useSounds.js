/**
 * Sound Effects using Web Audio API
 * No external sound files required - pure synthesized sounds
 */

import { useCallback, useRef } from 'react';

export function useSounds() {
  const audioCtxRef = useRef(null);
  const enabledRef = useRef(
    localStorage.getItem('uno-sounds') !== 'false'
  );

  const getCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtxRef.current;
  }, []);

  const playTone = useCallback((frequency, duration, type = 'sine', volume = 0.3) => {
    if (!enabledRef.current) return;
    try {
      const ctx = getCtx();
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);

      gainNode.gain.setValueAtTime(volume, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + duration);
    } catch (_) {}
  }, [getCtx]);

  const sounds = {
    playCard: useCallback(() => {
      playTone(440, 0.1, 'square', 0.2);
      setTimeout(() => playTone(660, 0.08, 'square', 0.15), 60);
    }, [playTone]),

    drawCard: useCallback(() => {
      playTone(220, 0.15, 'sawtooth', 0.1);
    }, [playTone]),

    wildCard: useCallback(() => {
      [300, 400, 500, 600].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.1, 'sine', 0.2), i * 60);
      });
    }, [playTone]),

    skipCard: useCallback(() => {
      playTone(550, 0.08);
      setTimeout(() => playTone(330, 0.12), 100);
    }, [playTone]),

    reverseCard: useCallback(() => {
      playTone(400, 0.1);
      setTimeout(() => playTone(500, 0.1), 100);
      setTimeout(() => playTone(400, 0.1), 200);
    }, [playTone]),

    draw2: useCallback(() => {
      playTone(300, 0.08, 'sawtooth');
      setTimeout(() => playTone(250, 0.08, 'sawtooth'), 120);
    }, [playTone]),

    unoCall: useCallback(() => {
      [523, 659, 784].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.15, 'square', 0.25), i * 80);
      });
    }, [playTone]),

    win: useCallback(() => {
      const melody = [523, 659, 784, 1047, 784, 1047];
      melody.forEach((f, i) => {
        setTimeout(() => playTone(f, 0.2, 'sine', 0.3), i * 120);
      });
    }, [playTone]),

    error: useCallback(() => {
      playTone(150, 0.2, 'sawtooth', 0.2);
    }, [playTone]),

    join: useCallback(() => {
      playTone(440, 0.1);
      setTimeout(() => playTone(550, 0.1), 100);
    }, [playTone]),

    toggle: useCallback((val) => {
      enabledRef.current = val;
      localStorage.setItem('uno-sounds', val);
    }, []),

    isEnabled: () => enabledRef.current,
  };

  return sounds;
}
