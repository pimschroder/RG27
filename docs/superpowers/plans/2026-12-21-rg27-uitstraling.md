# RG27 uitstraling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** De hele RG Opbouw Checklist krijgt de goedgekeurde RG27-uitstraling: een donkere kop met tijdlijn, tegels op het beginscherm, één stijl op alle pagina's en een nieuw inlogscherm. De werking verandert niet.

**Architecture:** De nieuwe stijl komt in een eigen stylesheet `app/rg27.css`, die na `style.css` wordt geladen en de oude regels overschrijft. De faselogica (rig, quali, toernooi) wordt een losse, testbare `app/phases.js`, in dezelfde stijl als `merge.js`. Alleen het beginscherm en het inlogscherm krijgen nieuwe HTML. De 45 andere pagina's houden hun HTML en veranderen via CSS plus een paar kleine JS-aanpassingen.

**Tech Stack:** statische PWA (HTML/CSS/vanilla JS), Supabase, service worker, Node `vm`-tests, Playwright voor visuele controle.

**Spec:** `docs/superpowers/specs/2026-12-21-rg27-uitstraling-design.md`. De goedgekeurde voorbeelden staan in `.superpowers/brainstorm/97402-1797847774/content/donker-tijdlijn.html` en `rg27-login-dark.html`. Neem kleuren en maten daaruit over.

## Global Constraints

- **Kleuren licht:**
  - achtergrond `#F4EFE6`;
  - tegel `#FFFFFF`, rand `#E8DCC8`;
  - tekst `#221A12`, zachte tekst `#857761`;
  - kop `#221A12`;
  - voortgang `#C2501E`, op donker `#E8835A`;
  - klaar `#2F7A3B`.
- **Kleuren donker** (`[data-theme="dark"]`):
  - achtergrond `#17110B`;
  - tegel `#241C14`, rand `#33291E`;
  - kop `#0F0B07`;
  - tekst `#F4EFE6`, zachte tekst `#A89A82`;
  - voortgang `#E8835A`.
- **Letters:**
  - Instrument Sans 400/500/600/700 voor alle gewone tekst, met `font-variant-numeric: lining-nums tabular-nums`;
  - Playfair Display 700/900 alleen voor titels;
  - DM Mono verdwijnt, ook uit de Google Fonts-link;
  - geen `text-transform: uppercase` met letter-spacing op labels.
- **Vormen:** tegels en kaarten 12px radius, 1px rand, geen schaduw. Balkjes 4–6px. Tikvlakken minimaal 44px.
- **Emoji blijven** in tegels, titels en kaarten.
- **Fasen:** rig 2027-04-26 t/m 2027-05-16, quali 2027-05-17 t/m 2027-05-22, toernooi 2027-05-23 t/m 2027-06-06.
- **Teksten:**
  - tegels: "Courts Video" 📹, "Courts Audio" 🎧, "Commentaar" 🎙️, "Gallery's" 🖼️;
  - brede balken: "Prep" 🧳, "Shift Overdracht" 📋;
  - kop: "RG27";
  - inlogknop: "Inloggen";
  - voetregel inlogscherm: "Gravity Media · Production".
- **Wat niet verandert:**
  - de werking van afvinken, sync, rollen, push, versleutelde afbeeldingen en admin;
  - de opslagsleutels (`courts`, `camck_*`, `gal_*` enz.).
- **Cache:** `CACHE` in `app/sw.js` gaat in elke taak die app-bestanden wijzigt één versie omhoog. Nu staat hij op `rg2027-v123`.
- **Tests:** `node tests/sync.test.js` blijft na elke taak "Alle tests geslaagd" geven.
- **Commits:** niet committen of pushen. Pim beslist dat zelf. Elke taak eindigt met een controle in plaats van een commit.

## Review Focus

1. **Een verwijderd element waar de JS nog naar verwijst.** Bijvoorbeeld `home-left`, `sync-status`, `last-update-label`, `admin-btn`, `admin-req-dot` of `od-home-todos`. Er mag geen enkele consolefout ontstaan en tellers moeten blijven werken. Taak 3 en 4 testen dit met een consolecontrole.
2. **Donkere modus op pagina's met eigen opmaak** (Shift Overdracht, admin, camera-tabellen, prep). Witte vlakken met witte tekst mogen niet voorkomen. Taak 7 controleert dit met een scan op leesbaarheid.
3. **Datums rond de fasegrenzen.** Op 25-04, 26-04, 16-05, 17-05, 06-06 en 07-06 moet de kop het juiste tonen, in lokale tijd en niet in UTC. Taak 1 test dit.
4. **De courtpagina die wordt geopend vanuit Courts Audio.** Titel en voortgang moeten Audio tonen en niet Camera. Taak 5 test dit.
5. **Een gallery zonder plattegrond of foto** (WHISPER, GFX, CCSR). Die toont geen lege tabbladen. Taak 6 test dit.

Hulpmiddel voor alle Playwright-controles: de app draait lokaal op `http://127.0.0.1:8127/` via `tools/serve.py`. Voor een nieuwe versie: service worker uitschrijven en de caches behalve `rg-key` wissen, dan opnieuw laden. Zonder inloggen kun je pagina's tonen met `document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===ID))`. Ingelogd testen doet Pim zelf of gebeurt via zijn sessie.

---

### Task 1: Fasen als losse, geteste module

**Files:**
- Create: `app/phases.js`
- Create: `tests/phases.test.js`
- Modify: `app/index.html` (script-tag vóór `app.js`)
- Modify: `app/sw.js` (STATIC + CACHE)
- Modify: `app/app.js` (`renderOdPhaseStrip`, rond regel 3884: gebruik `RG_PHASES` in plaats van de eigen lijst)

**Interfaces:**
- Produces:
  - `RG_PHASES`: een array met `{key:'rig'|'qual'|'tour', name:string, short:string, start:'YYYY-MM-DD', end:'YYYY-MM-DD'}`, waarbij `short` gelijk is aan `'Rig'|'Quali'|'Toernooi'`.
  - `rgPhaseState(now: Date)`, die teruggeeft:
    - `status: 'before'|'during'|'after'`;
    - `phaseIndex: number|null`;
    - `dayInPhase: number|null`, 1-based;
    - `phaseDays: number|null`;
    - `daysUntilRig: number`, 0 als de rig is begonnen;
    - `segments: number[]`: per fase hoeveel deel verstreken is, 0..1;
    - `marker: number|null`: de positie van vandaag over de hele balk, 0..1, alleen tijdens het evenement.
  - Rekenen in lokale kalenderdagen. Een dag telt als verstreken zodra hij begonnen is, dus op de eerste rigdag geldt `segments[0] = 1/21`.

- [ ] **Step 1: Schrijf `tests/phases.test.js`.** Laad `app/phases.js` met `vm.runInNewContext` en roep `rgPhaseState(new Date(y,m,d,12))` aan. Controleer:
  - 2026-12-21: `status 'before'`, `daysUntilRig 126`, `segments [0,0,0]`, `marker null`.
  - 2027-04-25: `before`, `daysUntilRig 1`.
  - 2027-04-26: `during`, `phaseIndex 0`, `dayInPhase 1`, `phaseDays 21`, `segments[0]` ≈ 1/21.
  - 2027-05-03: `during`, `phaseIndex 0`, `dayInPhase 8`.
  - 2027-05-16: `phaseIndex 0`, `dayInPhase 21`, `segments [1,0,0]`.
  - 2027-05-17: `phaseIndex 1`, `dayInPhase 1`, `phaseDays 6`.
  - 2027-06-06: `phaseIndex 2`, `dayInPhase 15`, `segments [1,1,1]`.
  - 2027-06-07: `status 'after'`, `segments [1,1,1]`, `marker null`.
  - Lokale tijd: `new Date(2027,3,26,0,30)` geeft al `during`, `dayInPhase 1`.
  - Print PASS/FAIL per controle zoals `sync.test.js`, en eindig met exit code 1 bij een fout.
- [ ] **Step 2:** Run `node tests/phases.test.js`. Verwacht: FAIL, want het bestand bestaat niet.
- [ ] **Step 3:** Maak `app/phases.js` met `RG_PHASES` en `rgPhaseState`, als globale declaraties zonder modules, net als `merge.js`. Laad het in `index.html` vóór `app.js` en zet `'./phases.js'` in `STATIC`. Laat `renderOdPhaseStrip` `RG_PHASES` gebruiken (de veldnamen `key/name/start/end` blijven gelijk) en verwijder daar de eigen fasenlijst. Zet CACHE op `rg2027-v124`.
- [ ] **Step 4:** Run `node tests/phases.test.js && node tests/sync.test.js`. Verwacht: alles PASS en "Alle tests geslaagd".
- [ ] **Step 5:** Controleer met Playwright dat de tijdlijn op de Shift Overdracht-pagina er hetzelfde uitziet als voorheen en dat er 0 consolefouten zijn.

### Task 2: Basisstijl `rg27.css` (kleuren, letters, donkere modus)

**Files:**
- Create: `app/rg27.css`
- Modify: `app/index.html:18-19` (fonts-link en stylesheet)
- Modify: `app/sw.js` (STATIC `'./rg27.css'`, CACHE `v125`)

**Interfaces:**
- Produces CSS-variabelen die alle latere taken gebruiken:
  - `--rg-bg`, `--rg-tile`, `--rg-line`;
  - `--rg-ink`, `--rg-soft`;
  - `--rg-head`, `--rg-head-ink`, `--rg-head-soft`, `--rg-head-track`;
  - `--rg-accent`, `--rg-accent-on-dark`, `--rg-done`;
  - `--rg-radius: 12px`;
  - `--rg-sans: 'Instrument Sans', system-ui, sans-serif`;
  - `--rg-serif: 'Playfair Display', Georgia, serif`.
- Daarnaast worden de oude variabelen (`--bg`, `--surface`, `--ink`, `--border`, `--clay`, `--green`, `--cream`) aan de nieuwe waarden gekoppeld. Zo krijgen bestaande regels in `style.css` en inline stijlen vanzelf de nieuwe kleuren.

- [ ] **Step 1:** Fonts-link: `family=Instrument+Sans:wght@400;500;600;700&family=Playfair+Display:wght@700;900`, zonder DM Mono. Voeg `<link rel="stylesheet" href="rg27.css">` toe na `style.css`.
- [ ] **Step 2:** Schrijf in `rg27.css`:
  - de variabelen voor `:root` en `[data-theme="dark"]` met de waarden uit Global Constraints;
  - `body` met `font-family: var(--rg-sans)` en de achtergrond;
  - een algemene regel die DM Mono vervangt: alle selectors in `style.css` die `'DM Mono'` noemen, krijgen hier `font-family: inherit`, `text-transform: none` en `letter-spacing: normal`. Verzamel die selectors met `grep -o "[^}]*DM Mono" style.css`.
  - titels (`h1`, `h2`, `.sub-title`, `.section-title`) in `var(--rg-serif)` zonder italic. `.sub-title em` wordt `font-style: normal`.
- [ ] **Step 3:** Verwijder inline `font-family: 'DM Mono'` in `index.html` (11 keer) en in `app.js` (19 keer). Elke vervanging wordt `inherit`, of de regel verdwijnt.
- [ ] **Step 4: Controle met Playwright, licht en donker.** Op alle 47 pagina's: elk zichtbaar element met tekst heeft een berekende `font-family` zonder "DM Mono".
  ```js
  [...document.querySelectorAll('body *')].filter(e=>getComputedStyle(e).fontFamily.includes('DM Mono')).length === 0
  ```
  En `node tests/sync.test.js` slaagt.

### Task 3: Beginscherm: donkere kop met tijdlijn en tegels

**Files:**
- Modify: `app/index.html:67-120` (de inhoud van `#page-home`)
- Modify: `app/app.js`:
  - `DASH_CARDS` (rond regel 2623);
  - `buildDash`;
  - het home-gedeelte van `_doRefresh` (rond regel 2580-2600);
  - `updatePrepCard` (rond regel 2504);
  - de Shift Overdracht-thuiskaart.
- Modify: `app/rg27.css` (sectie "Beginscherm")
- Modify: `app/sw.js` (CACHE `v126`)

**Interfaces:**
- Consumes: `rgPhaseState`, `RG_PHASES` (Task 1) en de variabelen uit Task 2.
- Produces:
  - `renderHomeHead(done: number, total: number): void`, dat `#home-head` vult;
  - de element-id's `home-head`, `home-timeline`, `home-head-line`, `home-total` en `home-avatar` (Task 4 hangt het menu aan `#home-avatar`).

- [ ] **Step 1: Nieuwe HTML van `#page-home`, in de volgorde van het voorbeeld.**
  - `<header class="rg-head" id="home-head">`:
    - een rij met `<span class="rg-mark">RG27</span>` en `<button id="home-avatar" class="rg-avatar">` met daarin `#user-bar-avatar` en `#logged-in-user`;
    - `<div id="home-timeline">`;
    - `<div class="rg-head-line"><span id="home-head-line"></span><span id="home-total"></span></div>`.
  - `<main>` met:
    - Prep als `.rg-row` (id's `prep-home-card`, `prep-home-bar`, `prep-home-pct` blijven);
    - `<div class="rg-tiles" id="dash-grid">`;
    - `#home-done-msg`;
    - Shift Overdracht als `.rg-row` (id's `od-badge`, `od-home-todos`, `od-home-sub`, `od-home-count` blijven).
  - Weg:
    - `.rg-badge`, `h1`, `.header-year`, `.user-bar`, `.progress-wrap`, `.stats-bar`;
    - de zichtbare knoppen 🔒 🌙 ↩, die in Task 4 terugkomen in het menu. Tot dan houden `#admin-btn`, `#sync-status` en `#last-update-label` een `hidden` container, zodat de JS blijft werken.
- [ ] **Step 2: `DASH_CARDS`.** Er komen vier tegels:
  - `{label:"Courts Video", icon:"📹", key:"courts", go:()=>{switchCourtTab('camera');goTo('page-courts')}}`;
  - `{label:"Courts Audio", icon:"🎧", key:"audio", go:()=>{switchCourtTab('audio');goTo('page-courts')}}`;
  - Commentaar;
  - Gallery's.

  `buildDash` maakt per kaart een `.rg-tile` met emoji, naam, groot percentage, "x van y" en een balkje. Bij 100% krijgt de tegel de klasse `is-done` en een groene balk. `keys` voor Courts valt weg, want elke tegel telt nu één sectie.
- [ ] **Step 3: `renderHomeHead(done,total)` in `app.js`.** Roep het aan vanuit `_doRefresh` op de plek waar nu `home-done`, `home-left`, `home-pct`, `home-bar` en `home-score-fill` worden gezet. Verwijder die regels en de afhandeling van `leftNum` (regel ~2592). De tekst komt uit `rgPhaseState(new Date())`:
  - `before`: `Rig begint over <b>N</b> dagen`, met "morgen" bij N=1;
  - `during`: `Nog <b>total-done</b> te doen`, en het label van de huidige fase wordt `"<short> · dag X van Y"`;
  - `after`: `Toernooi afgelopen`.
  - Rechts: `<b>done</b> / total`.
  - Tijdlijn: drie segmenten met `flex-grow` = het aantal dagen per fase, gevuld tot `segments[i]`, en het witte streepje op `marker`.
- [ ] **Step 4:** Schrijf de CSS voor `.rg-head`, `.rg-mark`, `.rg-avatar`, `.rg-timeline`, `.rg-head-line`, `.rg-tiles`, `.rg-tile`, `.rg-row` en `.is-done` naar het voorbeeld `donker-tijdlijn.html`, in licht en donker.
- [ ] **Step 5: Controle met Playwright op 390×844 en 1280×800.**
  - 0 consolefouten na 5 seconden, ook na het aanroepen van `refreshAll()`;
  - `#dash-grid .rg-tile` is 4 stuks, met de namen in de volgorde Courts Video, Courts Audio, Commentaar, Gallery's;
  - `#home-head-line` bevat "Rig begint over";
  - een screenshot naast `donker-tijdlijn.html` lijkt erop.
  - Met een nagebootste datum (`Date` overschrijven in `addInitScript` naar 2027-05-03) toont het faselabel "Rig · dag 8 van 21".
  - `node tests/sync.test.js` slaagt.

### Task 4: Avatarmenu (admin, donker, uitloggen, live, laatste update)

**Files:**
- Modify: `app/index.html` (menu-HTML in `#page-home`)
- Modify: `app/app.js`:
  - de admin-knop tonen/verbergen (rond regel 991);
  - `admin-req-dot` (rond regel 2958);
  - de sync-status (regels 9 en 2869);
  - `last-update-label` (regel 868);
  - de tekst van de donkere-modusknop (regel 1250).
- Modify: `app/rg27.css`
- Modify: `app/sw.js` (CACHE `v127`)

**Interfaces:**
- Consumes: `#home-avatar` (Task 3).
- Produces: `toggleHomeMenu(open?: boolean): void`.
  - Het menu `#home-menu` sluit bij een tik buiten het menu en bij Escape.
  - Het menu bevat:
    - `#admin-btn`, alleen zichtbaar voor admins, met daarin `#admin-req-dot`;
    - de donkere-modusknop met de tekst "Donkere modus" / "Lichte modus";
    - "Uitloggen";
    - onderaan klein `#last-update-label`.
  - `#sync-status` wordt een bolletje op de avatar: klasse `online` geeft groen, `offline` grijs. De tekst is alleen nog voor screenreaders (`aria-label`).
  - Als er admin-verzoeken zijn, staat er een rode stip op de avatar.

- [ ] **Step 1:** Zet de menu-HTML in de kop van het beginscherm. Hergebruik de bestaande id's, zodat `openAdminModal`, `toggleDark` en `logout` ongewijzigd blijven werken.
- [ ] **Step 2:** Maak `toggleHomeMenu` en laat de code die nu de tekst van `sync-status` en de knop 🌙/☀️ zet, de nieuwe vorm vullen.
- [ ] **Step 3: Controle met Playwright.**
  - Tik op de avatar: het menu is zichtbaar.
  - Tik op "Donkere modus": `data-theme` wordt `dark`. Tik er buiten: het menu sluit.
  - Escape sluit het menu ook.
  - Er zijn 0 consolefouten.
  - Voor een niet-admin is `#admin-btn` verborgen.
  - `node tests/sync.test.js` slaagt.

### Task 5: Kop op alle andere pagina's, plus Courts Video en Courts Audio

**Files:**
- Modify: `app/rg27.css` (sectie "Paginakop")
- Modify: `app/app.js`:
  - `switchCourtTab` (rond regel 4593);
  - de courtteller in `_doRefresh` (regel ~2522);
  - een nieuwe functie `labelGalleryFloors()`.
- Modify: `app/index.html`:
  - `#page-courts` (rond regel 186-200);
  - de label "Camera" in tabbladen en sectiekoppen, waar de gebruiker "Camera" ziet als naam van het onderdeel;
  - de terug-knoppen die naar `page-courts-select` wijzen.
- Modify: `app/sw.js` (CACHE `v128`)

**Interfaces:**
- Consumes: `GAL_FLOORS` (app.js, in `buildGallery`); verplaats het naar het hoogste niveau als het nu een lokale variabele is.
- Produces:
  - `switchCourtTab(tab: 'camera'|'audio')` zet:
    - de titel van `#page-courts` op "📹 Courts Video" of "🎧 Courts Audio";
    - de voortgangsbalk `#courts-bar` en `#courts-lbl` op de juiste sectie;
    - `document.getElementById('page-courts').dataset.tab`.
  - `_doRefresh` gebruikt `dataset.tab` om de juiste telling in `#courts-bar` en `#courts-lbl` te zetten.

- [ ] **Step 1: CSS voor alle `.sub-header`-koppen, zonder HTML te wijzigen.**
  - De kop is donker (`--rg-head`).
  - `.back-btn` wordt een ronde knop van 36px met "←". Verberg de tekst "Terug" visueel, maar houd hem voor screenreaders (bijvoorbeeld `font-size:0` met `::before` "←").
  - `.rg-badge` wordt een kleine zachte regel.
  - `.sub-title` wordt de Playfair-titel.
  - `.progress-wrap` direct onder de kop wordt in dezelfde donkere band getrokken, met de teller ernaast.
- [ ] **Step 2: Verdieping in de gallery-koppen.** `labelGalleryFloors()` zet voor elke `#page-gal-<KEY>` de tekst van `.rg-badge` op `"Gallery · " + verdiepingsnaam`. Roep het eenmalig aan na `buildGallery()`.
- [ ] **Step 3: Courts.**
  - Pas `switchCourtTab` aan volgens Interfaces.
  - De terug-knop van `#page-courts` gaat naar `page-home`.
  - De zichtbare naam "Camera" wordt "Video" in `#courts-tab-camera` (sectiekop) en in de subkoppen "📷 Camera Setup" (bijvoorbeeld regel 566). Het icoon wordt 📹.
  - `page-courts-select` blijft bestaan, maar er wijst niets meer naartoe.
- [ ] **Step 4: Controle met Playwright.**
  - Na `switchCourtTab('audio')` bevat de titel van `#page-courts` "Courts Audio" en is `#courts-lbl` gelijk aan de telling van sectie `audio` (`SECTIONS.find(s=>s.key==='audio')`).
  - Na `'camera'` toont hij "Courts Video" en de telling van `courts`.
  - `#page-gal-SM-AUDIO .rg-badge` toont "Gallery · 1e verdieping", en die van `#page-gal-NOVA-105` "Gallery · Buiten".
  - Op 10 willekeurige pagina's is de kop donker en de terug-knop rond.
  - `node tests/sync.test.js` slaagt.

### Task 6: Gallery-tabbladen Checklist / Plattegrond / Foto 2026

**Files:**
- Modify: `app/app.js` (`addGalleryPhotos` en `galTab`, rond regel 1340-1375)
- Modify: `app/rg27.css` (`.gal-tabs`)
- Modify: `app/sw.js` (CACHE `v129`)

**Interfaces:**
- Consumes: de bestaande `GAL_PHOTOS` en de `.court-map-wrap` per gallery-pagina.
- Produces:
  - `galTab(btn, which: 'list'|'plan'|'foto')`.
  - Het tabblad `list` toont de `.section` met de checklist.
  - De standaard is `list`.
  - Een tabblad komt er alleen als er inhoud voor is.
  - Is `list` het enige tabblad, dan komt er geen tabbalk.

- [ ] **Step 1:** Breid `addGalleryPhotos` uit:
  - de tabbalk komt bovenaan in `main`;
  - de checklist-sectie, de plattegrond (`.court-map-wrap`) en de foto's (`.gal-photos`) worden de drie panelen;
  - FFT (foto's zonder plattegrond) krijgt de tabbladen Checklist en Foto 2026.
- [ ] **Step 2: Controle met Playwright.**
  - `#page-gal-SM-AUDIO .gal-tabs button` toont de tabbladen Checklist, Plattegrond en Foto 2026, en de checklist is zichtbaar.
  - `#page-gal-FFT` toont Checklist en Foto 2026.
  - `#page-gal-WHISPER .gal-tabs` bestaat niet en de checklist met Julien en Dom is zichtbaar.
  - Klik op Plattegrond: de checklist is verborgen en de plattegrond zichtbaar.
  - De consoleteller voor afvinken op de checklist blijft werken (`count-gal-SM-AUDIO` verandert na een klik).

### Task 7: Checklist-items en pagina's met eigen opmaak

**Files:**
- Modify: `app/rg27.css` (de secties "Lijsten", "Shift Overdracht", "Admin", "Camera", "Prep")
- Modify: `app/index.html` en `app/app.js`, alleen voor inline stijlen met harde oude kleuren (`#2D5A1B`, `#C1440E`, `#8B2E07`, `#F5EDD8`, `#C9A84C`, `white`) die de nieuwe stijl of de donkere modus breken
- Modify: `app/sw.js` (CACHE `v130`)

**Interfaces:**
- Consumes: de variabelen uit Task 2.
- Produces: niets nieuws, alleen stijl.

- [ ] **Step 1: `.check-item`.**
  - Wit vlak, radius 12px, minimaal 44px hoog.
  - Een afgerond vinkvak van 22px.
  - Afgevinkt (`.checked` of de klasse die de code nu gebruikt; zoek die op in `buildSimpleList`): het vak wordt `--rg-done` met een wit vinkje, en de tekst `--rg-soft` en doorgestreept.
  - Toon wie het afvinkte en wanneer, waar de rij die gegevens al in de HTML heeft. Is dat niet zo, laat het dan weg en noteer het in het eindverslag.
- [ ] **Step 2:** Breng `.nav-item`, `.section-header`, `.dash-card` (overige plekken), `.od-*`, `.admin-*`, `.cam-*`, `.prep-*` en de modals in lijn met de tegelstijl: kleuren via variabelen, geen schaduw, radius 12px.
- [ ] **Step 3: Leesbaarheidsscan met Playwright, in licht en donker, op alle pagina's.** Voor elk zichtbaar tekstelement mag de kleur van de tekst niet bijna gelijk zijn aan de berekende achtergrond van de dichtstbijzijnde ouder met een achtergrond. Gebruik als drempel: luminantiecontrast < 3 is FAIL. Verwacht: 0 FAIL. Maak daarnaast screenshots van Shift Overdracht, admin, een camerapagina en Prep in licht en donker, en bekijk ze.
- [ ] **Step 4:** `node tests/sync.test.js` slaagt.

### Task 8: Inlogscherm

**Files:**
- Modify: `app/index.html` (`#page-login`, rond regel 37-66)
- Modify: `app/rg27.css` (sectie "Inloggen")
- Modify: `app/app.js`, alleen als `renderLoginTimeline()` nodig is
- Modify: `app/sw.js` (CACHE `v131`)

**Interfaces:**
- Consumes: `rgPhaseState`, `RG_PHASES`. Hergebruik de tijdlijnopbouw uit Task 3 door die als `buildTimeline(el: HTMLElement, state): void` beschikbaar te maken. Zet de functie in `phases.js` als die DOM-vrij kan blijven, anders in `app.js`.
- Produces: niets nieuws voor latere taken.

- [ ] **Step 1: HTML.**
  - Weg: `.login-badge`, `.login-logo` (🎾), de huidige titel en `.login-sub`.
  - Nieuw: `<div class="rg-login-mark">RG27</div>`, `<p>Opbouw · Stade Roland-Garros</p>` en de tijdlijn.
  - Het formulier blijft met alle id's: `login-name`, `login-pw`, het oogje, `doLogin`, de toegangsaanvraag en `login-sync-status`. Het formulier staat onderaan.
  - De knoptekst wordt "Inloggen". De voetregel blijft "Gravity Media · Production".
- [ ] **Step 2:** CSS naar `rg27-login-dark.html`: volledig donker, de velden `#2E251B` met rand `#43372A`, en de knop `#E8835A` met tekst `#221A12`.
- [ ] **Step 3: Controle met Playwright op 390×844.**
  - De naamkeuze bevat namen en het wachtwoordoogje wisselt van type.
  - Enter in het wachtwoordveld roept `doLogin` aan; stub het in de test en controleer de aanroep.
  - Er zijn 0 consolefouten.
  - Het screenshot lijkt op het voorbeeld.

### Task 9: Eindcontrole

**Files:**
- Geen nieuwe bestanden. Alleen herstel van wat deze controle vindt.

- [ ] **Step 1:** Run `node tests/phases.test.js && node tests/sync.test.js`. Verwacht: alles PASS.
- [ ] **Step 2:** Bekijk met Playwright alle 47 pagina's op 390×844 en 1280×800, in licht en donker. Er mogen 0 consolefouten zijn, geen element mag horizontaal buiten beeld vallen (`scrollWidth > clientWidth` op `body` is FAIL), en de DM Mono-scan uit Task 2 geeft 0.
- [ ] **Step 3:** Run `git grep -n "DM Mono" app/`. Verwacht: geen resultaten.
- [ ] **Step 4:** Controleer de CI-voorwaarden lokaal:
  - geen png/jpg/pdf in `app/`;
  - elke afbeelding waarnaar wordt verwezen heeft een `.enc`;
  - `sw.js` STATIC bevat `phases.js` en `rg27.css`.
- [ ] **Step 5:** Rapporteer aan Pim:
  - screenshots van het beginscherm (vandaag en een nagebootste 3 mei), het inlogscherm, een gallery-pagina en de donkere modus;
  - wat er afwijkt van de spec, en waarom.

  Niet committen of pushen.
