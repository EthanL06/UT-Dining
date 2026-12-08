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

const VOLUME = 0.6;

type Players = Map<YearCardId, AudioPlayer>;

const loadPlayers = async (want: { current: YearCardId | null }): Promise<Players> => {
  const audio = await import('expo-audio');
  await audio.setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' });
  await audio.setIsAudioActiveAsync(true);
  const players: Players = new Map();
  for (const [id, source] of Object.entries(TRACKS) as [YearCardId, number][]) {
    const player = audio.createAudioPlayer(source);
    player.loop = true;
    player.volume = VOLUME;
    player.addListener('playbackStatusUpdate', (status) => {
      if (status.isLoaded && !status.playing && want.current === id) player.play();
    });
    players.set(id, player);
  }
  return players;
};

export const useYearMusic = (card: YearCardId, playing: boolean) => {
  const players = useRef<Promise<Players> | null>(null);
  const want = useRef<YearCardId | null>(null);
  const lastCard = useRef<YearCardId | null>(null);

  useEffect(() => {
    want.current = playing ? card : null;
    if (!playing) {
      void players.current?.then((all) => {
        for (const player of all.values()) player.pause();
      });
      return;
    }
    let cancelled = false;
    const start = async () => {
      players.current ??= loadPlayers(want);
      const all = await players.current;
      if (cancelled) return;
      for (const [id, player] of all) if (id !== card) player.pause();
      const player = all.get(card);
      if (!player) return;
      if (lastCard.current !== card) await player.seekTo(0);
      lastCard.current = card;
      if (!cancelled) player.play();
    };
    start().catch((error: unknown) => log.error('year music failed', error, { card }));
    return () => {
      cancelled = true;
    };
  }, [card, playing]);

  useEffect(
    () => () => {
      want.current = null;
      void players.current?.then((all) => {
        for (const player of all.values()) player.remove();
      });
      if (yearMusicAvailable())
        void import('expo-audio').then((audio) => audio.setIsAudioActiveAsync(false));
    },
    [],
  );
};
