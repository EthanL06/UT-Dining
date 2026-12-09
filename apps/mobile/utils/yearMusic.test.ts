import { describe, expect, it } from 'vitest';
import { createYearMusic, type MusicPlayer, type MusicStatus } from './yearMusic';

type Card = 'dishes' | 'guess' | 'rush-hour';
const CARDS: Card[] = ['dishes', 'guess', 'rush-hour'];

const fakeAudio = () => {
  const log: string[] = [];
  const listeners = new Map<Card, (status: MusicStatus) => void>();
  const audio = {
    load: async () => {
      log.push('load');
    },
    activate: async () => {
      log.push('activate');
    },
    release: async () => {
      log.push('release');
    },
    create: (id: Card): MusicPlayer => ({
      loop: false,
      volume: 1,
      play: () => log.push(`play ${id}`),
      pause: () => log.push(`pause ${id}`),
      seekTo: async () => {
        log.push(`seek ${id}`);
      },
      remove: () => log.push(`remove ${id}`),
      onStatus: (listener) => listeners.set(id, listener),
    }),
  };
  return { audio, log, listeners };
};

const played = (log: string[]) => log.filter((line) => line.startsWith('play'));

describe('createYearMusic', () => {
  it('plays each card from the start when you move through the story', async () => {
    const { audio, log } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.show('dishes');
    await music.show('guess');
    await music.show('rush-hour');
    expect(played(log)).toEqual(['play dishes', 'play guess', 'play rush-hour']);
    expect(log).toContain('seek rush-hour');
    expect(log.filter((line) => line === 'load')).toHaveLength(1);
    expect(log.filter((line) => line === 'activate')).toHaveLength(1);
  });

  it('starts the next song before pausing the last one, so the sound never drops out', async () => {
    const { audio, log } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.show('dishes');
    log.length = 0;
    await music.show('guess');
    expect(log.indexOf('play guess')).toBeLessThan(log.indexOf('pause dishes'));
  });

  it('only plays the last card when cards change quickly', async () => {
    const { audio, log } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await Promise.all([music.show('dishes'), music.show('guess'), music.show('rush-hour')]);
    expect(played(log)).toEqual(['play rush-hour']);
  });

  it('pauses and resumes the same card without restarting it', async () => {
    const { audio, log } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.show('guess');
    await music.show(null);
    await music.show('guess');
    expect(log.filter((line) => line === 'seek guess')).toHaveLength(1);
    expect(played(log)).toEqual(['play guess', 'play guess']);
  });

  it('restarts a card you come back to', async () => {
    const { audio, log } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.show('guess');
    await music.show('rush-hour');
    await music.show('guess');
    expect(log.filter((line) => line === 'seek guess')).toHaveLength(2);
  });

  it('starts a card once its song finishes loading', async () => {
    const { audio, log, listeners } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.show('rush-hour');
    listeners.get('rush-hour')?.({ isLoaded: true, playing: false, didJustFinish: false });
    listeners.get('dishes')?.({ isLoaded: true, playing: false, didJustFinish: false });
    expect(played(log)).toEqual(['play rush-hour', 'play rush-hour']);
  });

  it('starts the song over if it ever reaches the end instead of looping', async () => {
    const { audio, log, listeners } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.show('guess');
    listeners.get('guess')?.({ isLoaded: true, playing: false, didJustFinish: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(log.slice(-2)).toEqual(['seek guess', 'play guess']);
  });

  it('stays quiet after sound is turned off', async () => {
    const { audio, log, listeners } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.show('guess');
    await music.show(null);
    listeners.get('guess')?.({ isLoaded: true, playing: false, didJustFinish: false });
    expect(played(log)).toEqual(['play guess']);
  });

  it('loads every song when the story opens without touching other audio', async () => {
    const { audio, log } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.preload();
    await music.dispose();
    expect(log).not.toContain('activate');
    expect(log).not.toContain('release');
    expect(log.filter((line) => line.startsWith('remove'))).toHaveLength(3);
  });

  it('removes every song when the story closes', async () => {
    const { audio, log } = fakeAudio();
    const music = createYearMusic(audio, CARDS);
    await music.show('dishes');
    await music.dispose();
    expect(log.filter((line) => line.startsWith('remove'))).toHaveLength(3);
    expect(log.at(-1)).toBe('release');
  });
});
