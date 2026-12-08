import type { YearCardId } from '@ut-dining/core/year-in-food';
import { requireOptionalNativeModule } from 'expo';
import type { AudioPlayer } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { log } from '~/utils/log';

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

export const useYearMusic = (card: YearCardId, playing: boolean) => {
  const players = useRef(new Map<YearCardId, AudioPlayer>());
  const lastCard = useRef<YearCardId | null>(null);

  useEffect(() => {
    if (!playing) {
      for (const player of players.current.values()) player.pause();
      return;
    }
    let cancelled = false;
    const start = async () => {
      const audio = await import('expo-audio');
      if (cancelled) return;
      await audio.setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' });
      await audio.setIsAudioActiveAsync(true);
      if (cancelled) return;
      for (const [id, player] of players.current) if (id !== card) player.pause();
      const existing = players.current.get(card);
      const player = existing ?? audio.createAudioPlayer(TRACKS[card]);
      if (!existing) {
        player.loop = true;
        players.current.set(card, player);
      }
      if (existing && lastCard.current !== card) await player.seekTo(0);
      lastCard.current = card;
      if (!cancelled) player.play();
    };
    start().catch((error: unknown) => log.error('year music failed', error, { card }));
    return () => {
      cancelled = true;
    };
  }, [card, playing]);

  useEffect(() => {
    const all = players.current;
    return () => {
      for (const player of all.values()) player.remove();
      all.clear();
      if (yearMusicAvailable())
        void import('expo-audio').then((audio) => audio.setIsAudioActiveAsync(false));
    };
  }, []);
};
