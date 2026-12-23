// Passives and skill options per kit (wiki/normal/* and wiki/Heroes.md). A Pokémon uses the kit of its line's first form;
// each Eeveelution has its own (wiki: evolving replaces Eevee's whole kit). The party menu picks one option per slot.
export interface KitDef { passives: string[]; skills: string[][]; mega?: string }

export const KITS: Record<string, KitDef> = {
  bidoof: { passives: ['simple', 'moody'], skills: [['workUp'], ['rollout', 'restWorker'], ['superpower', 'cut']] },
  skwovet: { passives: ['gluttonyPick', 'cheekPouch'], skills: [['stockpile'], ['stuffCheeks', 'belch'], ['bulletSeed']] },
  aipom: { passives: ['technicianTails', 'pickupBerry'], skills: [['helpingHandWork', 'batonPass'], ['acrobatics', 'runAwaySkill'], ['fling', 'doubleHitWork']] },
  bunnelby: { passives: ['hugePower', 'pickupStone'], skills: [['flail', 'rockSmash'], ['dig'], ['earthquakeWork']] },
  tandemaus: { passives: ['technicianFamily', 'friendGuard'], skills: [['tidyUp', 'copycat'], ['followMe'], ['populationBombWork']] },
  munchlax: { passives: ['thickFat', 'gluttonyTank'], skills: [['bodySlam', 'yawn'], ['rest', 'yawn'], ['bellyDrum']] },
  wooloo: { passives: ['fluffy', 'bulletproof'], skills: [['defenseCurl'], ['guardSplit'], ['cottonGuard']] },
  teddiursa: { passives: ['guts', 'quickFeet'], skills: [['honeyLick'], ['bulkUp'], ['headlongRush']] },
  kangaskhan: { passives: ['protectiveMother'], skills: [['powerUpPunch'], ['dizzyPunch'], ['fakeOut', 'suckerPunchKang']], mega: 'parentalBond' },
  whismur: { passives: ['soundproof', 'scrappySound'], skills: [['echoedVoice', 'supersonic'], ['uproar', 'roar'], ['boomburst', 'hyperVoice']] },
  zangoose: { passives: ['immunity', 'toxicBoost'], skills: [['slash', 'crushClaw'], ['swordsDance', 'honeClaws'], ['closeCombat']] },
  happiny: { passives: ['healer', 'naturalCure'], skills: [['softBoiled', 'lifeDew'], ['wish', 'lightScreen'], ['aromatherapy']] },
  audino: { passives: ['regenerator', 'healer'], skills: [['lifeDew'], ['helpingHand', 'trickRoom'], ['mistyTerrain', 'wish']], mega: 'healer' },
  porygon: { passives: ['adaptabilityPower', 'download'], skills: [['triAttack', 'psybeam'], ['lockOn'], ['zapCannon', 'hyperBeam']] },
  castform: { passives: ['forecast'], skills: [['weatherBall', 'waterGun'], ['sunnyDay', 'rainDance'], ['snowscape', 'hurricane']] },
  zigzagoon: { passives: ['gluttonyBerry', 'quickFeet'], skills: [['quickAttackZig', 'furySwipes'], ['bellyDrumLinoone', 'sandAttack'], ['extremeSpeed', 'doubleEdge']] },
  buneary: { passives: ['cuteCharm'], skills: [['quickAttackBun'], ['drainPunch', 'bounce'], ['highJumpKick', 'closeCombatLop']], mega: 'scrappy' },
  rattata: { passives: ['guts'], skills: [['quickAttackRat', 'hyperFang'], ['thief', 'covet'], ['suckerPunch', 'superFang']] },
  eevee: { passives: ['adaptability', 'anticipation', 'runAway'], skills: [['swift', 'quickAttackEevee'], ['babyDollEyes', 'lastResort'], []] },
  sylveon: { passives: ['pixilate', 'cuteCharmWeak'], skills: [['drainingKiss', 'charm'], ['calmMind', 'ribbonLink'], ['moonblast', 'soothingAura']] },
  vaporeon: { passives: ['waterAbsorb', 'hydration'], skills: [['aquaRing', 'soak'], ['haze'], ['acidArmor']] },
  umbreon: { passives: ['synchronize', 'innerFocus'], skills: [['snarl', 'confuseRay'], ['moonlight'], ['meanLook', 'foulPlay']] },
  espeon: { passives: ['magicBounce', 'sunAndMoon'], skills: [['confusion'], ['foresight'], ['futureSight', 'psychic']] },
  jolteon: { passives: ['voltAbsorb'], skills: [['quickAttackJolt'], ['agility', 'thunderWave'], ['voltSwitch', 'discharge']] },
  glaceon: { passives: ['snowCloak'], skills: [['iceShard'], ['icyWind', 'frostBreath'], ['sheerCold', 'snowscapeGlaceon']] },
  leafeon: { passives: ['leafGuard', 'chlorophyll'], skills: [['leafBlade', 'xScissor'], ['synthesis', 'leechSeed'], ['solarBlade']] },
  flareon: { passives: ['flameBody', 'blaze'], skills: [['flamethrower', 'lavaPlume'], ['fireSpin', 'willOWisp'], ['flareBlitz']] },
  regigigas: { passives: ['slowStart'], skills: [['crushGrip', 'bodySlamGiant'], ['wideGuard'], ['gigaImpact', 'hyperBeamGiant'], ['awakening', 'giantsMakingRock', 'giantsMakingIce', 'giantsMakingSteel']] },
  arceus: { passives: ['multitype'], skills: [['judgment'], ['recover', 'extremeSpeedArceus'], ['gravity', 'perishSong'], ['roarOfTime', 'spacialRend', 'shadowForce']] },
};
export const EEVEELUTIONS = ['vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon', 'leafeon', 'glaceon', 'sylveon'];

/** Numbers of the passives (wiki kit pages; those it doesn't give are mine). */
export const PASSIVE_FX = {
  moody: { fast: 0.3, slow: 0.2, fastSec: 15, slowSec: 10 }, gluttonyPick: 0.2, cheekPouch: { less: 0.15, stamina: 8, speed: 0.6, sec: 4 },
  technicianTails: 0.15, technicianFamily: 0.1, friendGuard: { each: 0.05, most: 0.3, r: 8 }, pickupEvery: 5, pickupStones: 8,
  thickFat: 0.2, fluffy: { less: 0.25, burn: 0.25 }, bulletproof: 0.25, guts: 0.3, quickFeet: 0.3, protectiveMother: { v: 0.2, below: 0.3 },
  toxicBoost: 0.3, healerEvery: 5, naturalCure: { v: 0.01, s: 4 }, regenerator: { v: 0.03, calm: 4 }, adaptabilityPower: 0.25, download: { sec: 3, v: 0.15 },
  cuteCharm: { v: 0.2, s: 2 }, adaptability: 0.2, anticipation: { every: 15, v: 0.3 }, runAway: { below: 0.3, v: 0.3, s: 4 }, pixilateHeal: 0.3,
  waterAbsorb: 0.15, hydration: { v: 0.1, shorter: 0.3 }, magicBounceEvery: 10, sunAndMoon: 0.1, voltCharges: 3, snowCloakSec: 10, leafGuard: 0.2,
  chlorophyll: 0.01, blaze: { each: 0.1, most: 3, sec: 6 }, parentalBond: 0.25, scrappy: 0.3, afterSkill: { v: 0.35, s: 3 },
};
