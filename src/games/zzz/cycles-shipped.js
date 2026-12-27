// Written by tools/update-zenless-endgame.mjs from Nanoka's copy of the game's data
// (https://nanoka.cc). Don't edit by hand: corrections go in FIXES in cycles.js.
export const SHIPPED = [
 {
  "id": "shiyu-defense",
  "window": {
   "start": "2026-12-25",
   "end": "2027-01-07"
  },
  "goals": [
   8000,
   16000,
   25000
  ],
  "picks": [],
  "stages": [
   {
    "id": "room-1",
    "name": "Room 1",
    "buff": "Thunder Smite Chaos: Anomaly specialty Agents' ATK increases by 15%. When an Agent inflicts an enemy with Electric Attribute Anomaly, the whole squad's Disorder DMG increases by 40% and their Anomaly Proficiency increases by 40 for 15s. Repeated triggers reset the duration.",
    "enemies": [
     {
      "id": "mirage-archer-unit",
      "name": "Mirage Archer Unit",
      "weaknesses": [
       "Physical",
       "Ether"
      ],
      "verified": false,
      "note": "Resists Fire.",
      "res": {
       "fire": 20
      }
     }
    ]
   },
   {
    "id": "room-2",
    "name": "Room 2",
    "buff": "Fiery Purgatory: Agent Fire DMG increases by 30%. After an Armorer specialty Agent uses EX Special Attack, their DEF increases by 10%, Sharp DMG increases by 20%, and Daze dealt by the whole squad increases by 20% for 15s. Repeated triggers reset the duration.",
    "enemies": [
     {
      "id": "metamorphosed-tepes",
      "name": "Metamorphosed - Tepes",
      "weaknesses": [
       "Fire",
       "Electric"
      ],
      "verified": false,
      "note": "Resists Ice.",
      "res": {
       "ice": 20
      }
     }
    ]
   },
   {
    "id": "room-3",
    "name": "Room 3",
    "buff": "Extinction and Rebirth: Agent Max HP increases by 15%, and Sheer DMG increases by 30%. After a Rupture specialty Agent uses Ultimate, CRIT DMG increases by 30% for 20s. Repeated triggers reset the duration.",
    "enemies": [
     {
      "id": "miasmic-thracian",
      "name": "Miasmic - Thracian",
      "weaknesses": [
       "Wind",
       "Ether"
      ],
      "verified": false,
      "note": "Resists Electric.",
      "res": {
       "electric": 20
      }
     }
    ]
   }
  ]
 },
 {
  "id": "shiyu-defense",
  "window": {
   "start": "2027-01-08",
   "end": "2027-01-21"
  },
  "goals": [
   8000,
   16000,
   25000
  ],
  "picks": [],
  "stages": [
   {
    "id": "room-1",
    "name": "Room 1",
    "buff": "Straight Breach: Agent DEF increases by 20%, and Sharp DMG increases by 10%. When an Armorer specialty Agent hits an enemy, the attack ignores 15% of the enemy's All-Attribute DMG RES and 15% of their Fire DMG RES. After Defensive Assist hits an enemy, it also builds up 5% Daze on the target.",
    "enemies": [
     {
      "id": "metamorphosed-tepes",
      "name": "Metamorphosed - Tepes",
      "weaknesses": [
       "Fire",
       "Electric"
      ],
      "verified": false,
      "note": "Resists Ice.",
      "res": {
       "ice": 20
      }
     }
    ]
   },
   {
    "id": "room-2",
    "name": "Room 2",
    "buff": "Illusory Radiance: Anomaly specialty Agents' ATK increases by 10% and their Anomaly Proficiency increases by 30. When an Agent inflicts Electric Attribute Anomaly on an enemy, the whole squad's Anomaly Buildup Rate increases by 10% and their Disorder DMG increases by 25% for 15s. Repeated triggers reset the duration.",
    "enemies": [
     {
      "id": "conqueror",
      "name": "Conqueror",
      "weaknesses": [
       "Electric",
       "Wind"
      ],
      "verified": false,
      "note": "Resists Physical.",
      "res": {
       "physical": 20
      }
     }
    ]
   },
   {
    "id": "room-3",
    "name": "Room 3",
    "buff": "Windsweep: When an Assist specialty Agent uses EX Special Attack, the whole squad's ATK increases by 20% for 15s. Repeated triggers reset the duration. Wind DMG dealt by the whole squad increases by 30%, and attacks ignore 20% of enemy Wind DMG RES on hit.",
    "enemies": [
     {
      "id": "metamorphosed-scorpse",
      "name": "Metamorphosed - Scorpse",
      "weaknesses": [
       "Electric",
       "Wind"
      ],
      "verified": false,
      "note": "Resists Ice.",
      "res": {
       "ice": 20
      }
     }
    ]
   }
  ]
 },
 {
  "id": "deadly-assault",
  "window": {
   "start": "2026-12-18",
   "end": "2026-12-31"
  },
  "goals": [
   6000,
   14000,
   20000
  ],
  "hardGoals": [
   10000,
   20000,
   30000
  ],
  "picks": [
   {
    "label": "Pierce",
    "note": "Armorer specialty Agents gain 25% Fire DMG and 25% Sharp DMG. After an attack hits an enemy, it increases their Stun DMG Multiplier by 15% for 10s. Repeated triggers reset the duration, and this effect cannot stack. When an Agent triggers Maim, they restore 300 Decibels. This effect can trigger once every 10s."
   },
   {
    "label": "Ruinveil",
    "note": "Daze dealt to enemies by Stun specialty Agents increases by 15%. After an Agent uses Ultimate, their DMG dealt increases by 30% and their CRIT DMG increases by 40% for 30s. Repeated triggers reset the duration."
   },
   {
    "label": "Reverse Surge",
    "note": "When 2/3 Anomaly specialty Agents are in the squad, the whole squad's ATK increases by 10%/20% respectively. When an Agent inflicts Attribute Anomaly on an enemy, the whole squad restores 10 Energy. This effect can trigger once every 15s."
   }
  ],
  "stages": [
   {
    "id": "trial-1",
    "name": "Trial 1",
    "buff": "Using Defensive Assist to break the Boss's enhanced part or stunning its split clones grants 1 stack of Fractured Core. Each stack increases the Boss's Stun DMG Multiplier by 10% and grants the whole squad 15% bonus Sharp DMG. 2 stacks max. The Boss takes 40% less Anomaly DMG.",
    "enemies": [
     {
      "id": "newborn-chain-nameless-kelim",
      "name": "Newborn Chain - Nameless Kelim",
      "weaknesses": [
       "Fire"
      ],
      "verified": false,
      "note": "Resists Ice. Suits Armorer agents.",
      "res": {
       "ice": 20
      }
     }
    ]
   },
   {
    "id": "trial-2",
    "name": "Trial 2",
    "buff": "When Sobek and The Thrall alternate turns, The Thrall gains 1 stack of Contract and Self-Sacrifice. Contract and Self-Sacrifice can stack up to 3 times. Each stack of Contract increases All-Attribute Anomaly Buildup RES by 15%, each stack of Self-Sacrifice reduces The Thrall's DEF by 8%. When The Thrall is Stunned, CRIT DMG taken increases by 50%.",
    "enemies": [
     {
      "id": "ye-shiyuan-the-thrall",
      "name": "Ye Shiyuan the Thrall",
      "weaknesses": [
       "Physical",
       "Ice",
       "Wind"
      ],
      "verified": false,
      "note": "Resists Electric. Suits Stun agents.",
      "res": {
       "electric": 20
      }
     }
    ]
   },
   {
    "id": "trial-3",
    "name": "Trial 3",
    "buff": "Whenever an Agent inflicts an Anomaly on the Boss, they apply 1 stack of Shadow to it. Each stack of Shadow increases the Boss's Anomaly DMG taken by 7.5% and additionally increases its Vortex DMG taken by 5% for 10s. Shadow can stack up to 3 times. The duration of each stack is calculated separately. During Corruptive Barrier, applying Shadow to the Boss additionally reduces the Corruptive Barrier by 20% of its max value and accumulates 15% Daze (cannot be repeatedly triggered within 15s). When the Corruptive Barrier is broken, the Boss immediately gains max stacks of Shadow. When the Boss is Stunned, all Shadow stacks are removed and an equal number of Laceration stacks are applied. Each stack of Laceration reduces the Boss's Anomaly Buildup RES by 5% and increases its Stun DMG Multiplier by 10%. When the Boss's Stunned state ends, all Laceration stacks are removed.",
    "enemies": [
     {
      "id": "girtablullu",
      "name": "Girtablullu",
      "weaknesses": [
       "Wind"
      ],
      "verified": false,
      "note": "Suits Anomaly agents.",
      "res": {}
     }
    ]
   },
   {
    "id": "adversity",
    "name": "Adversity",
    "buff": "When an Agent inflicts an Attribute Anomaly on an enemy, the target enemy gains 1 stack of Blight Mark of the corresponding attribute for 10s. Blight Mark can stack up to 3 times, and repeated triggers of the same attribute's Blight Mark reset the duration. For each stack of Blight Mark an enemy has, Attribute Anomaly DMG they take increases by 10%, and DMG taken by Corruptive Barrier increases by 25%. When an enemy's Gash is removed upon Maim finalization, Sharp DMG dealt by the whole squad increases by 40%, and DMG taken by Corruptive Barrier increases by 25%, stacking up to 2 times and lasting 60s. Repeated triggers reset the duration. When Impaired or Shutdown is inflicted on an enemy, the whole squad's Anomaly Proficiency increases by 40 and Laceration DMG increases by 15% for 15s. Repeated triggers reset the duration.",
    "enemies": [
     {
      "id": "integrated-girtablullu-stagnant-aberrant",
      "name": "Integrated - Girtablullu - Stagnant Aberrant",
      "weaknesses": [
       "Fire",
       "Electric"
      ],
      "verified": false,
      "note": "",
      "res": {}
     }
    ]
   }
  ]
 },
 {
  "id": "deadly-assault",
  "window": {
   "start": "2027-01-01",
   "end": "2027-01-14"
  },
  "goals": [
   6000,
   14000,
   20000
  ],
  "hardGoals": [
   10000,
   20000,
   30000
  ],
  "picks": [
   {
    "label": "Peak",
    "note": "When a Defense specialty Agent is in the squad, the whole squad's DEF increases by 15%, and attacks ignore 10% of enemy Fire DMG RES on hit. This effect cannot stack. After an Armorer specialty Agent triggers a critical hit, they restore 300 Decibels, and their Sharp DMG increases by 15% for 15s. Repeated triggers reset the duration. The Decibel recovery effect can trigger once every 15s."
   },
   {
    "label": "Ionize",
    "note": "Anomaly specialty Agents deal 10% more Attribute Anomaly DMG and 30% more Disorder DMG. When an Agent inflicts Electric Anomaly on an enemy, the enemy's DEF reduces by 25% and All-Attribute DMG RES reduces by 10% for 15s. Repeated triggers reset the duration."
   },
   {
    "label": "Flame Bloom",
    "note": "Anomaly specialty Agents' Fire and Ether Anomaly Buildup Rates increase by 15%. When an Agent deals Attribute Anomaly DMG and triggers a critical hit, the whole squad restores 20 Energy, and their Attribute Anomaly DMG increases by 15% for 20s. This effect can trigger once every 20s."
   }
  ],
  "stages": [
   {
    "id": "trial-1",
    "name": "Trial 1",
    "buff": "Attribute Anomaly DMG taken by Kusarikku is reduced by 40%. When an Agent successfully uses a Defensive Assist against Kusarikku's Rift Assault, applies 1 stack of Exposed to Kusarikku. When Kusarikku becomes Stunned, applies 2 stacks of Exposed. Each stack of Exposed increases the Laceration DMG Kusarikku receives by 15%. Exposed can stack up to 4 times and lasts 40s. Repeated triggers reset the duration.",
    "enemies": [
     {
      "id": "kusarikku",
      "name": "Kusarikku",
      "weaknesses": [
       "Fire",
       "Electric"
      ],
      "verified": false,
      "note": "Resists Ice. Suits Armorer agents.",
      "res": {
       "ice": 20
      }
     }
    ]
   },
   {
    "id": "trial-2",
    "name": "Trial 2",
    "buff": "Agents inflict Overwhelmed when landing a Defensive Assist hit against a Boss enemy, and 3 stacks of Overwhelmed when accumulating 3 Defensive Assist hits and triggering Impaired. Each stack of Overwhelmed increases Daze by 15%, and Chain Attack and Ultimate DMG taken while Stunned by 10%. The enemy will fix the impaired parts and reset the impairment level while charging, and will reset its Overwhelmed stacks after recovering from Stun. Assist Points are not consumed for this battle.",
    "enemies": [
     {
      "id": "autonomous-assault-unit-typhon-destroyer",
      "name": "Autonomous Assault Unit - Typhon Destroyer",
      "weaknesses": [
       "Electric",
       "Wind"
      ],
      "verified": false,
      "note": "",
      "res": {}
     }
    ]
   },
   {
    "id": "trial-3",
    "name": "Trial 3",
    "buff": "When a Boss enemy is attacked, the attack's Anomaly Buildup Rate increases by 10%. Each time a Boss enemy enters an Attribute Anomaly state, it gains 1 stack of Afterglow Mark. When it reaches 3 stacks, all Afterglow Marks are consumed, and the Boss enters the Wax Wings state for 30 seconds. While in the Wax Wings state, the Boss takes 30% increased Attribute Anomaly DMG and accumulates an additional 5% Daze when entering an Attribute Anomaly state, but no longer gains Afterglow Marks. When the Boss is Stunned, it immediately enters the Wax Wings state. If it is already in the Wax Wings state, the duration is reset.",
    "enemies": [
     {
      "id": "etheric-other-truvia",
      "name": "Etheric Other - Truvia",
      "weaknesses": [
       "Fire"
      ],
      "verified": false,
      "note": "Resists Ice. Suits Anomaly agents.",
      "res": {
       "ice": 20
      }
     }
    ]
   },
   {
    "id": "adversity",
    "name": "Adversity",
    "buff": "When an Agent inflicts an Attribute Anomaly on an enemy, the target enemy gains 1 stack of Blight Mark of the corresponding attribute for 10s. Blight Mark can stack up to 3 times, and repeated triggers of the same attribute's Blight Mark reset the duration. For each stack of Blight Mark an enemy has, Attribute Anomaly DMG they take increases by 10%, and DMG taken by Corruptive Barrier increases by 25%. When an enemy's Gash is removed upon Maim finalization, Sharp DMG dealt by the whole squad increases by 40%, and DMG taken by Corruptive Barrier increases by 25%, stacking up to 2 times and lasting 60s. Repeated triggers reset the duration. When Impaired or Shutdown is inflicted on an enemy, the whole squad's Anomaly Proficiency increases by 40 and Laceration DMG increases by 15% for 15s. Repeated triggers reset the duration.",
    "enemies": [
     {
      "id": "integrated-girtablullu-stagnant-aberrant",
      "name": "Integrated - Girtablullu - Stagnant Aberrant",
      "weaknesses": [
       "Fire",
       "Electric"
      ],
      "verified": false,
      "note": "",
      "res": {}
     }
    ]
   }
  ]
 }
];
