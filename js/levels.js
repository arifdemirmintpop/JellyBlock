// Seviye verileri: { name, time, grid }
// Token formatı:
//   .       = Boş hücre
//   W       = Duvar
//   G/B/R/P/Y         = Tek renkli küp (4 kare aynı renk)
//   ABCD    = 4 harfli çok-renkli küp: TL=A, TR=B, BL=C, BR=D
//   G2      = Donmuş küp (buz sağlığı 2); ABCD2 de geçerli
var levels = [
    // BÖLÜM 1 — basit, tek renkli çiftler
    { name: 'BÖLÜM 1', time: 45, grid: [
        "W W W W W W W W",
        "W . . . . . . W",
        "W . G . . G . W",
        "W . . . . . . W",
        "W . B . . B . W",
        "W . . . . . . W",
        "W . R . . R . W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 2 — çok renkli küpler (üst/alt bölünmüş)
    { name: 'BÖLÜM 2', time: 60, grid: [
        "W W W W W W W W",
        "W . GGRR . . . . W",
        "W . . . . . . W",
        "W . GGRR . . . . W",
        "W . . . . . . W",
        "W . BBPP . . . . W",
        "W . . . BBPP . . W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 3 — köşegen renkli çiftler (8 token/satır)
    { name: 'BÖLÜM 3', time: 60, grid: [
        "W W W W W W W W",
        "W GBBG . . . . . W",
        "W . . . GBBG . . W",
        "W . W W . . . W",
        "W . W W . . . W",
        "W RYYR . . . . . W",
        "W . . . RYYR . . W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 4 — farklı renkler karışık (8 token/satır)
    { name: 'BÖLÜM 4', time: 75, grid: [
        "W W W W W W W W",
        "W GGRR . . . . . W",
        "W . . . . . . W",
        "W . . W W . . W",
        "W . . W W . . W",
        "W . . . . . . W",
        "W . . . GGRR . . W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 5 — 4 renk çiftleri
    { name: 'BÖLÜM 5', time: 90, grid: [
        "W W W W W W W W",
        "W G . B . R . W",
        "W . . . . . . W",
        "W . W . . W . W",
        "W . W . . W . W",
        "W . . . . . . W",
        "W R . G . B . W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 6 — donmuş küpler + çiftler
    { name: 'BÖLÜM 6', time: 60, grid: [
        "W W W W W W W W",
        "W G . . . G . W",
        "W . . W W . . W",
        "W . G1 . B . . W",
        "W . B . . G1 . W",
        "W . . W W . . W",
        "W B . . . B . W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 7 — çok renkli + donmuş (8 token/satır)
    { name: 'BÖLÜM 7', time: 75, grid: [
        "W W W W W W W W",
        "W GGRR . . . . . W",
        "W . . . . . . W",
        "W . GGRR . . . . W",
        "W . . . . . . W",
        "W . . . . . . W",
        "W . . . GGRR . . W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 8 — 3 farklı çift, dar koridor
    { name: 'BÖLÜM 8', time: 90, grid: [
        "W W W W W W W W",
        "W G . . . . G W",
        "W W . W W . W W",
        "W . . . . . . W",
        "W . . B B . . W",
        "W W . W W . W W",
        "W R . . . . R W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 9 — çok renkli karmaşık (8 token/satır)
    { name: 'BÖLÜM 9', time: 100, grid: [
        "W W W W W W W W",
        "W GGRR . . . BBPP . W",
        "W . . . . . . W",
        "W . W W W W . W",
        "W . W . . W . W",
        "W . W W W W . W",
        "W BBPP . . . GGRR . W",
        "W W W W W W W W"
    ]},
    // BÖLÜM 10 — zorlu: 5 renk çiftleri + donmuş
    { name: 'BÖLÜM 10', time: 120, grid: [
        "W W W W W W W W",
        "W G . B . R . W",
        "W . . . . . . W",
        "W P . G2 . P . W",
        "W . . . . . . W",
        "W Y . Y . B . W",
        "W . . R . . . W",
        "W W W W W W W W"
    ]}
];

var SAMPLE_LEVEL = {
    name: 'Özel Level',
    time: 60,
    grid: [
        "W W W W W W W W",
        "W GGRR . . . . . W",
        "W . . . . . . W",
        "W . . W W . . W",
        "W . . W W . . W",
        "W . . . . . . W",
        "W . . . GGRR . . W",
        "W W W W W W W W"
    ]
};
