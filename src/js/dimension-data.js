'use strict';

// 1 = original labelled image; 2 = pulsing hover dots; 3 = numbered rooms with all measurements shown.
const dimensionDisplayMode = 3;

// Room measurements transcribed from the supplied dimension sheets.
const dimensionRoomData = {
  "1.5 BHK Var-1.webp": {
    width: 3840, height: 2160, top: "1.5 BHK Var-1.webp",
    rooms: [
      {"label":"Deck","dimensions":"19′ 0″ × 6′ 3″","x":0.41927,"y":0.13542},
      {"label":"Toilet","dimensions":"5′ 0″ × 8′ 0″","x":0.76146,"y":0.27292},
      {"label":"Main bedroom","dimensions":"11′ 0″ × 11′ 6″","x":0.66094,"y":0.35278},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 8″","x":0.30833,"y":0.45162},
      {"label":"Living Room","dimensions":"14′ 0″ × 16′ 8″","x":0.47187,"y":0.48403},
      {"label":"Powder toilet","dimensions":"6′ 5″ × 4′ 7″","x":0.29831,"y":0.58032},
      {"label":"Lobby","dimensions":"12′ 0″ × 4′ 0″","x":0.35521,"y":0.72222},
      {"label":"Kitchen","dimensions":"7′ 7″ × 8′ 9″","x":0.47526,"y":0.72245}
    ]
  },
  "1.5 BHK Var-2.webp": {
    width: 3840, height: 2880, top: "1.5 BHK Var-2.webp",
    rooms: [
      {"label":"Deck","dimensions":"19′ 0″ × 6′ 3″","x":0.3763,"y":0.23993},
      {"label":"Toilet","dimensions":"5′ 0″ × 8′ 0″","x":0.73685,"y":0.3474},
      {"label":"Room","dimensions":"11′ 0″ × 11′ 6″","x":0.63542,"y":0.39167},
      {"label":"Display Area","dimensions":"21′ 8″ × 18′ 0″","x":0.36419,"y":0.48767},
      {"label":"Lobby","dimensions":"8′ 3″ × 4′ 5″","x":0.28164,"y":0.66667},
      {"label":"Kitchen","dimensions":"11′ 5″ × 7′ 4″","x":0.43958,"y":0.68142}
    ]
  },
  "1.5 BHK.webp": {
    width: 3840, height: 2160, top: "1.5 BHK.webp",
    rooms: [
      {"label":"Deck","dimensions":"19′ 0″ × 6′ 3″","x":0.43307,"y":0.22269},
      {"label":"Toilet","dimensions":"5′ 0″ × 8′ 0″","x":0.7487,"y":0.30949},
      {"label":"Main bedroom","dimensions":"11′ 0″ × 11′ 6″","x":0.64896,"y":0.39352},
      {"label":"Living Room/Dining","dimensions":"24′ 3″ × 11′ 8″","x":0.34414,"y":0.52731},
      {"label":"Kitchen","dimensions":"9′ 0″ × 9′ 0″","x":0.4612,"y":0.66435},
      {"label":"Study Area","dimensions":"6′ 7″ × 6′ 0″","x":0.35026,"y":0.66782},
      {"label":"Lobby","dimensions":"4′ 0″ × 10′ 9″","x":0.2668,"y":0.78657},
      {"label":"Dry balcony","dimensions":"11′ 5″ × 4′ 0″","x":0.45026,"y":0.84606}
    ]
  },
  "3 BHK 1401-02, 1501-02.webp": {
    width: 3840, height: 2160, top: "3 BHK 1401-02, 1501-02.webp",
    rooms: [
      {"label":"Balcony","dimensions":"9′ 5″ × 5′ 5″","x":0.17878,"y":0.20347},
      {"label":"Deck","dimensions":"19′ 0″ × 6′ 3″","x":0.49479,"y":0.21574},
      {"label":"Toilet","dimensions":"5′ 0″ × 8′ 0″","x":0.81016,"y":0.30856},
      {"label":"Toilet","dimensions":"5′ 2″ × 7′ 10″","x":0.3474,"y":0.34884},
      {"label":"Bedroom","dimensions":"11′ 0″ × 11′ 6″","x":0.71146,"y":0.37917},
      {"label":"Main bedroom","dimensions":"10′ 7″ × 11′ 2″","x":0.23333,"y":0.47083},
      {"label":"Living Room/Dining","dimensions":"19′ 0″ × 13′ 2″","x":0.48242,"y":0.5037},
      {"label":"Toilet","dimensions":"8′ 0″ × 6′ 0″","x":0.19805,"y":0.58958},
      {"label":"Utility","dimensions":"4′ 2″ × 6′ 0″","x":0.27917,"y":0.60208},
      {"label":"Kitchen","dimensions":"8′ 3″ × 8′ 0″","x":0.36628,"y":0.68079},
      {"label":"Bedroom","dimensions":"9′ 0″ × 11′ 9″","x":0.56315,"y":0.68704},
      {"label":"Lobby","dimensions":"4′ 5″ × 12′ 3″","x":0.46536,"y":0.81111}
    ]
  },
  "3 BHK 1801-02.webp": {
    width: 3840, height: 2160, top: "3 BHK 1801-02.webp",
    rooms: [
      {"label":"Balcony","dimensions":"9′ 5″ × 5′ 5″","x":0.12344,"y":0.18866},
      {"label":"Deck","dimensions":"19′ 0″ × 6′ 3″","x":0.4401,"y":0.20463},
      {"label":"Toilet","dimensions":"5′ 0″ × 8′ 0″","x":0.74883,"y":0.28125},
      {"label":"Toilet","dimensions":"5′ 2″ × 7′ 10″","x":0.2776,"y":0.33403},
      {"label":"Bedroom","dimensions":"11′ 0″ × 11′ 6″","x":0.65104,"y":0.37731},
      {"label":"Main bedroom","dimensions":"10′ 7″ × 11′ 2″","x":0.16849,"y":0.45139},
      {"label":"Living Room/Dining","dimensions":"19′ 0″ × 13′ 2″","x":0.42331,"y":0.47083},
      {"label":"Toilet","dimensions":"8′ 0″ × 6′ 0″","x":0.13711,"y":0.56227},
      {"label":"Utility","dimensions":"4′ 2″ × 6′ 0″","x":0.22161,"y":0.57523},
      {"label":"Kitchen","dimensions":"8′ 3″ × 8′ 0″","x":0.31211,"y":0.64977},
      {"label":"Bedroom","dimensions":"9′ 0″ × 11′ 9″","x":0.50013,"y":0.65509},
      {"label":"Lobby","dimensions":"4′ 5″ × 12′ 3″","x":0.40885,"y":0.7713}
    ]
  },
  "3 BHK West Floor 1006-07.webp": {
    width: 3840, height: 2160, top: "3 BHK West Floor 1006-07.webp",
    rooms: [
      {"label":"Deck","dimensions":"14′ 0″ × 5′ 0″","x":0.77812,"y":0.2},
      {"label":"Toilet","dimensions":"6′ 0″ × 7′ 9″","x":0.36914,"y":0.27083},
      {"label":"Bedroom","dimensions":"11′ 0″ × 13′ 6″","x":0.23411,"y":0.35},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 0″","x":0.52083,"y":0.38981},
      {"label":"Living Room","dimensions":"17′ 6″ × 12′ 4″","x":0.73555,"y":0.52407},
      {"label":"Main bedroom","dimensions":"13′ 0″ × 10′ 0″","x":0.32135,"y":0.62917},
      {"label":"Lobby","dimensions":"5′ 0″ × 5′ 9″","x":0.83854,"y":0.65139},
      {"label":"Toilet","dimensions":"7′ 7″ × 6′ 0″","x":0.43802,"y":0.66389},
      {"label":"Toilet","dimensions":"7′ 4″ × 6′ 0″","x":0.54974,"y":0.66759},
      {"label":"Kitchen","dimensions":"10′ 0″ × 10′ 8″","x":0.71641,"y":0.71065}
    ]
  },
  "3.5 BHK North.webp": {
    width: 3840, height: 2160, top: "3.5 BHK North.webp",
    tagSides: ['up','up','up','up','right','left','up','down','down','right','down','down','down','down','down','down'],
    rooms: [
      {"label":"Deck","dimensions":"19′ 0″ × 6′ 3″","x":0.4237,"y":0.1838},
      {"label":"Balcony","dimensions":"9′ 5″ × 5′ 5″","x":0.12721,"y":0.18796},
      {"label":"Toilet","dimensions":"8′ 0″ × 5′ 0″","x":0.70755,"y":0.34861},
      {"label":"Bedroom","dimensions":"11′ 0″ × 11′ 6″","x":0.61354,"y":0.43981},
      {"label":"Bedroom","dimensions":"11′ 0″ × 13′ 0″","x":0.82969,"y":0.47222},
      {"label":"Main bedroom","dimensions":"16′ 2″ × 11′ 2″","x":0.20508,"y":0.48241},
      {"label":"Living Room","dimensions":"19′ 0″ × 16′ 8″","x":0.39349,"y":0.51435},
      {"label":"Toilet","dimensions":"8′ 5″ × 6′ 0″","x":0.11966,"y":0.60463},
      {"label":"Toilet","dimensions":"6′ 2″ × 5′ 0″","x":0.66771,"y":0.62083},
      {"label":"Toilet","dimensions":"8′ 0″ × 5′ 0″","x":0.77279,"y":0.61157},
      {"label":"Toilet","dimensions":"7′ 3″ × 6′ 0″","x":0.21589,"y":0.6088},
      {"label":"Kitchen","dimensions":"10′ 0″ × 13′ 2″","x":0.56042,"y":0.70324,"tagOffset":1.65},
      {"label":"Lobby","dimensions":"8′ 5″ × 4′ 6″","x":0.27969,"y":0.76944},
      {"label":"Toilet","dimensions":"6′ 0″ × 4′ 0″","x":0.46081,"y":0.84167},
      {"label":"Servant's Room","dimensions":"11′ 2″ × 4′ 0″","x":0.38021,"y":0.84722},
      {"label":"Dry balcony","dimensions":"10′ 0″ × 3′ 5″","x":0.56367,"y":0.85208}
    ]
  },
  "3.5 BHK West Refuge Var-1.webp": {
    width: 3840, height: 2160, top: "3.5 BHK West Refuge Var-1.webp",
    rooms: [
      {"label":"Deck","dimensions":"14′ 0″ × 5′ 0″","x":0.22812,"y":0.15},
      {"label":"Dry balcony","dimensions":"10′ 0″ × 3′ 0″","x":0.47109,"y":0.16181},
      {"label":"Toilet","dimensions":"6′ 0″ × 7′ 8″","x":0.60039,"y":0.24907},
      {"label":"Kitchen","dimensions":"10′ 0″ × 8′ 0″","x":0.46849,"y":0.28241},
      {"label":"Bedroom","dimensions":"11′ 0″ × 13′ 7″","x":0.72357,"y":0.28657},
      {"label":"Living Room","dimensions":"17′ 6″ × 12′ 4″","x":0.25977,"y":0.43796},
      {"label":"Lobby","dimensions":"5′ 0″ × 5′ 9″","x":0.17969,"y":0.5463},
      {"label":"Toilet","dimensions":"7′ 8″ × 6′ 0″","x":0.53125,"y":0.55185},
      {"label":"Toilet","dimensions":"7′ 3″ × 6′ 0″","x":0.4375,"y":0.55556},
      {"label":"Bedroom","dimensions":"10′ 0″ × 10′ 8″","x":0.27943,"y":0.58773},
      {"label":"Master Bedroom","dimensions":"13′ 0″ × 21′ 4″","x":0.68398,"y":0.71019},
      {"label":"Balcony","dimensions":"5′ 5″ × 9′ 5″","x":0.84544,"y":0.82431}
    ]
  },
  "3.5 BHK West Refuge Var-2.webp": {
    width: 3840, height: 2160, top: "3.5 BHK West Refuge Var-2.webp",
    rooms: [
      {"label":"Deck","dimensions":"14′ 0″ × 5′ 0″","x":0.21302,"y":0.14884},
      {"label":"Dry balcony","dimensions":"10′ 0″ × 3′ 0″","x":0.45469,"y":0.15301},
      {"label":"Toilet","dimensions":"6′ 0″ × 7′ 8″","x":0.58164,"y":0.23519},
      {"label":"Kitchen","dimensions":"10′ 0″ × 8′ 0″","x":0.45443,"y":0.27685},
      {"label":"Bedroom","dimensions":"11′ 0″ × 13′ 7″","x":0.70143,"y":0.28657},
      {"label":"Living Room","dimensions":"17′ 6″ × 12′ 4″","x":0.26706,"y":0.43519},
      {"label":"Lobby","dimensions":"5′ 0″ × 5′ 9″","x":0.16589,"y":0.5463},
      {"label":"Toilet","dimensions":"7′ 8″ × 6′ 0″","x":0.51562,"y":0.5588},
      {"label":"Toilet","dimensions":"7′ 3″ × 6′ 0″","x":0.42318,"y":0.5625},
      {"label":"Bedroom","dimensions":"10′ 0″ × 10′ 8″","x":0.26693,"y":0.59213},
      {"label":"Family Room","dimensions":"9′ 9″ × 10′ 0″","x":0.68984,"y":0.60833},
      {"label":"Main bedroom","dimensions":"15′ 0″ × 11′ 0″","x":0.67747,"y":0.73657},
      {"label":"Balcony","dimensions":"5′ 5″ × 9′ 5″","x":0.83138,"y":0.80764}
    ]
  },
  "3.5 BHK West Refuge.webp": {
    width: 3840, height: 2160, top: "3.5 BHK West Refuge.webp",
    rooms: [
      {"label":"Deck","dimensions":"14′ 0″ × 5′ 0″","x":0.30651,"y":0.14097},
      {"label":"Toilet","dimensions":"7′ 8″ × 6′ 0″","x":0.60443,"y":0.14491},
      {"label":"Dry balcony","dimensions":"10′ 0″ × 3′ 0″","x":0.47266,"y":0.15394},
      {"label":"Kitchen","dimensions":"10′ 0″ × 8′ 0″","x":0.47266,"y":0.27269},
      {"label":"Bedroom","dimensions":"13′ 7″ × 11′ 0″","x":0.73216,"y":0.27269},
      {"label":"Bedroom","dimensions":"9′ 9″ × 10′ 0″","x":0.73333,"y":0.44074},
      {"label":"Living Room","dimensions":"17′ 6″ × 12′ 4″","x":0.29076,"y":0.45694},
      {"label":"Lobby","dimensions":"5′ 0″ × 5′ 9″","x":0.18659,"y":0.53426},
      {"label":"Toilet","dimensions":"7′ 3″ × 6′ 0″","x":0.44062,"y":0.55046},
      {"label":"Toilet","dimensions":"7′ 8″ × 6′ 0″","x":0.53203,"y":0.55},
      {"label":"Servant's Room","dimensions":"5′ 7″ × 10′ 8″","x":0.2918,"y":0.63681},
      {"label":"Toilet","dimensions":"4′ 0″ × 6′ 9″","x":0.32917,"y":0.69213},
      {"label":"Main bedroom","dimensions":"15′ 0″ × 11′ 0″","x":0.6918,"y":0.725},
      {"label":"Balcony","dimensions":"5′ 5″ × 9′ 5″","x":0.84896,"y":0.80671}
    ]
  },
  "4 BHK West.webp": {
    width: 3840, height: 2160, top: "4 BHK West.webp",
    rooms: [
      {"label":"Deck","dimensions":"28′ 4″ × 5′ 0″","x":0.50013,"y":0.32986},
      {"label":"Toilet","dimensions":"6′ 0″ × 7′ 0″","x":0.21667,"y":0.4044},
      {"label":"Toilet","dimensions":"6′ 0″ × 7′ 9″","x":0.79844,"y":0.41065},
      {"label":"Living Room","dimensions":"35′ 9″ × 12′ 4″","x":0.49154,"y":0.46551},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 0″","x":0.73411,"y":0.46505},
      {"label":"Bedroom","dimensions":"24′ 0″ × 13′ 0″","x":0.8918,"y":0.48102},
      {"label":"Main bedroom","dimensions":"24′ 0″ × 13′ 0″","x":0.13346,"y":0.51528},
      {"label":"Dining","dimensions":"10′ 0″ × 15′ 0″","x":0.30794,"y":0.51921},
      {"label":"Lobby","dimensions":"10′ 7″ × 5′ 9″","x":0.5,"y":0.61435},
      {"label":"Utility","dimensions":"5′ 7″ × 6′ 0″","x":0.32865,"y":0.62801},
      {"label":"Toilet","dimensions":"9′ 3″ × 6′ 0″","x":0.27187,"y":0.63403},
      {"label":"Toilet","dimensions":"8′ 6″ × 6′ 0″","x":0.78151,"y":0.63032},
      {"label":"Bedroom","dimensions":"10′ 0″ × 10′ 8″","x":0.61406,"y":0.64444},
      {"label":"Toilet","dimensions":"7′ 4″ × 6′ 0″","x":0.69818,"y":0.65162},
      {"label":"Kitchen","dimensions":"10′ 0″ × 11′ 0″","x":0.41016,"y":0.67431}
    ]
  },
  "4.5 BHK Refuge 2006-07.webp": {
    width: 3840, height: 2160, top: "4.5 BHK Refuge 2006-07.webp",
    rooms: [
      {"label":"Deck","dimensions":"28′ 4″ × 5′ 0″","x":0.50768,"y":0.27222},
      {"label":"Toilet","dimensions":"6′ 0″ × 7′ 9″","x":0.79375,"y":0.29861},
      {"label":"Dining","dimensions":"10′ 0″ × 12′ 4″","x":0.71055,"y":0.30972},
      {"label":"Toilet","dimensions":"6′ 0″ × 11′ 9″","x":0.20794,"y":0.33009},
      {"label":"Bedroom","dimensions":"11′ 0″ × 13′ 6″","x":0.86771,"y":0.3713},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 0″","x":0.27422,"y":0.38704},
      {"label":"Living Room","dimensions":"35′ 9″ × 12′ 4″","x":0.50013,"y":0.40764},
      {"label":"Bedroom","dimensions":"13′ 2″ × 24′ 0″","x":0.12552,"y":0.44028},
      {"label":"Main bedroom","dimensions":"13′ 0″ × 21′ 3″","x":0.85273,"y":0.53148},
      {"label":"Lobby","dimensions":"10′ 7″ × 5′ 9″","x":0.50638,"y":0.54815},
      {"label":"Toilet","dimensions":"9′ 3″ × 6′ 0″","x":0.25521,"y":0.55208},
      {"label":"Servant's Room","dimensions":"5′ 2″ × 10′ 8″","x":0.39922,"y":0.55162},
      {"label":"Toilet","dimensions":"10′ 4″ × 6′ 0″","x":0.75,"y":0.55579},
      {"label":"Utility","dimensions":"4′ 6″ × 6′ 0″","x":0.66654,"y":0.57755},
      {"label":"Toilet","dimensions":"5′ 7″ × 6′ 0″","x":0.3263,"y":0.58218},
      {"label":"Kitchen","dimensions":"10′ 0″ × 11′ 0″","x":0.59362,"y":0.59005},
      {"label":"Toilet","dimensions":"4′ 5″ × 7′ 0″","x":0.36875,"y":0.61505},
      {"label":"Balconya","dimensions":"5′ 5″ × 9′ 5″","x":0.93477,"y":0.65509}
    ]
  },
  "4.5 BHK South.webp": {
    width: 3840, height: 2160, top: "4.5 BHK South.webp",
    rooms: [
      {"label":"Toilet","dimensions":"6′ 0″ × 10′ 0″","x":0.63047,"y":0.1581},
      {"label":"Lobby","dimensions":"5′ 0″ × 10′ 0″","x":0.41367,"y":0.19028},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 0″","x":0.52318,"y":0.2125},
      {"label":"Toilet","dimensions":"4′ 5″ × 6′ 0″","x":0.29336,"y":0.35255},
      {"label":"Toilet","dimensions":"5′ 0″ × 5′ 3″","x":0.70326,"y":0.35856},
      {"label":"Toilet","dimensions":"6′ 0″ × 9′ 2″","x":0.21185,"y":0.40648},
      {"label":"Living Room/ Dining","dimensions":"22′ 9″ × 18′ 3″","x":0.51263,"y":0.42269},
      {"label":"Storage","dimensions":"5′ 0″ × 4′ 4″","x":0.70013,"y":0.46111},
      {"label":"Servant's Room","dimensions":"5′ 2″ × 9′ 2″","x":0.30859,"y":0.45532},
      {"label":"Toilet","dimensions":"5′ 7″ × 9′ 2″","x":0.77708,"y":0.45903},
      {"label":"Main bedroom","dimensions":"12′ 0″ × 18′ 3″","x":0.11849,"y":0.4912},
      {"label":"Bedroom","dimensions":"12′ 0″ × 18′ 3″","x":0.87344,"y":0.5},
      {"label":"Bedroom","dimensions":"11′ 0″ × 12′ 6″","x":0.30964,"y":0.65139},
      {"label":"Kitchen","dimensions":"11′ 0″ × 9′ 2″","x":0.7401,"y":0.66736},
      {"label":"Toilet","dimensions":"5′ 0″ × 9′ 10″","x":0.22734,"y":0.72662},
      {"label":"Balcony","dimensions":"12′ 0″ × 4′ 9″","x":0.14076,"y":0.76042},
      {"label":"Balcony","dimensions":"12′ 0″ × 4′ 9″","x":0.88398,"y":0.77662},
      {"label":"Deck","dimensions":"22′ 9″ × 7′ 5″","x":0.51654,"y":0.80926},
      {"label":"Dry balcony","dimensions":"11′ 0″ × 3′ 0″","x":0.7474,"y":0.8294}
    ]
  },
  "5.5 BHK East.webp": {
    width: 3840, height: 2160, top: "5.5 BHK East.webp",
    rooms: [
      {"label":"Deck","dimensions":"23′ 5″ × 5′ 0″","x":0.52669,"y":0.28056},
      {"label":"Toilet","dimensions":"6′ 0″ × 11′ 0″","x":0.26237,"y":0.32963},
      {"label":"Toilet","dimensions":"5′ 0″ × 11′ 5″","x":0.73984,"y":0.34213},
      {"label":"Balcony","dimensions":"4′ 0″ × 11′ 0″","x":0.07865,"y":0.38912},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 0″","x":0.66732,"y":0.39259},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 0″","x":0.35117,"y":0.39676},
      {"label":"Balcony","dimensions":"4′ 0″ × 11′ 0″","x":0.91719,"y":0.40764},
      {"label":"Bedroom","dimensions":"14′ 3″ × 11′ 0″","x":0.16523,"y":0.40509},
      {"label":"Main bedroom","dimensions":"13′ 0″ × 21′ 5″","x":0.84701,"y":0.42546},
      {"label":"Bedroom","dimensions":"13′ 0″ × 10′ 0″","x":0.15937,"y":0.51111},
      {"label":"Living Room","dimensions":"23′ 5″ × 16′ 8″","x":0.48151,"y":0.51458},
      {"label":"Toilet","dimensions":"7′ 4″ × 6′ 0″","x":0.30742,"y":0.55509},
      {"label":"Toilet","dimensions":"8′ 6″ × 6′ 0″","x":0.2401,"y":0.55903},
      {"label":"Toilet","dimensions":"11′ 0″ × 6′ 0″","x":0.72982,"y":0.56991},
      {"label":"Storage","dimensions":"8′ 10″ × 6′ 0″","x":0.66328,"y":0.56134},
      {"label":"Lobby","dimensions":"10′ 7″ × 4′ 4″","x":0.52643,"y":0.60046},
      {"label":"Servant's Rm","dimensions":"10′ 0″ × 5′ 7″","x":0.6013,"y":0.63264},
      {"label":"Kitchen","dimensions":"10′ 0″ × 10′ 5″","x":0.41068,"y":0.6787},
      {"label":"Toilet","dimensions":"4′ 8″ × 7′ 5″","x":0.63229,"y":0.7375},
      {"label":"Dry balcony","dimensions":"10′ 0″ × 3′ 3″","x":0.4112,"y":0.77986}
    ]
  },
  "East Duplex Lower.webp": {
    width: 3840, height: 2160, top: "East Duplex Lower.webp",
    rooms: [
      {"label":"Deck","dimensions":"23′ 5″ × 5′ 0″","x":0.51055,"y":0.25347},
      {"label":"Toilet","dimensions":"6′ 0″ × 11′ 0″","x":0.74961,"y":0.3169},
      {"label":"Family Room","dimensions":"16′ 4″ × 15′ 0″","x":0.25846,"y":0.33681},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 0″","x":0.67135,"y":0.3912},
      {"label":"Bedroom","dimensions":"14′ 3″ × 21′ 5″","x":0.11979,"y":0.43843},
      {"label":"Main bedroom","dimensions":"14′ 3″ × 21′ 5″","x":0.86719,"y":0.45926},
      {"label":"Living Room / Dining","dimensions":"23′ 9″ × 16′ 8″","x":0.47747,"y":0.475},
      {"label":"Powder toilet","dimensions":"6′ 0″ × 6′ 0″","x":0.30911,"y":0.56227},
      {"label":"Storage","dimensions":"6′ 0″ × 6′ 0″","x":0.69844,"y":0.56551},
      {"label":"Toilet","dimensions":"9′ 10″ × 6′ 0″","x":0.25234,"y":0.58958},
      {"label":"Toilet","dimensions":"9′ 10″ × 6′ 0″","x":0.79063,"y":0.58495},
      {"label":"Lobby","dimensions":"10′ 7″ × 4′ 4″","x":0.51849,"y":0.625},
      {"label":"Kitchen","dimensions":"10′ 0″ × 10′ 5″","x":0.60872,"y":0.69005},
      {"label":"Dry balcony","dimensions":"10′ 0″ × 3′ 3″","x":0.60938,"y":0.80417}
    ]
  },
  "East Duplex Upper.webp": {
    width: 3840, height: 2160, top: "East Duplex Upper.webp",
    tagSides: ['up','up','left','up','right','right','down','down','down','down','up'],
    rooms: [
      {"label":"Toilet","dimensions":"6′ 0″ × 11′ 0″","x":0.74258,"y":0.33264},
      {"label":"Study","dimensions":"6′ 5″ × 15′ 0″","x":0.24635,"y":0.35301},
      {"label":"Bedroom","dimensions":"10′ 0″ × 11′ 0″","x":0.65938,"y":0.38727},
      {"label":"Bedroom","dimensions":"14′ 3″ × 21′ 5″","x":0.14896,"y":0.43843},
      {"label":"Main bedroom","dimensions":"14′ 3″ × 21′ 5″","x":0.83099,"y":0.45046},
      {"label":"Family Room","dimensions":"10′ 0″ × 15′ 0″","x":0.34818,"y":0.47106,"tagOffset":-0.75},
      {"label":"Toilet","dimensions":"9′ 10″ × 6′ 0″","x":0.23893,"y":0.53542},
      {"label":"Toilet","dimensions":"6′ 0″ × 6′ 0″","x":0.32253,"y":0.54583},
      {"label":"Linen Store","dimensions":"6′ 0″ × 6′ 0″","x":0.69102,"y":0.56019},
      {"label":"Toilet","dimensions":"9′ 10″ × 6′ 0″","x":0.76823,"y":0.57616},
      {"label":"Library","dimensions":"10′ 0″ × 13′ 9″","x":0.58958,"y":0.62986}
    ]
  }
};
