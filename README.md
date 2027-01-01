# Dam's Tech

Zouti rapid ki ede teknisyen jwenn bon direksyon ak bon pozisyon pou enstale
antèn Starlink, Canal+ ak lòt sèvis, san yo pa pèdi tan ap chèche siyal.

<!-- redeploy-trigger: 2026-12-27-v2 -->

Tout kalkil fèt **lokalman nan telefòn lan** (JavaScript pi, GPS + bousòl
telefòn nan) — done sèvis/satelit yo chaje soti nan fichye JSON lokal yo,
donk app la kontinye mache menm lè koneksyon entènèt fèb.

## Estrikti

- `index.html` — paj prensipal la (ekran chwa sèvis, chwa satelit, ekran
  antèn fiks, ekran syèl louvri).
- `style.css` — estil app la (tèm fonse, responsive, estil PWA).
- `app.js` — tout lojik: chaje done, GPS, bousòl/oryantasyon telefòn, kalkil
  Azimit/Elevasyon/Skew.
- `data/services.json` — lis sèvis yo (Starlink, Canal+, elatriye) — fasil
  pou ajoute jiska 20 sèvis.
- `data/satellites.json` — lis pozisyon satelit (jewostasyonè) yo, ak yon
  opsyon "pozisyon manyèl" pou antre longitid egzat la.
- `manifest.json` + `sw.js` — fè app la enstalab kòm PWA (Add to Home
  Screen) ak yon mòd offline debaz.

## Fonksyone (premye vèsyon)

1. **Ekran chwa sèvis** — itilizatè a chwazi ki sèvis l ap enstale.
2. **Antèn fiks (Canal+, elatriye)** — kalkil Azimit, Elevasyon ak Skew
   apati pozisyon GPS itilizatè a ak longitid satelit la (metòd vektè
   ECEF→ENU, pi solid pase fòmil klasik yo kont erè quadran). Yon bousòl
   vizyèl montre direksyon aktyèl la (ble) kont direksyon pou vize a
   (oranj), ak yon endikasyon "Aliyen ✓" lè diferans lan piti ase.
3. **Starlink / syèl louvri** — paske Starlink se yon rezo satelit ki pa
   gen yon pozisyon fiks, mòd sa a sèlman ede teknisyen an jwenn yon kote
   ki gen ase syèl louvri (bousòl + enklinèz telefòn, ak yon ti "kat" 360°
   ki make ki direksyon ki klè/bloke pandan l ap vire kò l).

## Egzanp done — IMPÒTAN

Valè longitid satelit yo nan `data/satellites.json` (eksepte opsyon "Lòt
pozisyon") se **egzanp sèlman**. Verifye ak founisè sèvis la (Canal+, elatriye)
ki pozisyon egzat pou itilize anvan enstalasyon reyèl, oswa itilize opsyon
"Lòt pozisyon" pou antre valè a dirèkteman.

## 3 pwochen etap

1. **Verifye baz la** — relouvri `data/services.json` / `data/satellites.json`
   ak `app.js` pou konfime fòmil kalkil yo ak lis sèvis yo bon.
2. **Teste deyò sou telefòn** — tcheke lekti GPS, degre bousòl la, ak
   kalibrasyon (lwen metal/fil elektrik).
3. **Pibliye yon ti vèsyon estab** — kenbe sèlman fonksyon ki mache online
   anvan nou ajoute lòt sèvis oswa plis detay (deteksyon obstak pa kamera,
   pa egzanp, ki ta ka vin nan yon vèsyon pita).

## Nouvo nan dezyèm vèsyon an

- **Ekran byenveni** ak yon ti animasyon radar (5-6 segon) lè app la louvri.
- **Vrè ikòn PNG** (192/512/maskable + apple-touch-icon) pou app la ka enstale kòm PWA
  reyèl sou Android ak iOS (icon SVG dinamik yo pa t ap pase kritè enstalasyon Chrome).
- **Sib/bullseye 2D** pou mòd antèn fiks: yon pwen ki montre erè Azimit (gòch/dwat) ak
  Elevasyon (anwo/anba) ansanm, pi fasil pou aliyen pase 2 bar separe.
- **Kadran Skew** ki montre vizyèlman ki wotasyon pou bay LNB a.
- **Mòd "Idantifye Satelit nan Syèl la"**: montre tout pozisyon (jewostasyonè) ki vizib
  kounye a apati pozisyon GPS ou, epi make pozisyon ki pi pre direksyon w ap vize a — itil
  pou idantifye oswa verifye yon pwen nan syèl la.

## Twazyèm vèsyon — Etap 2 ak 3

**Etap 2 — Azimuth/Elevation/Skew verifye ak amelyore:**
- Fòmil Az/El/Skew la verifye ak plizyè senaryo (mande/testaj nimerik).
- Ajoute **koreksyon deklinezon mayetik**: bousòl telefòn nan vize Nò mayetik,
  men Azimit kalkile a baze sou Nò vrè — san koreksyon sa a, ta gen yon erè
  sistematik 4-6° nan Ayiti. Itilizatè a ka ajiste valè a nan ⚙️ Paramèt.
- Ajoute **lisaj (smoothing)** pou bousòl ak enklinèz la, pou valè yo pa tranble.
- Ajoute **presizyon GPS** vizib an tan reyèl ak yon avètisman si l twò fèb (>20m).

**Etap 3 — Sky View amelyore:**
- Chak direksyon (10°) kounye a kenbe pi ba ang kote syèl la te louvri, pa jis
  yon mak vre/fo sou yon sèl lekti.
- Grafik radyal la montre longè yon ba selon maj la (pi long = pi gwo maj
  anwo minimòm elevasyon an).
- Ajoute yon rezime (konbyen direksyon louvri/bloke/poko tcheke) ak yon bouton
  "Rekòmanse Eskanaj la".
- *Deteksyon obstak otomatik pa kamera rete pou yon vèsyon pita* — pou kounye
  a, itilizatè a toujou gade ak je l pandan l ap swiv ang rekòmande a.

## Etap 4 — Satellite Explorer

- Bwat **rechèch** pou filtre pozisyon yo pa non, longitid oswa operatè.
- Chak pozisyon ka klike pou louvri yon **paj detay** (ti ikòn satelit, non,
  operatè, kalite òbit, altitid ak vitès òbital — konstan fizik pou GEO,
  pa yon mezi an tan reyèl — Azimit, Elevasyon, distans, ak lè kalkil la fèt).
- Done altitid/vitès yo se valè estanda pou **tout** satelit jewostasyonè
  (~35 786 km, ~3.07 km/s) — se fizik òbit la, pa done espesifik chak satelit.
  Pa gen swivi an tan reyèl (TLE) pou kounye a; sa rete pou yon pwochen faz
  si gen bezwen swiv satelit ki pa jewostasyonè.

## Etap 5 — Entèfas pwofesyonèl

- Ikòn SVG konsistan (pa emoji) pou chak sèvis sou ekran akèy la.
- Animasyon chajman (spinner) pandan n ap chèche GPS/bousòl.
- Ti tranzisyon (fade) ant ekran yo pou yon santiman pi fliyid.
- **Vibrasyon** lè antèn nan fenk rive aliyen (Azimit + Elevasyon ansanm),
  sou aparèy ki sipòte sa.

## Etap 6 — Nouvo meni prensipal (kategori)

- Ekran akèy la chanje: li pa yon senp lis sèvis ankò, se kounye a yon
  **meni prensipal ak 11 gwo kategori** (jan sa te espesifye):
  🛰️ Satellite Explorer, 🛠️ Installation & Device Center,
  📱 Device Knowledge Center, ⚙️ Component Knowledge Center,
  🔍 Smart Tech Diagnosis, 💻 Computer & Software Center,
  🌐 Network Center, 🛡️ Cybersecurity Center, 🎓 Tech Academy,
  🎧 Technical Support, ➕ More Services.
- **Satellite Explorer** ak **Installation & Device Center** mennen dirèkteman
  nan fonksyon reyèl yo deja genyen (chèche satelit, chwazi sèvis Starlink/
  Canal+/antèn pèsonalize).
- 9 lòt kategori yo se "**Vini talè**" pou kounye a — yo montre yon tit, yon
  kout deskripsyon, ak yon lis fonksyon ki planifye pou yo, san nou pa bati
  fo fonksyon. Sa fèt espre: chak kategori sa yo (Academy, AI Chatbot, QR
  Scanner, elatriye) ap mande yon vrè backend/sèvè pou videyo, kont itilizatè
  ak lòt done — yo ap vin aktive pita, etap pa etap.
- Chak kategori louvri nan **pwòp paj li** ak yon bouton "← Retounen" ki
  mennen tounen kote li te ye anvan an (egzanp: nan ekran chwa satelit, bouton
  retounen an mennen tounen nan Installation & Device Center, pa dirèkteman
  nan meni prensipal la).
- **Sant Administrasyon pa fè pati meni prensipal la** — li rete separe,
  jan sa te mande a.

## Etap 7 — Tech Academy (premye vèsyon)

- Kategori 🎓 Tech Academy nan meni prensipal la kounye a mennen nan yon
  vrè espas aprantisaj, pa yon paj "Vini talè".
- **Estrikti konplè ak kontni konplè**: 30 modil, 300 leson — **tout**
  gen vrè kontni konplè (gade `docs/tech-academy-curriculum.md` pou lis
  konplè tit yo): Baz enfòmatik, Sistèm operasyon, Lojisyèl ak zouti
  biwo, Antretyen aparèy, Rezo ak entènèt, Pwogramasyon, Repwogramasyon/
  firmwèr, Entèlijans atifisyèl, Chatbot, Opòtinite ekonomik, Telefòn/
  mobil, Materyèl enfòmatik, Entènèt/sèvis dijital, Grafik/konsepsyon
  dijital, Foto/son/videyo, Done/bazdone, Devlopman aplikasyon,
  Elektwonik/teknoloji entèlijan, Jesyon ak enstitisyon, Karyè ak
  inovasyon teknolojik, Word ak dokiman pwofesyonèl, Excel ak analiz
  estatistik, Rezo ak enfrastrikti, Kreyasyon sit entènèt, Devlopman
  aplikasyon enteraktif, Entèlijans atifisyèl ak otomatizasyon,
  Antretyen ak jesyon aparèy, Komès ak antreprenarya dijital, Teknoloji
  pou lekòl ak enstitisyon, Inovasyon ak pwojè pratik.
- **Nouvo fòma pi pwofon (v2)**: pa gen kesyon/egzamen ankò — chak
  leson kounye a gen entwodiksyon, teyori (plizyè paragraf), mo kle,
  egzanp pratik detaye, etap pa etap (kote sa aplikab), pyèj pou
  evite, ak yon rezime, pou yon total **~5,000-7,000 karaktè pa
  leson**. Modil 1-16 (110 leson) deja nan nouvo fòma a; Modil 17-30
  (190 leson) toujou nan ansyen fòma kout la, ap konvèti pa gwoup.
- Seksyon "24 Bwat Kategori Leson" pa bati ditou pou kounye a — li rete
  nan plan pou yon pwochen faz (gade `docs/tech-academy-curriculum.md`).
- **Swiv pwogrè**: chak leson ka make "fini", konte pa modil, sove
  lokalman (localStorage) nan telefòn ou.
- **Kontinye kote w te rete**: ekran akèy Tech Academy a montre dènye
  leson ou te gade a, ak yon bouton pou ale tou dwat ladan.
- **Favori**: fonksyon pou make yon leson kòm favori (localStorage).
- **Rechèch**: filtre modil/leson pa tit.
- *Sant Administrasyon* (kreye/modifye/efase/pibliye leson, estatistik,
  jesyon videyo) **pa bati** — li mande yon vrè sèvè ak baz done pataje,
  sa k ap rete pou yon pwochen faz lè gen enfrastrikti pou sa.
- **Device Knowledge Center**: katalòg **100 aparèy enfòmatik fini**
  (10 kategori × 10 aparèy), nan `data/devices.json` — Òdinatè ak
  Akseswa, Rezo ak Entènèt, Satelit ak Antèn, Enprimant ak Eskanè,
  Telefòn ak Aparèy Mobil, Estokaj ak Sovgad, Sekirite ak Siveyans,
  Enèji ak Ekipman Sipò, Odyovizyèl ak Prezantasyon, Divès Aparèy
  Teknolojik — chak aparèy gen fonksyon, eksplikasyon itilizasyon, ak
  egzanp.
- Seksyon "24 Bwat Kategori" rete nan plan, dokimante nan
  `docs/tech-academy-curriculum.md`, pa bati ankò.

## Deplwaman

App sa a pa bezwen okenn backend/sèvè — li ka ale dirèkteman sou **GitHub
Pages** (ebèjman gratis, HTTPS enkli), oswa nenpòt lòt ebèjman estatik.
