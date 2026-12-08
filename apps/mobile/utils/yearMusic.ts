export type MusicStatus = { isLoaded: boolean; playing: boolean; didJustFinish: boolean };

export type MusicPlayer = {
  loop: boolean;
  volume: number;
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => Promise<void>;
  remove: () => void;
  onStatus: (listener: (status: MusicStatus) => void) => void;
};

export type MusicAudio<Id extends string> = {
  load: () => Promise<void>;
  activate: () => Promise<void>;
  create: (id: Id) => MusicPlayer;
  release: () => Promise<void>;
};

export const MUSIC_VOLUME = 0.45;

export const createYearMusic = <Id extends string>(audio: MusicAudio<Id>, ids: readonly Id[]) => {
  let players: Promise<Map<Id, MusicPlayer>> | null = null;
  let want: Id | null = null;
  let last: Id | null = null;
  let turn = 0;
  let active: Promise<void> | null = null;

  const load = async () => {
    await audio.load();
    const all = new Map<Id, MusicPlayer>();
    for (const id of ids) {
      const player = audio.create(id);
      player.loop = true;
      player.volume = MUSIC_VOLUME;
      player.onStatus((status) => {
        if (want !== id || !status.isLoaded) return;
        if (status.didJustFinish) {
          void player.seekTo(0).then(() => {
            if (want === id) player.play();
          });
          return;
        }
        if (!status.playing) player.play();
      });
      all.set(id, player);
    }
    return all;
  };

  const show = async (card: Id | null) => {
    turn += 1;
    const mine = turn;
    want = card;
    if (card === null) {
      const loaded = players === null ? null : await players;
      if (mine !== turn || !loaded) return;
      for (const player of loaded.values()) player.pause();
      return;
    }
    players ??= load();
    active ??= audio.activate();
    const [all] = await Promise.all([players, active]);
    if (mine !== turn) return;
    for (const [id, player] of all) if (id !== card) player.pause();
    const player = all.get(card);
    if (!player) return;
    if (last !== card) {
      last = card;
      await player.seekTo(0);
      if (mine !== turn) return;
    }
    player.play();
  };

  const preload = async () => {
    players ??= load();
    await players;
  };

  const dispose = async () => {
    turn += 1;
    want = null;
    const loaded = players === null ? null : await players;
    players = null;
    const wasActive = active !== null;
    active = null;
    if (!loaded) return;
    for (const player of loaded.values()) player.remove();
    if (wasActive) await audio.release();
  };

  return { preload, show, dispose };
};
