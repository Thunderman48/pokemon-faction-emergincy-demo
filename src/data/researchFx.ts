// Research numbers (wiki/Research-and-Upgrades.md, effects as written there). TEMPORARY costs and times.
// Plain flat numbers cost Stones; ability-type passives and pick-one choices cost Mega Stones (wiki).
import type { Cost3 } from './economy';

export type ResearchId = string;
export interface ResearchDef {
  line: string;
  cost: Cost3;
  time: number;
  tier?: number;
  /** Must be done first. */
  needs?: ResearchId[];
  /** Taking one locks out the other. */
  excludes?: ResearchId;
  v: number;
}
const S = (n: number): Cost3 => [0, n, 0];
const M = (s: number, m: number): Cost3 => [0, s, m];

export const RESEARCH: Record<ResearchId, ResearchDef> = {
  // general tree: economy
  biggerBaskets: { line: 'economy', cost: S(100), time: 30, v: 0.2 },
  trailPaths: { line: 'economy', cost: S(90), time: 28, v: 0.15 },
  quickConstruction: { line: 'economy', cost: S(90), time: 28, v: 0.2 },
  orchardCare: { line: 'economy', cost: S(110), time: 30, v: 0.4 },
  lighterUpkeep: { line: 'economy', cost: S(140), time: 35, tier: 2, v: 0.2 },
  prospecting: { line: 'economy', cost: M(0, 40), time: 25, v: 1 },
  betterConverter: { line: 'economy', cost: M(50, 60), time: 35, tier: 4, v: 1 },
  deepMining: { line: 'economy', cost: M(50, 60), time: 35, tier: 2, excludes: 'stoneStockpile', v: 0.1 },
  stoneStockpile: { line: 'economy', cost: M(50, 60), time: 35, tier: 2, excludes: 'deepMining', v: 0.1 },
  // buildings
  shelter: { line: 'defense', cost: S(60), time: 20, v: 1 },
  shelterDrills: { line: 'defense', cost: S(80), time: 25, needs: ['shelter'], v: 1 },
  reinforcedWalls: { line: 'defense', cost: S(120), time: 32, v: 0.15 },
  longRangeTowers: { line: 'defense', cost: S(110), time: 30, v: 1 },
  backupRepair: { line: 'defense', cost: M(60, 60), time: 35, tier: 2, v: 0.5 },
  lookoutTraining: { line: 'defense', cost: M(0, 50), time: 30, v: 1 },
  fortifiedPoints: { line: 'defense', cost: M(50, 60), time: 35, v: 0.5 },
  thickWalls: { line: 'defense', cost: M(80, 60), time: 35, tier: 2, excludes: 'fastRepairs', v: 0.15 },
  fastRepairs: { line: 'defense', cost: M(80, 60), time: 35, tier: 2, excludes: 'thickWalls', needs: ['backupRepair'], v: 0.75 },
  // army-wide
  rapidReinforcement: { line: 'war', cost: S(100), time: 28, v: 0.5 },
  basicDrills: { line: 'war', cost: S(120), time: 32, v: 0.05 },
  fieldHospital: { line: 'war', cost: M(50, 70), time: 38, tier: 2, v: 0.01 },
  homeGround: { line: 'war', cost: M(50, 60), time: 35, tier: 2, v: 0.12 },
  veteranSquads: { line: 'war', cost: M(50, 80), time: 40, tier: 2, v: 0.05 },
  quickRecruitment: { line: 'war', cost: M(60, 60), time: 35, tier: 2, excludes: 'cheaperReinforcing', v: 0.1 },
  cheaperReinforcing: { line: 'war', cost: M(60, 60), time: 35, tier: 2, excludes: 'quickRecruitment', v: 0.15 },
  // class lines: two cheap ones, a pick-one, a final one
  workGloves: { line: 'clsWorker', cost: S(80), time: 25, v: 0.1 },
  buildersKnowHow: { line: 'clsWorker', cost: S(80), time: 25, v: 0.15 },
  thickCoat: { line: 'clsWorker', cost: M(0, 40), time: 30, needs: ['workGloves', 'buildersKnowHow'], excludes: 'fastHands', v: 0.2 },
  fastHands: { line: 'clsWorker', cost: M(0, 40), time: 30, needs: ['workGloves', 'buildersKnowHow'], excludes: 'thickCoat', v: 0.1 },
  masterCraft: { line: 'clsWorker', cost: S(180), time: 40, needs: ['thickCoat|fastHands'], v: 0.1 },
  enduranceTraining: { line: 'clsTank', cost: S(100), time: 28, v: 0.1 },
  guardDrills: { line: 'clsTank', cost: S(100), time: 28, v: 5 },
  thickHide: { line: 'clsTank', cost: M(0, 60), time: 35, needs: ['enduranceTraining', 'guardDrills'], excludes: 'regenDiet', v: 5 },
  regenDiet: { line: 'clsTank', cost: M(0, 60), time: 35, needs: ['enduranceTraining', 'guardDrills'], excludes: 'thickHide', v: 1 },
  heavyFrame: { line: 'clsTank', cost: S(220), time: 45, needs: ['thickHide|regenDiet'], v: 0.1 },
  strengthTraining: { line: 'clsBruiser', cost: S(100), time: 28, v: 5 },
  combatDrills: { line: 'clsBruiser', cost: S(100), time: 28, v: 0.05 },
  lifeStealStyle: { line: 'clsBruiser', cost: M(0, 60), time: 35, needs: ['strengthTraining', 'combatDrills'], excludes: 'ironSkin', v: 0.1 },
  ironSkin: { line: 'clsBruiser', cost: M(0, 60), time: 35, needs: ['strengthTraining', 'combatDrills'], excludes: 'lifeStealStyle', v: 2 },
  championTraining: { line: 'clsBruiser', cost: S(220), time: 45, needs: ['lifeStealStyle|ironSkin'], v: 0.1 },
  aimTraining: { line: 'clsRanged', cost: S(100), time: 28, v: 5 },
  longShot: { line: 'clsRanged', cost: S(120), time: 28, v: 0.1 },
  steadyAim: { line: 'clsRanged', cost: M(0, 60), time: 35, needs: ['aimTraining', 'longShot'], excludes: 'glassCannon', v: 0.1 },
  glassCannon: { line: 'clsRanged', cost: M(0, 60), time: 35, needs: ['aimTraining', 'longShot'], excludes: 'steadyAim', v: 10 },
  sharpshooter: { line: 'clsRanged', cost: S(220), time: 45, needs: ['steadyAim|glassCannon'], v: 5 },
  firstAidTraining: { line: 'clsSupporter', cost: S(100), time: 28, v: 0.1 },
  wideCare: { line: 'clsSupporter', cost: S(100), time: 28, v: 0.15 },
  longBuffs: { line: 'clsSupporter', cost: M(0, 60), time: 35, needs: ['firstAidTraining', 'wideCare'], excludes: 'strongHeals', v: 0.2 },
  strongHeals: { line: 'clsSupporter', cost: M(0, 60), time: 35, needs: ['firstAidTraining', 'wideCare'], excludes: 'longBuffs', v: 0.1 },
  guardianSpirit: { line: 'clsSupporter', cost: S(220), time: 45, needs: ['longBuffs|strongHeals'], v: 0.1 },
  runningTraining: { line: 'clsAssassin', cost: S(100), time: 28, v: 0.1 },
  sharpClaws: { line: 'clsAssassin', cost: S(100), time: 28, v: 5 },
  lightweight: { line: 'clsAssassin', cost: M(0, 60), time: 35, needs: ['runningTraining', 'sharpClaws'], excludes: 'toughFur', v: 0.1 },
  toughFur: { line: 'clsAssassin', cost: M(0, 60), time: 35, needs: ['runningTraining', 'sharpClaws'], excludes: 'lightweight', v: 0.1 },
  finishingFocus: { line: 'clsAssassin', cost: S(220), time: 45, needs: ['lightweight|toughFur'], v: 5 },
};

/** Skill unlocks (wiki: skill 2 and 3 need research; where, it doesn't say: one per party Pokémon at the Lab, like
 *  StarCraft's per-unit ability upgrades). Id: `skill2:<first form>` / `skill3:<first form>`. */
export const SKILL_RESEARCH = {
  fighter2: { cost: [0, 60, 25] as Cost3, time: 28 },
  fighter3: { cost: [0, 100, 70] as Cost3, time: 42 },
  worker2: { cost: [0, 60, 0] as Cost3, time: 22 },
  worker3: { cost: [0, 100, 30] as Cost3, time: 32 },
};
/** Veteran Squads: kills (enemy members) for each rank, and the most ranks. */
export const VETERAN = { kills: 8, ranks: 3 };
