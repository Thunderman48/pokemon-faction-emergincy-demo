// The computer player's numbers, per difficulty (Easy, Normal, Hard). It plays by the same rules as a player: no extra
// resources, and it only knows what its own fog of war has shown. TEMPORARY numbers for playtests.
export interface AiLevel {
  /** Game seconds between two thoughts (its APM), and how long a wave waits at least before the next. */
  thinkSec: number;
  waveGap: number;
  /** Worker squads it wants per Command Center, and at most. */
  workersPerBase: number;
  workersMax: number;
  /** The army's worth in Berries before the first attack, and how much more for every later one. */
  firstWave: number;
  waveGrowth: number;
  /** Goes for a second base, research, higher tiers, heroes. */
  expandAt: number;
  maxTier: number;
  research: number;
  /** Seconds it waits before each new tier (0: as soon as it can pay). */
  tierDelay: number;
  trainers: number;
  /** Pulls back when its fighters there are worth less than this share of the enemy's. */
  retreat: number;
  usesUltimates: boolean;
}
export const AI_LEVELS: AiLevel[] = [
  { thinkSec: 2.5, waveGap: 150, workersPerBase: 7, workersMax: 9, firstWave: 800, waveGrowth: 300, expandAt: 99999, maxTier: 3, research: 4, tierDelay: 200, trainers: 1, retreat: 0.35, usesUltimates: false },
  { thinkSec: 1.2, waveGap: 90, workersPerBase: 11, workersMax: 18, firstWave: 1300, waveGrowth: 700, expandAt: 420, maxTier: 5, research: 14, tierDelay: 60, trainers: 2, retreat: 0.5, usesUltimates: true },
  { thinkSec: 0.5, waveGap: 55, workersPerBase: 13, workersMax: 26, firstWave: 1100, waveGrowth: 700, expandAt: 300, maxTier: 5, research: 40, tierDelay: 0, trainers: 3, retreat: 0.6, usesUltimates: true },
];
/** What it researches, in order (skills of the Pokémon it has come first). */
export const AI_RESEARCH = ['biggerBaskets', 'basicDrills', 'workGloves', 'lighterUpkeep', 'strengthTraining', 'aimTraining', 'enduranceTraining', 'combatDrills', 'longShot', 'fieldHospital', 'guardDrills', 'lifeStealStyle', 'steadyAim', 'thickHide', 'championTraining', 'veteranSquads', 'firstAidTraining', 'sharpshooter', 'heavyFrame', 'reinforcedWalls', 'quickRecruitment', 'sharpClaws', 'runningTraining', 'toughFur', 'finishingFocus'];
