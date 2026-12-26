// The computer player's numbers, per difficulty (Easy, Normal, Hard). It plays by the same rules as a player: no extra
// resources, and it only knows what its own fog of war has shown. TEMPORARY numbers for playtests.
export interface AiLevel {
  /** Game seconds between two thoughts (its APM), and how long a wave waits at least before the next. */
  thinkSec: number;
  waveGap: number;
  /** Worker squads it wants per Command Center, and at most. */
  workersPerBase: number;
  workersMax: number;
  /** The army's worth in Berries before a first small raid, before the first big attack, and how much more for each later one. */
  raid: number;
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
  { thinkSec: 2.5, waveGap: 150, workersPerBase: 10, workersMax: 14, raid: 1500, firstWave: 1900, waveGrowth: 400, expandAt: 99999, maxTier: 3, research: 6, tierDelay: 200, trainers: 1, retreat: 0.35, usesUltimates: false },
  { thinkSec: 1.2, waveGap: 90, workersPerBase: 17, workersMax: 36, raid: 3400, firstWave: 4400, waveGrowth: 1000, expandAt: 270, maxTier: 5, research: 22, tierDelay: 60, trainers: 2, retreat: 0.7, usesUltimates: true },
  { thinkSec: 0.5, waveGap: 70, workersPerBase: 18, workersMax: 44, raid: 3600, firstWave: 4400, waveGrowth: 900, expandAt: 230, maxTier: 5, research: 26, tierDelay: 40, trainers: 3, retreat: 0.7, usesUltimates: true },
];
/** What it researches, in order (skills of the Pokémon it has come first). */
export const AI_RESEARCH = ['biggerBaskets', 'basicDrills', 'workGloves', 'lighterUpkeep', 'strengthTraining', 'aimTraining', 'enduranceTraining', 'combatDrills', 'longShot', 'fieldHospital', 'guardDrills', 'lifeStealStyle', 'steadyAim', 'thickHide', 'championTraining', 'veteranSquads', 'firstAidTraining', 'sharpshooter', 'heavyFrame', 'reinforcedWalls', 'quickRecruitment', 'sharpClaws', 'runningTraining', 'toughFur', 'finishingFocus'];
