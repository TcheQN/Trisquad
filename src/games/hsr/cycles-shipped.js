// Written by tools/update-cycles.mjs from public community data. Don't edit by hand:
// stage buffs and special conditions go in data.js, which is merged with this.
export const CHECKED = 1798351526033;
export const SHIPPED = [
 {
  "id": "apocalyptic-shadow",
  "name": "Apocalyptic Shadow",
  "cycle": "Navigator's Netherveil",
  "window": {
   "start": "2026-11-16",
   "end": "2026-12-27"
  },
  "summary": "Boss rush. Each team is locked to the boss it fought.",
  "conditions": [
   {
    "label": "Ruinous Embers",
    "note": "When an enemy target with \"Steadfast Safeguard\" is Weakness Broken, dispels control debuffs for all ally targets and activates their Ultimates. Increases Skill DMG taken by all enemy targets by 25% and increases Elation DMG taken by 15%."
   }
  ],
  "stages": [
   {
    "id": "node-1",
    "name": "Node 1",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m5014024",
      "name": "The Long-Suffering Conductor",
      "weaknesses": [
       "Physical",
       "Fire",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5014020"
     }
    ]
   },
   {
    "id": "node-2",
    "name": "Node 2",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4014036",
      "name": "Guide of Withering and Decay",
      "weaknesses": [
       "Ice",
       "Wind",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "4014030"
     }
    ]
   },
   {
    "id": "node-3",
    "name": "Node 3 (Starward)",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m3024013",
      "name": "Silver Knight of Virtuous Gallantry",
      "weaknesses": [
       "Physical",
       "Fire",
       "Ice",
       "Imaginary"
      ],
      "verified": true,
      "pic": "3024010"
     }
    ]
   }
  ]
 },
 {
  "id": "pure-fiction",
  "name": "Pure Fiction",
  "cycle": "Fiction Made Truth",
  "window": {
   "start": "2026-11-30",
   "end": "2027-01-10"
  },
  "summary": "Waves of enemies, scored by kills. Favors area damage.",
  "conditions": [],
  "stages": [
   {
    "id": "stage-4-node-1",
    "name": "Stage 4, Node 1",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m2013020",
      "name": "Aurumaton Spectral Envoy",
      "weaknesses": [
       "Physical",
       "Lightning",
       "Imaginary"
      ],
      "verified": true,
      "pic": "2013020"
     },
     {
      "id": "m1004020",
      "name": "Gepard",
      "weaknesses": [
       "Physical",
       "Lightning",
       "Imaginary"
      ],
      "verified": true,
      "pic": "1004020"
     }
    ]
   },
   {
    "id": "stage-4-node-2",
    "name": "Stage 4, Node 2",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4023020",
      "name": "Moonlit Pegasus",
      "weaknesses": [
       "Fire",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "4023020"
     },
     {
      "id": "m1004010",
      "name": "Cocolia",
      "weaknesses": [
       "Fire",
       "Lightning",
       "Quantum"
      ],
      "verified": true,
      "pic": "1004010"
     }
    ]
   },
   {
    "id": "stage-4-node-3",
    "name": "Stage 4, Node 3 (Starward)",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4023010",
      "name": "Noontide Gryphon",
      "weaknesses": [
       "Physical",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "4023010"
     },
     {
      "id": "m5024014",
      "name": "Paramount Bliss Inverted: Illwish Archlotus",
      "weaknesses": [
       "Physical",
       "Lightning",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5024010"
     }
    ]
   }
  ]
 },
 {
  "id": "memory-of-chaos",
  "name": "Memory of Chaos",
  "cycle": "Echo of Darkness",
  "window": {
   "start": "2026-12-14",
   "end": "2027-01-24"
  },
  "summary": "Twelve floors with a cycle limit. The last two floors are the hard ones.",
  "conditions": [
   {
    "label": "Memory Turbulence",
    "note": "Basic ATK DMG dealt by all ally targets increases by 50%. After an ally character uses Basic ATK, adds 1 Hit(s) Per Action to \"Memory Turbulence,\" up to 15 hit(s). At the start of each Cycle, each hit of \"Memory Turbulence\" deals 1 instance of True DMG to one random enemy target."
   }
  ],
  "stages": [
   {
    "id": "floor-12-node-1",
    "name": "Floor 12, Node 1",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m5013010",
      "name": "Rocking Rebel",
      "weaknesses": [
       "Physical",
       "Fire",
       "Wind"
      ],
      "verified": true,
      "pic": "5013010"
     },
     {
      "id": "m4033030",
      "name": "Dark Sun Gryphon",
      "weaknesses": [
       "Physical",
       "Fire",
       "Quantum"
      ],
      "verified": true,
      "pic": "4033030"
     },
     {
      "id": "m3024030",
      "name": "Harbinger of Death: Swarm Nightmare",
      "weaknesses": [
       "Physical",
       "Fire",
       "Wind"
      ],
      "verified": true,
      "pic": "3024030"
     }
    ]
   },
   {
    "id": "floor-12-node-2",
    "name": "Floor 12, Node 2",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4013010",
      "name": "Furiae Praetor",
      "weaknesses": [
       "Ice",
       "Lightning",
       "Quantum"
      ],
      "verified": true,
      "pic": "4013010"
     },
     {
      "id": "m5023020",
      "name": "God-Devourer Offspring",
      "weaknesses": [
       "Fire",
       "Lightning",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5023020"
     },
     {
      "id": "m4014020",
      "name": "The Giver, Master of Legions, Lance of Fury",
      "weaknesses": [
       "Ice",
       "Lightning"
      ],
      "verified": false,
      "pic": "4014020",
      "note": "The community data lists no weakness for this enemy. These are the stage's recommended elements."
     }
    ]
   },
   {
    "id": "floor-12-node-3",
    "name": "Floor 12, Node 3 (Starward)",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m5023010",
      "name": "Joy Ascendant",
      "weaknesses": [
       "Fire",
       "Lightning",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5023010"
     },
     {
      "id": "m3003050",
      "name": "\"Present Inebriated in Revelry\"",
      "weaknesses": [
       "Physical",
       "Fire",
       "Imaginary"
      ],
      "verified": true,
      "pic": "3003050"
     },
     {
      "id": "m5014020",
      "name": "Alloy Mechatron: King Pom-Pom",
      "weaknesses": [
       "Fire",
       "Lightning",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5014020"
     }
    ]
   }
  ]
 },
 {
  "id": "apocalyptic-shadow",
  "name": "Apocalyptic Shadow",
  "cycle": "Militant Celestial",
  "window": {
   "start": "2026-12-28",
   "end": "2027-02-07"
  },
  "summary": "Boss rush. Each team is locked to the boss it fought.",
  "conditions": [
   {
    "label": "Ruinous Embers",
    "note": "When an enemy target with \"Steadfast Safeguard\" is Weakness Broken, dispels control debuffs for all ally targets and advances their action. Increases Basic ATK DMG taken by all enemy targets by 25% and increases Elation DMG taken by all enemy targets by 15%."
   }
  ],
  "stages": [
   {
    "id": "node-1",
    "name": "Node 1",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4014013",
      "name": "The Ravaged Unconquerable",
      "weaknesses": [
       "Fire",
       "Ice",
       "Lightning",
       "Quantum"
      ],
      "verified": true,
      "pic": "4014010"
     }
    ]
   },
   {
    "id": "node-2",
    "name": "Node 2",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m2024016",
      "name": "Unwaning Ageless Immortal",
      "weaknesses": [
       "Physical",
       "Fire",
       "Ice",
       "Quantum"
      ],
      "verified": true,
      "pic": "2024010"
     }
    ]
   },
   {
    "id": "node-3",
    "name": "Node 3 (Starward)",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m5014014",
      "name": "Super Idol: Center of Attention",
      "weaknesses": [
       "Physical",
       "Fire",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5014010"
     }
    ]
   }
  ]
 },
 {
  "id": "pure-fiction",
  "name": "Pure Fiction",
  "cycle": "Painted Mortal Realm",
  "window": {
   "start": "2027-01-11",
   "end": "2027-02-21"
  },
  "summary": "Waves of enemies, scored by kills. Favors area damage.",
  "conditions": [],
  "stages": [
   {
    "id": "stage-4-node-1",
    "name": "Stage 4, Node 1",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4053010",
      "name": "Lady of Crashing Waves",
      "weaknesses": [
       "Physical",
       "Fire",
       "Lightning"
      ],
      "verified": true,
      "pic": "4053010"
     },
     {
      "id": "m1004030",
      "name": "Bronya",
      "weaknesses": [
       "Physical",
       "Fire",
       "Imaginary"
      ],
      "verified": true,
      "pic": "1004030"
     }
    ]
   },
   {
    "id": "stage-4-node-2",
    "name": "Stage 4, Node 2",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m8003020",
      "name": "Blaze Out of Space",
      "weaknesses": [
       "Physical",
       "Ice",
       "Quantum"
      ],
      "verified": true,
      "pic": "8003020"
     },
     {
      "id": "m8024013",
      "name": "Swarm: True Sting",
      "weaknesses": [
       "Ice",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "8024010"
     }
    ]
   },
   {
    "id": "stage-4-node-3",
    "name": "Stage 4, Node 3 (Starward)",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4023010",
      "name": "Noontide Gryphon",
      "weaknesses": [
       "Physical",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "4023010"
     },
     {
      "id": "m5034014",
      "name": "Blood of the Fallen God: Yabuli",
      "weaknesses": [
       "Ice",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5034010"
     }
    ]
   }
  ]
 },
 {
  "id": "memory-of-chaos",
  "name": "Memory of Chaos",
  "cycle": "Lotus of Afterlife",
  "window": {
   "start": "2027-01-25",
   "end": "2027-03-07"
  },
  "summary": "Twelve floors with a cycle limit. The last two floors are the hard ones.",
  "conditions": [
   {
    "label": "Memory Turbulence",
    "note": "When an enemy target is Weakness Broken, adds 1 Hits Per Action to \"Memory Turbulence.\" If the target is an Elite enemy or higher, additionally adds 1 hit(s), up to a max of 15 hit(s). At the start of every Cycle, every hit of \"Memory Turbulence\" deals 1 instance of a set amount of DMG to a random enemy target."
   }
  ],
  "stages": [
   {
    "id": "floor-12-node-1",
    "name": "Floor 12, Node 1",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4053010",
      "name": "Lady of Crashing Waves",
      "weaknesses": [
       "Physical",
       "Fire",
       "Lightning"
      ],
      "verified": true,
      "pic": "4053010"
     },
     {
      "id": "m4033030",
      "name": "Dark Sun Gryphon",
      "weaknesses": [
       "Physical",
       "Fire",
       "Quantum"
      ],
      "verified": true,
      "pic": "4033030"
     },
     {
      "id": "m3004012",
      "name": "The Past, Present, and Eternal Show",
      "weaknesses": [
       "Fire"
      ],
      "verified": false,
      "pic": "3004010",
      "note": "The community data lists no weakness for this enemy. These are the stage's recommended elements."
     }
    ]
   },
   {
    "id": "floor-12-node-2",
    "name": "Floor 12, Node 2",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m5013040",
      "name": "Daybreak Squadron: Azurewing",
      "weaknesses": [
       "Physical",
       "Fire",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5013040"
     },
     {
      "id": "m5013050",
      "name": "Daybreak Squadron: Blazeweaver",
      "weaknesses": [
       "Physical",
       "Quantum",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5013050"
     },
     {
      "id": "m5024010",
      "name": "Paramount Bliss Inverted: Illwish Archlotus",
      "weaknesses": [
       "Physical",
       "Lightning",
       "Imaginary"
      ],
      "verified": true,
      "pic": "5024010"
     }
    ]
   },
   {
    "id": "floor-12-node-3",
    "name": "Floor 12, Node 3 (Starward)",
    "buff": "See the choices in game",
    "enemies": [
     {
      "id": "m4053020",
      "name": "Cyclonic Swarm Mother",
      "weaknesses": [
       "Fire",
       "Ice",
       "Lightning"
      ],
      "verified": true,
      "pic": "4053020"
     },
     {
      "id": "m2023030",
      "name": "The Ascended",
      "weaknesses": [
       "Physical",
       "Ice",
       "Lightning"
      ],
      "verified": true,
      "pic": "2023030"
     },
     {
      "id": "m4034010",
      "name": "Flame Reaver of the Deepest Dark",
      "weaknesses": [
       "Ice",
       "Lightning",
       "Quantum"
      ],
      "verified": true,
      "pic": "4034010"
     }
    ]
   }
  ]
 }
];
