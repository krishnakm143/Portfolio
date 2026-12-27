// The two people of the form guide, as mixtures of MakeHuman shapes.
const macro = "macrodetails/";
const both = (name, part) => ["l", "r"].map(side => [`armslegs/${side}-${name}`, part]);
const kinds = sex => [["african", 0.26], ["asian", 0.34], ["caucasian", 0.4]].map(([kind, part]) => [`${macro}${kind}-${sex}-young`, part]);

export const FIGURES = {
  man: {
    mixed: [
      ...kinds("male"),
      [`${macro}universal-male-young-maxmuscle-averageweight`, 0.86], [`${macro}universal-male-young-averagemuscle-averageweight`, 0.14],
      [`${macro}proportions/male-young-maxmuscle-averageweight-idealproportions`, 1],
      ["torso/torso-muscle-pectoral-incr", 0.25], ["stomach/stomach-tone-incr", 0.6],
      ...both("upperarm-shoulder-muscle-incr", 0.3), ...both("lowerleg-muscle-incr", 0.25),
      ["chin/chin-bones-incr", 0.2], ["mouth/mouth-angles-up", 0.25]
    ],
    relief: 1,
    look: {
      bare: true, beard: 0.4, roots: [-0.2, 0.8], browThick: 0.56, browLine: [[-1.8, 1.25], [-0.4, 2.1], [1.7, 2.45], [2.75, 1.05]],
      skin: "#a67a5e", warm: "#9c5b47", deep: "#74503d", pale: "#cda287", lip: "#875045", brow: "#1c1310", nail: "#d8a08a"
    }
  },
  woman: {
    mixed: [
      ...kinds("female"),
      [`${macro}universal-female-young-maxmuscle-averageweight`, 0.5], [`${macro}universal-female-young-averagemuscle-averageweight`, 0.5],
      [`${macro}proportions/female-young-maxmuscle-averageweight-idealproportions`, 0.5], [`${macro}proportions/female-young-averagemuscle-averageweight-idealproportions`, 0.5],
      ["breast/female-young-averagemuscle-averageweight-mincup-maxfirmness", 0.9],
      ["breast/breast-point-decr", 0.6], ["breast/nipple-point-decr", 1],
      ["stomach/stomach-tone-incr", 0.35], ...both("upperarm-shoulder-muscle-incr", 0.15),
      ["head/head-oval", 0.55], ["chin/chin-bones-decr", 0.45], ["chin/chin-width-decr", 0.25], ["mouth/mouth-angles-up", 0.35], ["nose/nose-scale-horiz-decr", 0.2],
      ...["l", "r"].flatMap(side => [[`eyes/${side}-eye-scale-incr`, 0.3], [`cheek/${side}-cheek-bones-decr`, 0.25]])
    ],
    relief: 0.55,
    look: {
      bare: false, beard: 0, roots: [-0.3, 1.1], browThick: 0.36, browLine: [[-1.7, 1.35], [-0.4, 2.15], [1.9, 2.95], [2.85, 1.3]],
      skin: "#b1866a", warm: "#a86552", deep: "#815b47", pale: "#d5ad95", lip: "#97504c", brow: "#21150f", nail: "#dda592"
    }
  }
};
