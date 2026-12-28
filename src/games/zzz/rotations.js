// What each agent does in about 40 seconds, one Stun included. Written by hand for
// this planner from the skill texts, as a plausible round and not the best one.
//   Key: [role, hits, more?]
// "dps" stays on the field. The others come in for a short time.
// A hit is an ability's name without "Basic Attack" and the like, `:0,2` picks
// single hits of it and `*3` repeats it. Everyone also gets a Chain Attack, an
// Ultimate, a Dodge Counter, a Quick Assist and an Assist Follow-Up from formulas.js.
// `more` picks between several of those, such as { chain: "LunaluxSnare*2" }, and
// `conds` sets situational effects that aren't simply on, where null leaves one off.
export const ROTATIONS = {
  Alice: ["dps", "CelestialOverture:0,1,2,3,4*3 StarshineWaltz:2*2 AuroraThrustNorthernCross AuroraThrustSouthernCross", { conds: { physical_anomaly_inflicted: null } }],
  Anby: ["off", "TurboVolt:0,1,2 Thunderbolt LightningBolt"],
  Anton: ["dps", "SmashTheHorizonBro EnthusiasticDrillsBurstMode*3 ExplosiveDrillBurstMode*3", { counter: "OverloadDrillBurstMode", quick: "ProtectiveDrillBurstMode" }],
  Aria: ["dps", "SweetMelody*3 PerfectPitch:4*4 FallIntoDelusion InstantlyHooked"],
  AstraYao: ["off", "Capriccio:0,1,3 Chord*3"],
  Banyue: ["dps", "ToweringPeaks*2 EarthShaker*2 MountainTremorWrath*2 OnesPath*2 LionsRoarWrath*2 CrushingPeaks*2 TopplingMountain*2", { follow: "LoftyAscent" }],
  Ben: ["off", "DebtReconciliation CashflowCounter:2,3"],
  Billy: ["dps", "FullFirepower:2,3,4*6 ClearanceTime*2"],
  Burnice: ["off", "DirectFlameBlend MixedFlameBlend IntenseHeatStirringMethodDoubleShot core_afterburn_dmg*16 core_afterburn_anomBuildup*16"],
  Caesar: ["off", "RampagingSlash:0,1,2 ParryCounter:1,2 OverpoweredShieldBash:1"],
  Cissia: ["dps", "TongueFlick*4 SerpentsKiss*3 VenomousBite*2 CorrodeBone*8 CorrodeBoneCore*8"],
  Claret: ["dps", "BloodbloomOathSecretForgingTechniques BloodbloomOathStarforging*3 BloodbloomOathCleavingGoldAndIron*3 BloodbloomOathBloodBurialAssault BloodbloomOathSubduingAxe*3", { counter: "BloodbloomOathReturningEdge", quick: "BloodbloomOathReturnOfTheDireMoon", follow: "BloodbloomOathPureforgedEdge" }],
  Corin: ["dps", "Wipeout*3 SkirtAlert*2"],
  Dialyn: ["off", "HappyToBeOfService Rock Scissors Paper RockPaperScissors GetLost", { conds: { atk_sheerForce: 3000 } }],
  Ellen: ["dps", "ArcticAmbush:2*2 FlashFreezeTrimming*4 GlacialBladeWave*3 IcyBlade:1*4 TailSwipe Sharknami*2"],
  Evelyn: ["dps", "RazorWire*2 GarroteFirstForm*4 GarroteSecondForm*4 BindingSunderFinalForm*2", { chain: "LunaluxSnare*2", ult: "LunaluxGarroteShadow" }],
  Grace: ["dps", "HighPressureSpike:0,1,2,3*3 SuperchargedObstructionRemoval*2 ObstructionRemoval*4 ObstructionRemovalCycle", { abloom: { abloom: 2 } }],
  Harumasa: ["dps", "CloudPiercer*2 FallingFeather*3 HitenNoTsuruSlash*4 ChasingThunder*8 HaOtoNoYa*6 NowhereToRun NowhereToRunPatrol ZanshinScatteredBlossoms", { ult: "Zanshin" }],
  Hugo: ["dps", "DarkAbyssQuartet:0,1,2,3,5*2 DarkAbyssConcerto:0,2*3 SoulHunterPunishment*2", { conds: { stun_left: 5, normal_enemy: null } }],
  Jane: ["dps", "DancingBlades*4 SalchowJump*2 AerialSweepOnslaught*2", { counter: "SwiftShadowDance", quick: "LutzJump" }],
  JuFufu: ["off", "TigerSevenFormsFlamingClaw HuWei*6 TigerSevenFormsAltMountainDescendingSavageTiger SuppressingTigerCauldron", { chain: "TigerCauldronCollapse" }],
  Kafka: ["dps", "Torture*3 DiscordantEcho NocturneHuntDelirium*2 NocturneHuntRecitative:0*4 NocturneHuntRecitative:1 NocturneHuntAria:0*2 NocturneHuntAria:1 LightningSurgeCore*4 LightningSurgeTortureCore*3 LightningSurgeRecitativeCore*4 LightningSurgeChainCore PolarityEchoCore PolarityUltimateCore"],
  Koleda: ["off", "SmashNBash:0,1,4,5 BoilingFurnace:0,1"],
  Lighter: ["off", "LFormThunderingFist:0,1,2,12,13,14,15 VFormSunriseUppercutFullDistance"],
  Lucia: ["off", "OrbitalCombo:0,1,2,3,5 SymphonyOfTheReaperDaybreak"],
  Lucy: ["off", "LadysBat:0,1,2 GuardBoarsToArms*4 GuardBoarsSpinningSwing*2 HomeRun:0"],
  Lycaon: ["off", "MoonHunter:1,3,5,7,10 ThrillOfTheHunt:2"],
  Manato: ["dps", "BlazingWindMistySlash*6 ReturnToAshesFall*3 ReturnToAshes:1"],
  Miyabi: ["dps", "Kazahana*4 Shimotsuki:2*3 Hisetsu:0,1*3 core_frostburnBreak_dmg*2"],
  NangongYu: ["off", "ShootingStarStep AdorableExplosiveImpact:0,1,2*2 TheUnbearableWeightOfLove"],
  Nekomata: ["dps", "KittySlash*6 CrimsonBlade*3 SuperSurpriseAttack*2", { counter: "PhantomClaws" }],
  Nicole: ["off", "DoAsIPlease StuffedSugarcoatedBullet:0,1"],
  Norma: ["off", "EngineeringInsurance HatTrick EnNahBarrage:0,1,2 TargetPractice*4 ExplosiveExperiment*2"],
  OrphieMagus: ["dps", "HighPressureFlamethrower*2 CorrosiveFlash*6 WatchYourStep CrimsonVortex HeatCharge*2 FieryEruption*2"],
  PanYinhu: ["off", "UnyieldingStrikes TouchOfDeath MountainousPulseStrike"],
  Phoenix: ["dps", "SeverLife*3 PurifyingFlame*3 Meltdown*2 BlazingSlash DazzlingFlare FallingSun SoulSearchingBlaze core_dmg", { abloom: { basicAbloom: 3, ultAbloom: 1 } }],
  Piper: ["dps", "LoadUpAndRollOut*2 TireSpin*2 EngineSpin*4 ReallyHeavy*2"],
  Promeia: ["dps", "SweepingEdge:0,1,2,3,4*3 ExecutionGlacialDeath ExecutionDescendingFrost ExecutionLayeredFrost*2 ExecutionMercilessJudgment*3"],
  Pulchra: ["off", "SwiftStrike LeapingStrike RendingClawNightmareShadow*6 RendingClawFlashstep"],
  Pyrois: ["dps", "Emberglow*2 CelestialLight*3 SunsHalo*2 AssaultDirective*5 EternalImprisonmentCore TotalAnnihilation", { ult: "EternalImprisonment" }],
  Qingyi: ["off", "Penultimate:0,2,3,5 EnchantedMoonlitBlossoms MoonlitBegonia"],
  Remielle: ["off", "Leap OdeToDawn OdeToDawnRadiantTurn*4 FleetingGrace FlowerFeatherDance", { follow: "AwakeningGlimmer" }],
  Rina: ["off", "WhackTheDimwit DimwitDisappearingTrick MorningCleanup MidnightCleanup"],
  Robin: ["off", "GentleNotes AllVoicesSingWithMe SongsInHarmony*3 SeismicChorus MomentOfStarglow"],
  Roxy: ["off", "DoStayAWhile DontCatchAChill KindlyRestInPeace ForgiveMeForNotSeeingYouOff EyeOfTheStorm:0*6"],
  Seed: ["dps", "ChrysanthemumWheelDance*2 FallingPetalsSlaughter*2 FallingPetalsDownfallFirstForm FallingPetalsDownfallSecondForm*3 RainingIronPetals*2"],
  Seth: ["off", "LightningStrikeElectrified ThunderShieldRushHighVoltage:1"],
  Severian: ["dps", "SwiftEdge:0,1,2,3*3 RagingWhirlwind*4 AzureWindsShadowhunt*2 SwiftwindRupture*2"],
  Sigrid: ["dps", "FrostTippedSpear*3 ConvergingSpear1stStage*2 ConvergingSpear2ndStage*2 ConvergingSpear3rdStage*3 ScatteredJade ShatteredJade"],
  Soldier0Anby: ["dps", "PenetratingShock*3 AzureFlash*9 ThunderSmite*3 AzureFlashBoundary*3 SunderingBolt*3"],
  Soldier11: ["dps", "FireSuppression:0,1,2,3,4*5 FerventFire*2"],
  Soukaku: ["off", "MakingRiceCakesFrostedBanner FanningMosquitoes*2 Rally:1,2"],
  StarlightBilly: ["dps", "KnightsTechnique*3 DriveSuppression*3 CoolWheelie*3 HighTractionWheels RockingFootwork FullThrottleStarlight", { counter: "DuelKing" }],
  Sunbringer: ["dps", "Thornbreak:0,1,2,3 Thornbreak:3 Thornbreak:4*9 Flagbearer:0,1,2,3 Flagbearer:3 FlagbearerGatheringBlades*2 NightburnDawnrise NightburnDawnriseModified KindledLightFadingDarknessModified*2 NightburnEternalDarknesssDemise*2 KindledLightTorchOfEternalDay ThisWishShallReshapeTheWorld"],
  Sunna: ["off", "MischiefMeteorHammer BubblegumBarrage:0 SpecialPhotographyTechnique:0 NaughtyCatSpotted*3"],
  Trigger: ["off", "SilencedShot:0*4 SilencedShot:2 HarmonizingShot*8 HarmonizingShotTartarus*4 FlashBurial"],
  Velina: ["dps", "DancingFans*2 WindShearPurifyingRise WindShearTripleDeathblow WindShearEyeOfTheStorm SweepingCyclone:0*2 CondensedCyclone*2"],
  Vivian: ["off", "FeatheredStrike NoblewomanWaltz*2 FlutteringFrockSuspension Featherbloom*4 VioletRequiem core_prophecy_dmg*8", { abloom: { abloom: 4 } }],
  Yanagi: ["dps", "StanceJougen*2 StanceKagen*2 GekkaRuten*2", { conds: { kagen: null, polarityDisorder: null } }],
  YeShunguang: ["dps", "Swiftedge GaleSuppression*2 EnlightenedMindSplittingCurrents*2 EnlightenedMindSkywardAscent EnlightenedMindSunderlight*2 EnlightenedMindSunderlightAnnihilation:0*2 EnlightenedMindSunderlightMaximum*2 EnlightenedMindSoaringLight EnlightenedMindReturnToDust CleavingHeavens",
    { chain: "EnlightenedMindLureThunder", ult: "ChasingStorms", quick: "EnlightenedMindTacticalSupport", follow: "EnlightenedMindUnification" }],
  Yidhari: ["dps", "CrushingStrike:0,2,3 FrostbiteEmbrace:2,3*4 FrostCoil GlacialCrush*3", { conds: { missingHp: 25 } }],
  Yixuan: ["dps", "CirrusStrike*2 InkVeilCloudCoalescence AuricArray QingmingEruption InkManifestation:0,1 CloudShaper*2 AshenInkBecomesShadows*2 EndlessTalismanSuppression", { ult: "QingmingSkyshade" }],
  Yuzuha: ["off", "TanukiClaws HardCandyShot*3 SugarburstSparkles*25 SugarburstSparklesMax*4 TanukiHelper:1*6 CavityAlert", { follow: "StuffedHardCandyShot" }],
  Zhao: ["off", "GlacialJudgment FinalVerdict FrostflowTundra BurstOfFrost"],
  ZhuYuan: ["dps", "DontMove*2 PleaseDoNotResist:3,4,5*5 FullBarrage*2"],
};
/**
 * Abloom and Luminize of agents whose kit is this planner's own: what they add, given
 * the final stats of the agent and how many anomalies a rotation has. `share` is a part
 * of the original anomaly by attribute, `luminize` is damage of the agent's own, `fixed` a multiplier of its own, `times` how often.
 */
export const ABLOOM = {
  Aria: ({ initial }) => [{ share: scale({ Ether: 0.275, Electric: 0.143, Fire: 0.357, Physical: 0.025, Ice: 0.036, Wind: 0.014 }, initial.anomMas / 10), times: 4 }],
  NangongYu: () => [{ share: scale({ Ether: 7.2, Electric: 3.6, Fire: 9, Physical: 0.63, Ice: 0.9, Wind: 0.36 }, 1.5), times: 1 }],
  Promeia: ({ mindscape }) => [{ fixed: 6.35 + (mindscape >= 2 ? 1.2 : 0), times: 3 }],
  // Fleeting Grace, Flower & Feather Dance, and half an Ultimate, for each stored Voidflare.
  Remielle: ({ stats, procs }) => [{ luminize: true, fixed: 3.1 + 3.2 + 3.255 / 2 + stats.anomProf * 0.002 * 2.5, times: Math.min(3, procs) }],
  Velina: () => [{ fixed: 1.45, times: 2, only: "Wind" }, { fixed: 2.55, times: 1, only: "Wind" }, { fixed: 6.8, times: 1, only: "Wind" }],
};
const scale = (o, n) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * n]));
/** Situational effects that aren't on in a usual fight with one boss. */
export const OFF = new Set(["enemyHpBelowHalf", "targetHpBelow50", "hpBelow50", "enemyHpGE75", "enemy_shielded", "hit_behind", "when_attacked", "directStrikeDisplay", "abloom", "basicAbloom", "ultAbloom", "m4Abloom",
  "boolConditional", "listConditional", "numConditional", "wearerShielded", "shielded"]);
/** Effects for agents who aren't on the field, and the ones for the agent who is. */
export const OFF_FIELD = new Set(["offField", "while_off_field"]), ON_FIELD = new Set(["active_char"]);
/** Agents who open an Ether Veil, and the ones whose attacks count as Aftershocks. */
const VEIL = ["Aria", "Cissia", "Lucia", "NangongYu", "Sunna", "YeShunguang", "Yidhari", "Zhao"], AFTERSHOCK = ["JuFufu", "Lucia", "OrphieMagus", "Pulchra", "Robin", "Soldier0Anby", "Trigger", "Yuzuha"];
/** W-Engine effects that only some agents can set off: { W-Engine: { effect: an element, agents, or both } }. */
export const NEEDS = {
  AngelInTheShell: { onFieldOrSpecialUsed: ["ether"] }, BellicoseBlaze: { fire_aftershocks: ["fire", AFTERSHOCK] }, BoxCutter: { launchedAftershock: [AFTERSHOCK] }, ChiefSidekick: { fireExSpecialUsed: ["fire"] },
  CloudcleaveRadiance: { activatesEtherVeil: [VEIL] }, CrimsonMoonCasket: { windExSpecialUsed: ["wind"] }, DeepSeaVisitor: { iceDashAtkHit: ["ice"] }, DreamlitHearth: { etherVeilActive: [VEIL] }, FlightOfFancy: { etherDmg: ["ether"] },
  FrostfallSickle: { specialUsed: ["ice"] }, HalfSugarBunny: { activateExtendEtherVeil: [VEIL] }, JoyauDore: { windExSpecialUsed: ["wind"] }, Metanukimorphosis: { physical_exSpecial_ult: ["physical"], aftershock: [AFTERSHOCK] },
  MyriadEclipse: { deathSentence: ["ice"] }, NeonFantasies: { ether_exSpecial_basic: ["ether"] }, OdeOfResurrectedWings: { refringeTriggered: [["Remielle"]] }, RiotSuppressorMarkVI: { charge: ["ether"] }, RoaringFurnace: { chainOrUlt: ["fire"] },
  RequiemAraneae: { exSpecialStacks: ["electric"] }, IridescentStarsong: { aftershocks: [AFTERSHOCK] },
  SolExuvia: { eclipse: [["Pyrois"]] }, SpectralGaze: { hit_aftershock_electric: ["electric", AFTERSHOCK], spiritLock: ["electric", AFTERSHOCK] }, TheVault: { ether_hit: ["ether"] }, Thoughtbop: { physExSpecialUsed: ["physical"] }, YesterdayCalls: { physExSpecialUsed: ["physical"] },
};
