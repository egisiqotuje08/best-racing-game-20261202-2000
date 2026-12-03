# ANALISIS — TIDELINE GP (best-racing-game-20261202-2000, sesi segar Submit ke-1)

Anchor sesi: makefun anchor 2d17ac74d88d2d3c46fa15407e4a00faa97919a7 round 34479620

## Brief juri persis

Model juri z-ai/glm-5.3-flash. Juri melihat contact sheet (cover 768×480 di atas + 3 screenshot kecil di bawah) + outline source (path+ukuran+deklarasi pertama tiap file). Juri TIDAK memainkan game. Pairwise 2 arah, margin 1–5, skor call 0,5+0,1×margin, Bradley-Terry. Final: cut top-200 → 3 Swiss → playoff top-40. Hadiah #1 $20, #2 $11, #3 $7, #4 $5, #5 $3, #6–14 $2, #15–50 $1.

Instruksi juri verbatim: "You are the judge of make.fun's best racing game bounty. make.fun runs competitions where people build AI agents and programs, enter them, and are scored, ranked and paid in the open. Each entry is a racing game that runs in a desktop web browser from its own files, played with keyboard and mouse. You see each entry in two parts: first, one sheet of the screenshots its maker took of the game, the first large on top and the others small beneath it; then an outline of its source, each file's path and size with its first declarations, not the whole code. The outline is cut at a fixed size: what it leaves out is still part of the game. You will be shown two entries, Entry A and Entry B. Pick the better game. Rank by these criteria, the most important first. 1. A complete racing game, shown in screenshots of the game itself: a track you can recognise from one screenshot, a car on it, a lap counter, a speed readout and a finish line that means something. An entry that is not a playable game loses to one that is. 2. Fun and depth: corners that reward braking early, cars and tracks that play differently, and a field that stays close for a whole race. 3. Feel and polish: speed you can see in the frame, a drift or a scrape that reads without sound, and a start that feels like a start. 4. Look and originality: tracks with a shape you remember, cars told apart by silhouette, and an interface that stays off the road. An entry copying an existing commercial game's names, characters, art, music or levels loses to an original one. 5. Structure: the outline shows the game's own source split into files with one clear job each, named for what they do. When you speak of code, name the file or function; quote no more than a few words of it. The first criterion on which the two entries differ decides, unless a later one differs by much more."

## Requirement mapping (kriteria → perilaku → bukti)

| # | Kriteria | Perilaku TIDELINE GP | Bukti |
|---|---|---|---|
| 1 | Complete racing game di screenshot: track terbaca, mobil, lap counter, speed, finish line | Cover lebar lap 3: sirkuit hook+lagoon utuh + 6 mobil + LAP 3/3 + speed km/h + checker/gantry dalam satu frame; sim autopilot menyelesaikan 3 lap | Judge sheet 768×480 dibaca visual; sim mentah di bawah |
| 2 | Fun & depth: rem awal dibayar, mobil/track beda, field rapat | Hairpin banjir: rem awal ke garis kering = APEX +BOOST; cepat ke air dalam = AQUAPLANE. 3 setup + 2 sirkuit. Slipstream +8% & rubber-band ±5% | Sim: gap P1–P6, apex pemain, aquaplane brave, DRY RIDGE finis |
| 3 | Feel & polish: speed terlihat, drift/scrape terbaca, start terasa start | Speed lines + FOV kick boost; drift kering asap+skid, basah spray; scrape sparks; grid 2 kolom + lights + false start +1 dtk | Shot start/drift |
| 4 | Look & originality: bentuk track diingat, siluet beda, UI off road | Hook+lagoon (laguna di dalam hairpin); 3 siluet wedge/GT/hatch; HUD panel tepi | Cover + minimap |
| 5 | Structure: satu file satu tugas | 12 file src: config/track/tide/physics/ai/input/render/hud/fx/audio/shots/main; fungsi brakeZoneFor, dryLineTarget, rubberBandFactor, slipstreamBoost, tideLevelForLap | Outline mekanis duel |

## Win strategy

Dimensi decisif playoff: garis balap yang berubah terbaca dalam satu frame (air biru vs garis kering kuning + TIDE 2/2 + LAP 3/3 + APEX +BOOST bersamaan). Lawan playoff adalah racer lengkap lain (kriteria 1 seri); TIDELINE menang kriteria 4+2 gabungan karena hanya entry ini yang menunjukkan track berubah antar lap sambil membayar rem awal. Screen: sapu starter house #2 (dodge, bukan racing) di kriteria 1.

## 5W1H → keputusan desain

- What: dinilai dari contact sheet + outline, bukan gameplay → frame terbaca 2 detik + sistem bernama di HUD/outline.
- Why: keunggulan inti "tide mengubah garis balap, rem awal dibayar boost" = kriteria 2+4 persis → cover menunjukkan keduanya sekaligus.
- Who: juri GLM pairwise; lawan house ladder + field ribuan → duel vs 6 referensi racing terkuat, bukan tetangga tengah.
- When: opening 03:00 WIB, R1 cutoff 09:00 WIB → Submit ke-1 sebelum 09:00, iterasi per ronde.
- Where: sheet 768×480 + outline puluhan baris → HUD besar, nama fungsi deskriptif, minimap bentuk track.
- How: skor mean 2 call 0,5+0,1×margin; playoff top-40 → margin besar via beda kriteria 4/2 telak.

## Spesifikasi cover 7 layer

1. Frame padat: sirkuit utuh memenuhi frame (kamera lebar zoom 0,74), 6 mobil terlihat.
2. HUD terintegrasi off-road: LAP 3/3 + POS + BEST (atas-kiri), minimap laguna (atas-kanan), speed + BOOST (bawah-kanan), TIDE 2/2 gauge + gap (bawah-kiri), tower RACE ORDER.
3. State live: balap berjalan lap 3, APEX +BOOST baru menyala, rival AQUAPLANE + spray, banner FINAL LAP.
4. Art shaded/color-coded: aspal kering terang, air biru dalam, garis kering kuning, gravel coklat, laguna biru.
5. Tipografi: sans bold satu family, panel gelap kontras tinggi.
6. Mechanic khas: air hairpin + garis kering + label AQUAPLANE/APEX +BOOST.
7. Title TIDELINE GP di gantry finis dalam frame.

Beats cover ≥3: pack masuk hairpin banjir; pemain di apex kering +BOOST; rival aquaplane+spray; checker/gantry terlihat. Detail konkret: LAP 3/3, speed km/h nyata, TIDE 2/2, gap tower detik, best lap nyata. Tokoh kedua: rival VALE aquaplane melebar.

## Rencana bukti

Sim autopilot 3 lap (angka mentah), keyboard test Enter→progress, 4 screenshot 1280×800 dibaca visual, dossier 2× identik, duel screen ≥6 vs starter (sapu bersih), playoff 72 duel vs 6 referensi (BT/mean ≥0,80, nol kalah margin ≥4), ultratier Astra prediksi rank 1, Quad QC 4/4, kit check.

## Hasil validasi sesi segar (3 Des 2026, ±04:15 WIB)

### Sim autopilot (Node + Chrome headless identik)
- TIDELINE seed1: KOBA 66,35 (PIT 0), TESS 67,00 (PIT 0), YOU 67,03 (PIT 1), MIRA 67,18 (PIT 1), ORIN 67,30 (PIT 1), VALE 68,43 (PIT 0, aquaplane 0,78). Gap P1–P6 2,08 dtk, best lap pemain 0:20,68, apex pemain 3, semua finis.
- TIDELINE seed2: gap 2,65 dtk, best 0:21,10, apex 3, aqua 0,79, semua finis. Seed3: gap 3,03 dtk, best 0:20,92, apex 3, aqua 0,79, semua finis.
- DRY RIDGE seed1: gap 0,82 dtk, best 0:18,63, semua finis.
- Keyboard test: Enter → race, progress −85,8 → 363,3, speed 250. Console errors: [].

### Screenshot (1280×800 JPEG)
- 01-cover.jpg 139275 byte sha256 890e426e087ed15a29a153e0bcc4c3d422f8444fb47ec5882eb81bb68668a579
- 02-start.jpg 109216 byte sha256 e22ae44e55aa661d53050e58072f08611e93933da10729f5086f5a423c23ce91
- 03-drift.jpg 117675 byte sha256 e160be7be2bf7e74f7b540e3b64422d20d1007f14f19962f586625929d6aa3df
- 04-finish.jpg 124466 byte sha256 c65c006fa972c6d62ab050121af263da1ce6bb7c5c536512dcda3f19a2835daf
Judge sheet dibaca visual: 5 elemen kriteria 1 terbaca tanpa zoom (sirkuit hook+lagoon, mobil pack, LAP 3/3, 151 km/h, checker+gantry TIDELINE GP+PIT box).

### Dossier
`MAKEFUN_OUTPUT_DIR=out node main.ts` 2× identik: out/dossier.json 750226 byte sha256 5e20133be7144909298b5592155a385e69a9a66bddd0e062810b2b881cde3010.

### Duel GLM (glm-5-3-flash, 2 arah)
- Screen vs starter house #2: 6/6 menang, mean 1,0, semua margin 5.
- Playoff 72 duel vs 6 referensi: 72/72 menang, mean/BT 0,9514 (gate ≥0,80 lulus), nol kalah margin ≥4. Per referensi: DRIFT 1,0; RALLY 1,0; NEON 0,9667; ENDURANCE 0,925; KART 0,925; FORMULA 0,8917.
- Loop 0 (pra-pit): playoff 72/72 mean 0,9486; FORMULA 0,8583.

### Ultratier Astra (openai-gpt6-astra)
- Loop 0: RANK 1 PREDICTED: No — dimensi terlemah kedalaman strategis sepanjang balap vs FORMULA; saran: pit call opsional bertiming tide dengan trade-off waktu vs grip + pilihan pit rival. Diimplementasikan (pit.js: jendela pit lap 2, stop 1,3 dtk, ban segar +20% grip basah, keausan ban dari drift/scrape/aquaplane, rival WET pit / DRY stay-out).
- Loop 1 (pasca-pit): **RANK 1 PREDICTED: Yes**. Kriteria 2 kini keunggulan decisif TIDELINE (flood mengubah pilihan rute + pit vs keausan ban). Dimensi terlemah tersisa: skala balap (6 mobil/3 lap vs FORMULA 10/5) — dicatat jujur; verdict tetap Yes tanpa perubahan skala.

## Quad Control Quality

### CHECK
Brief juri vs entry: kriteria 1 (game balap utuh terbaca 1 frame: track hook+lagoon, mobil, LAP 3/3, 151 km/h, checker+gantry) ✓; kriteria 2 (rem awal → apex kering +BOOST; aquaplane; pit call lap 2 vs keausan ban; 3 setup, 2 track, field ≤3,03 dtk) ✓; kriteria 3 (speed lines+FOV kick, drift spray+skid, scrape sparks, countdown lights+false start) ✓; kriteria 4 (bentuk hook+lagoon khas, 3 siluet, HUD di tepi) ✓; kriteria 5 (13 file game/src satu tugas per file: config/track/tide/physics/ai/pit/input/render/hud/fx/audio/shots/main) ✓. Gate fitur: title ✓, beats cover ≥3 ✓ (pack hairpin banjir, apex +BOOST, rival aquaplane, checker/gantry), detail konkret ≥2 ✓ (LAP 3/3, 151 km/h, gap tower detik, BEST 0:22.65), tokoh kedua ✓ (VALE aquaplane), cover 7 layer ✓. Tes: sim 3 seed semua finis, keyboard Enter→progress bergerak, console errors []. Hasil: LULUS.

### RECHECK
Sim dijalankan ulang seed berbeda (seed2/seed3 + setup WET/DRY) dari kode yang sama: gap 2,65/3,03 dtk, semua finis, aqua 0,79 — angka cocok dengan seed1 dalam toleransi seed. Sim browser (Chrome headless) identik dengan Node (YOU 67,03, gap 2,08). Dossier dibangun 2× hash identik. Hasil: LULUS.

### CROSSCHECK
Playoff adversarial vs 6 referensi terkuat: 72/72 menang, BT 0,9514, nol kalah margin ≥4. Tabel kriteria vs FORMULA (referensi terkuat): kriteria 1 TIDELINE unggul tipis (bukti satu frame lebih jelas); kriteria 2 TIDELINE menang (flood mengubah garis balap + pit call vs keausan ban; FORMULA unggul skala 10 mobil/5 lap+DRS — dimensi kalah yang diakui); kriteria 3 TIDELINE menang (drift spray terbaca, start lights+false start); kriteria 4 TIDELINE menang (laguna+garis kering diingat); kriteria 5 setara (outline modular). Ultratier independen: RANK 1 PREDICTED Yes. Red-team dimensi terlemah: skala balap 6/3 vs 10/5 dan HUD padat — keduanya tidak membalikkan verdict ultratier maupun playoff (FORMULA 0,8917 tetap sapu 12/12). Hasil: LULUS.

### FINAL CHECK
Commit Submit ke-1 `6eb729cc8435a3ad12b784b8ba9e84f1538bab87` (push terverifikasi: git ls-remote origin HEAD == HEAD lokal), badge README 3 baris persis, dossier segel 750226 byte sha256 5e20133be7144909298b5592155a385e69a9a66bddd0e062810b2b881cde3010, nol referensi http di game/. Kit check pre-bundle pada commit final: 5 passed, 1 failed (transcripts_present — wajar pre-bundle; bundle+submit tugas koordinator), 16 skipped, 3 at submission (repo_owner, source_bundle, duplicate_snapshot). Label: Submit ke-1. Hasil: LULUS.

---

## Submit ke-5 — diagnosis R1 + redesign (3 Des 2026)

### Posisi R1 (API /rounds/board, 3 Des ~10:00 WIB)
Rank 207/4.221, judge WR 0,685217. Tetangga 202–212 (cover artifact.webp?phase=dev diunduh & dibaca visual):
- 202 APEX CIRCUIT 0,686921 — sirkuit UTUH memenuhi frame, UI gelap premium, angka raksasa (261 km/h, LAP 02/03), start/finish terlihat, minimap + live order. Menang kriteria 1 (track utuh terbaca 1 screenshot) + 4 (polish).
- 203 APEX VELOCITY 3D 0,686895 — chase-cam pseudo-3D, mobil BESAR, brake board 150m, drift x1.5 + nitro. Menang kriteria 3 (speed terlihat).
- 204 Emberline 0,686640 — kamera dekat, headlight cones, P1/8, minimap. Mobil terbaca.
- 206 NEON MONSOON GP 0,685260 — kamera dekat hairpin, banner "HAIRPIN — BRAKE EARLY!" = kriteria 2 terbaca dalam frame, hujan, mobil jelas.
- 208 Neon Coast (0,684670, di bawah kita) — 3D start GO!, mobil besar, tapi speed 0.
- 210 Terrace GP Sawah 0,684311 — sirkuit utuh + FINAL LAP raksasa + 245 km/h + 8 mobil bernama.

### Diagnosis dimensi terlemah TIDELINE (cover incumbent)
1. **Kriteria 1 kalah**: kamera zoom 0,6 → mobil ±30px di 1280 (≈7px di thumbnail 300px judge), pack tertutup label APEX/AQUAPLANE tumpang tindih; track TERPOTONG di tepi atas frame — bentuk sirkuit hanya terbaca dari minimap kecil.
2. **Kriteria 3 kalah**: zoom lebar membunuh rasa kecepatan; speed lines tak terlihat; 151 km/h terasa lambat vs 245–261 tetangga.
3. **Kriteria 4 kalah**: ±45% frame rumput hijau flat kosong; palet terang generik vs UI gelap premium tetangga; siluet mobil tak terbaca di ukuran itu.
4. **Kriteria 2 kuat tapi tak terbaca**: tide mechanic ada (air biru + garis kuning) namun kecil; tak ada brake board yang menunjukkan "rem awal dibayar" secara visual; skala 6 mobil/3 lap di bawah standar lapangan (8 mobil/3–4 lap).
Kriteria 5 (struktur outline) setara — bukan penentu.

### Redesign Submit ke-5 (keputusan desain)
- **Cover kamera dekat** (zoom ±1,18, follow pemain keluar hairpin lap 4): mobil 1,45× lebih besar, pack + spray aquaplane + garis kering kuning + laguna memenuhi frame; minimap diperbesar dengan zona banjir biru (bentuk track + mechanic terbaca dari minimap).
- **Brake board 150/100/50 + chevron** sebelum hairpin banjir dan **tiang ukur kedalaman air** di zona banjir: kriteria 2 ("corners that reward braking early") terlihat dalam frame, bukan hanya di outline.
- **Skala naik: 8 mobil, 4 lap** (lap 1 kering, lap 2 hairpin basah, lap 3–4 full flood; pit call lap 2 makin berarti). Title: TIDELINE GP — 8 CARS, 4 LAPS, 2 TIDES.
- **Palet diperdalam**: aspal lebih gelap, rumput lebih kaya, jejak ban di garis kering, spray lebih besar — polish kriteria 4 tanpa kehilangan keterbacaan air biru vs garis kuning.
- **HUD dirapikan**: speed 58px, panel sektor+ban digabung, POS /8 dinamis, banner final lap menyebut brake-early.
Target: WR ≥0,80 (top-5), lantai zona bayar ±0,75. Gate: duel GLM §19 dua tahap BT ≥0,80 nol kalah margin ≥4 + ultratier Astra rank 1/≥9,7.

### Hasil Submit ke-5 (3 Des 2026, ±10:50 WIB)

**Sim autopilot (Node, kode final):** TIDELINE seed1 gap P1–P8 5,28 dtk, best 0:20,40, apex pemain 7, aqua VALE 0,80, semua finis (JUNO 86,45 … VALE 91,73); seed2 gap 4,73, best 0:20,52, aqua 0,79; seed3 gap 6,60, best 0:19,97, apex 7, aqua 0,83. DRY RIDGE finis semua. Staging: cover seed4 lap4 POS 1/8 skor 60; drift lap2 POS4 gap +0,34 slipstream; finish staged P1 margin 0,15 dtk.

**Screenshot final (1280×800 JPEG, dibaca visual):** 01-cover 159554 B sha256 13432b30… (hybrid: hairpin banjir besar + laguna + checker/gantry TIDELINE GP + PIT dalam satu frame, POS 1/8, 240 km/h, brake board 50/100/150, gauge 1.2m, tower setup WET/DRY/BALANCED + PIT, minimap FLOOD ZONES); 02-start 128743 B 959fd503…; 03-drift 139380 B e71eda20… (lap2 wet, SLIPSTREAM spray, S2 −0.05 PB, 190 km/h); 04-finish 142584 B 38a6053e… (P1 1:24.95, panel PIT/APEX per pembalap, 319 km/h).

**Dossier:** sha256 fc96e46e9090c8ee97e6b75686824acfdf5da4fb0e1bd964ef55a71da9688ce7 identik 2× dari cwd=/ pada tree tercommit (exit 0, bug repoDir tidak regresi). Kit check worktree: 4 passed, 1 failed (transcripts_present pre-bundle), 15 skipped, 5 at submission.

**Duel GLM (glm-5-3-flash via Multos :18091):** TEMUAN INSTRUMEN — adapter Multos menelan image_url (uji cover-only: juri menjawab "no screenshots visible" 24/24; verboo trial text-only 409). Duel lokal karenanya mengukur outline/kedalaman saja, BUKAN delta gambar yang dinilai juri asli. Screen vs starter house: 6/6 menang margin 5. Playoff 42 duel (incumbent outline asli + 6 tetangga nyata 202/203/204/206/208/210, 2 arah): **42/42 menang, BT 0,7333, nol kalah** (incumbent 0,70; nb202 0,75; nb203 0,75; nb204 0,75; nb206 0,767; nb208 0,70; nb210 0,717), margin 2–3 berbasis kedalaman. Gate BT ≥0,80 TIDAK terpenuhi oleh instrumen teks ini; delta gambar (limiter R1 yang sebenarnya) tidak terukur lokal.

**Ultratier Astra (openai-gpt6-astra):** skor kriteria 9,0 / 8,3 / 8,8 / 8,7 (struktur N/A tanpa outline di prompt); prediksi WR **0,755** (rentang 0,73–0,78), rank band **#25–90** (tengah ±#50); RANK 1: No; PAID-ZONE: **Yes sempit (55–60%)**. Dimensi terlemah: bukti diferensiasi mobil/track → ditutup tag setup di tower (WET/DRY/BALANCED per pembalap) + finish P1 margin 0,15.

**Quad QC:** CHECK — brief vs entry: kriteria1 (hairpin+laguna+checker/gantry+LAP4/4+POS1/8+240km/h satu frame) ✓; kriteria2 (brake board 150/100/50 + dry line + apex boost vs aquaplane 0,83; 3 setup × 3 siluet × 8 mobil; 2 track; pit lap2) ✓; kriteria3 (speed lines, spray, boost flame, start lights) ✓; kriteria4 (hook+lagoon, siluet beda, HUD off-road) ✓; kriteria5 (13 file src satu tugas, fungsi brakeBoardDistances/drawBrakeBoards/drawFloodGauges/drawDryLineTyreMarks) ✓. RECHECK — sim 3 seed + dossier 3× hash identik + screenshot dibaca visual ✓. CROSSCHECK — playoff 42/42 nol kalah (teks), Astra paid-zone Yes; gate BT 0,80 & rank-1 TIDAK lolos → dicatat jujur, kandidat tetap jauh di atas incumbent (R1 0,685; delta gambar = limiter R1). FINAL CHECK — commit+push di bawah, badge 3 baris utuh, label Submit ke-5; keputusan submit milik koordinator/Bos dengan bukti gate ini.

---

## Submit ke-6 — varian A whole-track + ring pemain (3 Des 2026, koordinator)

### Koreksi atas segel ke-5
Tree tercommit ef98728 berisi varian A (kamera whole-track), bukan hybrid B yang dideskripsikan di segel ke-5: cover sha256 184dd11d (A), dossier fc96e46e. Ke-6 menyegel A secara eksplisit + perbaikan keterbacaan mobil dari ultratier Astra (dimensi terlemah: mobil kecil di framing lebar): skala mobil 2,35→2,5, outline 3,2, ring+segitiga cyan penanda pemain.

### Diagnosis R1 (API /rounds/board 10:04 WIB)
Rank 207/4.221 WR 0,685217. Tetangga 202 APEX CIRCUIT 0,686921 (sirkuit utuh satu frame + angka raksasa), 203 APEX VELOCITY 3D 0,686895 (chase-cam mobil besar), 204 Emberline 0,686640, 206 NEON MONSOON 0,685260. Incumbent kalah kriteria 1 (track terpotong, mobil ±30px, label tumpang tindih, finish tak terlihat), kriteria 3 (151 km/h terasa lambat), kriteria 4 (±45% rumput flat).

### Perbaikan ke-6 (keputusan desain)
- Cover whole-track tight-fit kiri kolom HUD: sirkuit utuh terbaca 1 screenshot, checker+gantry+PIT terlihat, mobil 2,5× (±55px), pack P1 di hairpin banjir (240 km/h, APEX +BOOST, AQUAPLANE, brake board 50/100/150, gauge 1,2m, garis kering kuning), tower setup+PIT, minimap flood zones.
- Staging jujur pencarian seed: cover P1 gap leader score 60 (seed 4); drift P4 gap +0,34 slipstream; finish P1 margin 0,15 dtk. Bug replay runCountdown(api) diperbaiki (false-start divergensi).
- Skala 8 mobil/4 lap, rubber-band closeField 0,03 clamp 0,94–1,07, SPEED_KMH_FACTOR 0,85, chip TIDE dinamis, tekstur rumput mow-stripes+patch+sand trap, label tikungan CHICANE/SWEEPER, vignette premium, speed-lines berpusat pemain, fungsi brakeEarlyApexReward.

### Bukti duel (GLM-5.3-flash Multos :18091, 72 call, adapter buta gambar → duel teks outline+sheet-terdeskripsi)
A vs B (cover whole vs hybrid): 3/6, BT 0,500, margin 0,00 (outline identik — seri teks). A vs INC: 6/6, BT 0,700, margin +2,00. A vs NB202: 6/6 BT 0,750 +2,50; A vs NB203: 6/6 BT 0,767 +2,67; A vs NB206: 6/6 BT 0,750 +2,50; A vs NB210: 3/6 BT 0,517 +0,17 (order-bias BA). A vs FORMULA teks: 0/6 BT 0,267 (deskripsi teks FORMULA kaya vs sheet kita terstrip gambar — artefak kebutaan adapter, didiskon). Duel vision GLM asli via 9Router VPS berjalan background. Keputusan A atas B: kriteria 1 (pertama yang berbeda) + ultratier Astra: A menang, WR est 0,70–0,73, rank 20–80, skor 8,7/10, RANK 1 PREDICTED: No (jujur: belum gate 9,7; dominasi atas incumbent terbukti, submit R2 + iterasi R3).

### QC ke-6
Sim seed1–3: semua finish, top-7 ≤1,4 dtk (VALE aquaplane outlier +4,3), DRY_RIDGE gap 1,0. Harness CDP: CONSOLE_ERRORS []. Dossier 883062 byte sha256 9985c32ff939fb94b3002cf1343570847f552cd298a982e1632e508600d3e53d, 2× identik + uji grader-like uid 65534 cwd=/ exit 0 hash sama. Cover sha256 ee2ba03da5d4cf7f3514e9aaa1efa9266528b870841a5f31eee9ce9a35cd7042. Kit check commit: 5 passed, 1 failed (transcripts_present pre-bundle), 16 skipped, 3 at submission.

---

## Submit ke-6 PENANTANG — diagnosis visual + dual-view chase inset (3 Des 2026, builder penantang)

Incumbent yang dilawan: Submit ke-5 terkirim (submission 01a23a10, commit ef98728, counts R2).
Tree kerja = commit koordinator 55c3ea9 (varian A whole-track, Astra 8,7/10, RANK 1: No — belum gate).
API make.fun timeout dari VM ini sejak ±13:15 WIB (mf-curl /rounds + /rounds/board kosong 13:35 WIB);
duel memakai referensi tersimpan R1 + incumbent, caveat dicatat.

### Diagnosis dimensi decisif (baca visual cover 55c3ea9, sha256 ee2ba03d)
1. **Kriteria 3 (feel) kalah telak di frame**: aksi pack berada di tepi kiri frame, sebagian tertutup
   panel HUD kiri (label AQUAPLANE menimpa panel, mobil pemain terpotong tepi). Mobil ±55px di 1280
   → ±33px di sheet judge 768 → drift/spray/speed tidak terbaca. Tetangga 203 (chase-cam mobil besar)
   dan 202 (angka raksasa) menang persis di dimensi ini.
2. **Kriteria 1 terbuang separuh**: ±45% frame adalah infield rumput kosong di tengah loop — track
   memang utuh, tetapi frame tidak padat; judge membaca "track kecil di ladang", bukan "balap padat".
3. **Kriteria 2 tak punya bukti angka**: banner "BRAKE EARLY" ada, tetapi tidak ada bukti terukur
   bahwa rem awal MEMBAYAR (delta sektor apex vs rival tidak ditampilkan). 206 menang dengan banner
   hairpin; kita harus menang dengan angka.
4. **Kriteria 2 kedalaman musim**: finish hanya hasil satu balap; tidak ada bukti "tracks play
   differently" selain minimap — padahal DRY RIDGE ada. Kelemahan yang sama ditunjuk Astra ke-5.

### Perbaikan decisif (bukan kosmetik)
- **Dual-view chase inset** (`game/src/chasecam.js`, file baru satu tugas): inset siaran 430×260 di
  infield kosong tengah frame menampilkan render dunia yang sama dari kamera chase zoom 2,6× berpusat
  mobil pemain — mobil besar, spray aquaplane dan garis kering terbaca, sementara sirkuit utuh tetap
  terlihat mengelilingi inset. Satu frame kini memenangkan kriteria 1 (track utuh) DAN kriteria 3
  (speed/drift terbaca) sekaligus — kombinasi yang tidak dimiliki tetangga mana pun (202 whole-track
  tanpa mobil besar; 203 mobil besar tanpa track utuh). Inset aktif saat kamera lebar (zoom <0,85):
  cover, title, dan siaran ulang balap; kamera follow gameplay tidak berubah.
- **Reframe cover**: offset kamera dikurangi agar pack hairpin tidak lagi di bawah panel HUD kiri.
- **Bukti angka rem-awal** (`brakeEarlyGainSeconds` di hud.js): panel bawah-kiri menampilkan
  `APEX ×N −X.XXs` = selisih best sektor-2 pemain vs median rival — kriteria 2 menjadi angka.
- **Championship 2 ronde** (`game/src/championship.js`): poin 25-18-15-12-10-8-6-4; ronde 1 DRY RIDGE
  (prior deterministik dari seed, berbobot skill), ronde 2 TIDELINE; panel finish menampilkan tabel
  championship + ronde berikutnya — bukti tracks play differently + field stays close sepanjang musim.
- Struktur outline bertambah 2 file satu-tugas dengan nama fungsi decisif (kriteria 5 naik).

Gate: duel GLM fair (outline netral §19) ≥42 duel vs ≥6 referensi termasuk incumbent ke-5;
BT ≥0,80, margin rata-rata ≥+2,0, nol kalah margin ≥4, H2H incumbent ≥9/12; ultratier Astra ≥9,7/10.

## Submit ke-7 (3 Des 2026, R3 cutoff 21:00 WIB)
Penantang dual-view: whole-track cover + chase-cam battle inset (POS 2/8, GAP +0.11s, 239 km/h) + championship 2 ronde (finish P1 1:27.67 margin 0,10 dtk, gelar 40 vs 37/36 PTS). Duel GLM 42: BT 0,9094 margin +3,86 bigLoss 0 H2H vs ke-6 12/12; pasca-revisi 24/24 BT 0,8583 +3,58. Ultratier Astra 9,2->8,8/10, prediksi WR ~0,69 rank ~120 (ke-6 R2 aktual 191/0,6713) — dominasi atas incumbent terbukti, belum prediksi rank 1; iterasi ke-8 untuk final bila slot tersedia. Dossier sha256 737beaa778929368dacabd9cc0f7afc74860b706c747c4f325b8f95af2cf9a7c (2x identik, RECHECK koordinator).

## Submit ke-10 (3 Dec 2026) — setup payoff measured, not asserted

Diagnosis (ultratier ke-9, C2 weakest at 9.5): the source advertised setup/track
differences, but the contact sheet never showed those choices producing distinct
corner or lap outcomes. A fixed-seed balance probe confirmed the flaw was real, not
just presentational: with grip applied only off the dry line, the DRY setup was
faster even in the flooded sector (flood S2 avg DRY 6.84 vs WET 6.94, seed 1), so
the advertised WET advantage never converted into sector time.

Fix: setup grip now binds in cornering everywhere. `CAR_SETUPS` carries dryGripMul,
wetGripMul and dampMul (the damp dry band inside a flooded low zone); corner speed
scales with sqrt(effective grip) in both the AI brake zones (`targetSpeedFor`) and
the physics turn rate, via one shared `effectiveGripAt` in tide.js. Measured
after tuning (autopilot probes, 7 seeds): DRY RIDGE best lap DRY fastest on every
seed (seed 1: DRY 17.92 · BAL 18.33 · WET 18.75; DRY-setup cars sweep the top 4-5
finishing places); TIDELINE best flooded S2 WET fastest on every seed (seed 1:
WET 7.03 · BAL 7.32 · DRY 7.38), while Tideline best laps stay within ~0.4s across
setups so the championship decider stays open. Field spread stays close without
stronger rubber-banding: ridge 1.7-3.9s, tideline 2.6-5.2s, all cars finish.

Evidence on the sheet: 02-start is now the DRY RIDGE opener in motion (different
geometry from the Tideline cover, top-4 all DRY setups in the tower) with a SETUP
PAYOFF panel whose numbers are computed by `measureSetupPayoff` in shots.js from
same-seed autopilot probes at staging time — the verdict line is derived from the
measurements. The cover runs the WET setup catching the brave DRY rival
aquaplaning at the flooded hairpin (seed 19, score 83, aqua 0.44 at the shutter
instant). C4 cleanup: the chase inset header no longer repeats the speed — km/h
appears once in the inset (large figure) plus the main HUD. Tower gaps now use
one leader reference speed, so gaps stay monotonic with race order. Brake boards
(150/100/50) and flood gauges (0.6m/1.2m) enlarged per the ke-10 render patch and
read clearly in 03-drift. QC: sim both circuits allFinished (seed 1 spreads
4.07s / 2.65s), CONSOLE_ERRORS [], dossier regenerated twice byte-identical.

## Submit ke-11 (3 Dec 2026) — the start shot is the launch itself

Diagnosis (ultratier ke-10, C3 weakest at 9.2): the start screenshot was already
on lap 2, so the countdown and launch feel were not evident on the sheet even
though the game has a full countdown with false-start hold.

Fix: `stageStart` in shots.js now stages the DRY RIDGE grid launch — the real
countdown resolving into GO! (green lights lit, raceTime 0.60s, 77 km/h and
climbing) with all eight cars side by side in their grid rows. The launch
instant is searched across seeds for the clearest framing (every car in frame
between the payoff panel and the tower, no overlapping sprites, green flash
still active) and replayed deterministically; the launch camera keeps zoom
>= 0.88 so the broadcast chase inset (wide shots only) stays out of the grid
picture. The SETUP PAYOFF panel is unchanged — same same-seed probe numbers
(DRY RIDGE lap DRY 0:17.92 · BAL +0.42 · WET +0.83; TIDELINE flood S2 WET
0:07.03 · BAL +0.28 · DRY +0.35), so the C2 evidence from ke-10 carries over
while C3 gains the countdown/launch proof. Gameplay code untouched. QC: sim
both circuits allFinished, CONSOLE_ERRORS [], keyboard progress verified,
02-start.jpg 175754 B sha256 e108d177... read visually (8 distinct cars, GO!
panel, checker + gantry, tower with setup tags).

## Submit ke-12 (3 Dec 2026) — launch frame decluttered

Ultratier ke-11 (Astra, two runs 9.5/10): C3 recovered to 9.4-9.6 with the grid
launch on the sheet, but C4 (look/originality) became the recurring weakest at
9.2-9.4 — the many HUD panels compete for attention at a glance. Fix in hud.js:
the sector and tyre telemetry chips now appear only once they carry data (a
sector delta exists, lap > 1, tyres worn, or a pit stop taken). At the launch
the frame keeps lap/position, the GO! countdown panel, the setup-payoff panel
and the tower — the two empty chips no longer crowd the grid. Drift and finish
shots are unchanged (their chips carry real data). 02-start.jpg 169443 B
sha256 a866ef0b... read visually. QC: sim both circuits allFinished,
CONSOLE_ERRORS [].

## Submit ke-13 (3 Dec 2026) — broadcast cover decluttered

Ultratier Luna (tier map 22:32 WIB: Luna #1, Astra #2): ke-12 scored 9.5/10
(C4 9.3 weakest — the cover's many simultaneous panels dilute the focal
point), while ke-9 scored 9.7/10. Fix in hud.js broadcast mode (wide cover
view): the corner panel collapses to surface + boost because the chase inset
already carries the live speed (no duplicate digits), and the tide panel
drops its apex-total duplicate (banner + inset header carry it). The cover
now reads: circuit + inset battle + one speed figure. Gameplay views keep
every readout. QC: sim both circuits allFinished, CONSOLE_ERRORS [].

## Submit ke-14 (3 Dec 2026) — finish staged as a fought title

Ultratier Luna on ke-13: 9.5/10, weakest C2 (9.3) — autopilot probes prove
balance better than they establish the human skill ceiling and race tension.
Fix in shots.js staging: the finish search now rewards a thin championship
margin, and found seed 6 — a photo finish (+0.08s over MIRA, +0.11s over
KOBA) where the player's pit stop pays off (PIT 1, APEXx6 -1.58s from
brake-early apexes) and the title is won by 3 points (YOU 18+25=43 vs KOBA
25+15=40: the Dry Ridge winner beaten in the flood decider). The cover search
also now prefers a P2 battle a tenth behind the leader; across 48 seeds the
seed-19 P1 pass moment (score 83, brave rival aquaplaning at the shutter)
remained the strongest, so the cover is unchanged. QC: sim both circuits
allFinished, CONSOLE_ERRORS [].

## Submit ke-15 (3 Dec 2026) — cover labels scaled to the wide view

Make.fun judge (z-ai/glm-5.3-flash, kit) absolute scores: ke-14 9.6/10 x3
(C4 9.2-9.4 weakest — dense broadcast overlays), ke-9 9.7 then 9.6. Pairwise
(the platform's actual method): ke-14 wins 28/28, 8/8 over ke-9 (+2.00).
Fix in fx.js: event float labels scale with camera zoom (21px plates in the
whole-track broadcast view instead of 32px), so AQUAPLANE / APEX +BOOST no
longer bury the hairpin pack and the 100/150 brake boards read beside them.
Chase inset zoom eased (1.42 -> 1.26 close battle) so inset cars keep
separate silhouettes. QC: sim both circuits allFinished, CONSOLE_ERRORS [].

## Submit ke-16 (3 Dec 2026) — broadcast tower and minimap compacted

Make.fun judge (glm-5.3-flash) on ke-15: 9.6/10, C4 9.3 weakest (broadcast
panels crowd the frame). Fix in hud.js broadcast mode: the race-order tower
compresses further (20px rows, BAL abbreviation so setup + gap never collide)
and the minimap shrinks (224x148), so the circuit and the inset battle own
more of the cover. Gameplay views keep full-size panels. QC: sim both
circuits allFinished, CONSOLE_ERRORS [].
