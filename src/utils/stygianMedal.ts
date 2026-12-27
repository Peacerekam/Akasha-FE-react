// Stygian Onslaught medals: 1-6 = difficulty, 7 = Dire (6) in 180s or less

export const FAST_DIRE_TIME = 180; // seconds

export const getStygianMedal = (difficulty: number, totalTime?: number) =>
  difficulty === 6 && totalTime !== undefined && totalTime <= FAST_DIRE_TIME ? 7 : difficulty;
