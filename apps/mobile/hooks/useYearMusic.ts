import type { YearCardId } from '@ut-dining/core/year-in-food';
import { requireOptionalNativeModule } from 'expo';
import { useEffect, useRef } from 'react';
import { log } from '~/utils/log';
import { createYearMusic, type MusicAudio } from '~/utils/yearMusic';

const TRACKS: Record<YearCardId, number> = {
  dishes: require('~/assets/year-in-food/dishes.m4a'),
  guess: require('~/assets/year-in-food/guess.m4a'),
  'rush-hour': require('~/assets/year-in-food/rush-hour.m4a'),
  'late-night': require('~/assets/year-in-food/late-night.m4a'),
  'halal-chicken': require('~/assets/year-in-food/halal-chicken.m4a'),
  'mardi-gras': require('~/assets/year-in-food/mardi-gras.m4a'),
  'one-night': require('~/assets/year-in-food/one-night.m4a'),
  chicken: require('~/assets/year-in-food/chicken.m4a'),
  weekends: require('~/assets/year-in-food/weekends.m4a'),
  restaurants: require('~/assets/year-in-food/restaurants.m4a'),
  'your-year': require('~/assets/year-in-food/your-year.m4a'),
  summary: require('~/assets/year-in-food/summary.m4a'),
};

export const yearMusicAvailable = () => requireOptionalNativeModule('ExpoAudio') !== null;

const CARDS = Object.keys(TRACKS) as YearCardId[];

const expoAudio = (): MusicAudio<YearCardId> => {
  let module: typeof import('expo-audio') | null = null;
  return {
    load: async () => {
      module = await import('expo-audio');
    },
    activate: async () => {
      const audio = module ?? (await import('expo-audio'));
      await audio.setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' });
      await audio.setIsAudioActiveAsync(true);
    },
    create: (id) => {
      if (!module) throw new Error('expo-audio is not loaded');
      const player = module.createAudioPlayer(TRACKS[id], { keepAudioSessionActive: true });
      return {
        get loop() {
          return player.loop;
        },
        set loop(value) {
          player.loop = value;
        },
        get volume() {
          return player.volume;
        },
        set volume(value) {
          player.volume = value;
        },
        play: () => player.play(),
        pause: () => player.pause(),
        seekTo: (seconds) => player.seekTo(seconds),
        remove: () => player.remove(),
        onStatus: (listener) => {
          player.addListener('playbackStatusUpdate', listener);
        },
      };
    },
    release: async () => {
      await module?.setIsAudioActiveAsync(false);
    },
  };
};

export const useYearMusic = (card: YearCardId, playing: boolean, available: boolean) => {
  const music = useRef<ReturnType<typeof createYearMusic<YearCardId>> | null>(null);

  useEffect(() => {
    if (!available) return;
    music.current ??= createYearMusic(expoAudio(), CARDS);
    music.current
      .preload()
      .catch((error: unknown) => log.error('year music preload failed', error));
  }, [available]);

  useEffect(() => {
    if (!available) return;
    music.current ??= createYearMusic(expoAudio(), CARDS);
    music.current
      .show(playing ? card : null)
      .catch((error: unknown) => log.error('year music failed', error, { card }));
  }, [card, playing, available]);

  useEffect(
    () => () => {
      void music.current?.dispose();
      music.current = null;
    },
    [],
  );
};
