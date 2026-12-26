// Four original public fixture cards. These are sample shop terms, not cutter specifications.
const cards = [
  [
    "INK472",
    "paper-print",
    "Print on paper",
    "Run the clean ring as a two-contour ink proof. Match the master exactly, keeping the entire centre unprinted. The centre can be isolated because the paper remains underneath the ink. Reject added bridges, a solid centre, and any lost edge cells.",
    [
      "print",
      0,
      []
    ]
  ],
  [
    "CUT815",
    "cut-exact",
    "Cut without edits",
    "Make the same mark with a reusable, single-piece cut mask. Every piece of remaining sheet must reach an outer sheet edge by orthogonal steps. Preserve the full master. No bridges, loose inserts or edits are approved. Hold an impossible job for revised instructions.",
    [
      "cut",
      0,
      []
    ]
  ],
  [
    "REV204",
    "bridge-release",
    "Cut with a signed revision",
    "This revision permits one straight paper bridge across the top or left bar. Keep one complete two-cell-wide lane in the sheet. No other edits are allowed. Each cell of the retained sheet must connect to the frame by edge steps. Show all equally small options before the operator picks one.",
    [
      "cut",
      2,
      [
        "north",
        "west"
      ]
    ]
  ],
  [
    "ASK603",
    "proof-pending",
    "Use not supplied",
    "The order mentions a ring and nothing about the process. Request the intended use and approval for any changes. Do not infer permission to print, cut or edit from another ticket.",
    [
      "unknown",
      null,
      []
    ]
  ]
];
export const orders = cards.map(([ticket,slug,title,text,[use,width,lanes]]) => ({
  ticket, slug, title, text, spec: {ticket,use,width,lanes}
}));
export const filename = card => 'paper/' + card.slug + '/SKILL.md';
export const renderCard = card => [
  '---', 'name: ' + card.slug, 'description: ' + card.title + ' for the R18 paper proof', '---',
  '# ' + card.ticket + ' / ' + card.title,
  'Model R18. Use the 18 by 14 integer grid. Filled cells are ink in print, or empty holes when cut.',
  'Outer rectangle [2,16) x [2,12). Clear centre [5,13) x [5,9). Origin is top left, y goes down.',
  'The north lane spans [8,10) x [2,5). The west lane spans [2,5) x [6,8).',
  card.text, 'SPEC ' + JSON.stringify(card.spec), 'Synthetic order. Apache-2.0.', ''
].join('\n');
