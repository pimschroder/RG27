# RG27: nieuwe uitstraling van de app

Datum: 21 december 2026. Voor: de RG Opbouw Checklist (rg27.nl). Goedgekeurde schermvoorbeelden staan in `.superpowers/brainstorm/97402-1797847774/content/` (lokaal, niet in git): `donker-tijdlijn.html`, `rg27-login-dark.html`.

## Waarom

De app is stukje bij beetje gegroeid. Elk blok heeft een eigen stijl (goud label, groene cijferbalk, kaarten met gekleurde rand links, overal kleine hoofdletters in typemachineletter) en samen is het druk. Pim wil voor 2027 één nieuwe uitstraling, van inlogscherm tot de laatste checklist.

Het doel is **overzichtelijk en meteen duidelijk wat er moet gebeuren**. Dat weegt zwaarder dan sfeer.

## Doelen

- Eén herkenbare stijl op alle pagina's.
- In één blik zien waar je staat en wat er nog moet gebeuren.
- Goed leesbaar op de telefoon, op het terrein, en 's avonds in de truck.

## Niet het doel

- De werking veranderen: afvinken, notities, synchronisatie, rollen, push, versleutelde afbeeldingen, Shift Overdracht-logica en de admin-functies blijven hetzelfde.
- De verdiepingskaart. Die is een apart project en blijft buiten de app.
- Nieuwe checklist-inhoud.

## Wat het niet mag worden

- Mooier maar trager of lastiger te bedienen met één hand.
- Een stijlwissel die het afvinken of de synchronisatie raakt.
- Kleine, lichtgrijze tekst die buiten in de zon niet te lezen is.

## Randvoorwaarden

- Statische PWA in `app/` (index.html, app.js, style.css, sw.js), gepubliceerd via GitHub Pages. Geen bouwstap, geen nieuwe bibliotheken.
- De cacheversie in `sw.js` gaat omhoog bij elke wijziging.
- Lettertypen komen al van Google Fonts. Er komt één letter bij (zie Stijl), de typemachineletter DM Mono valt weg.
- Afbeeldingen blijven versleuteld via `afbeeldingen/` en het script. Er komen geen nieuwe beelden bij.
- `node tests/sync.test.js` moet blijven slagen.
- Niets wordt gecommit of gepusht zonder dat Pim het vraagt.

## Aanpak

Bekeken:

1. **Gedeelde onderdelen vernieuwen (gekozen).** De 45 pagina's onder het beginscherm gebruiken dezelfde bouwstenen: `.sub-header`, `.back-btn`, `.rg-badge`, `.progress-wrap`, `.section-header`, `.check-item`, `.dash-card`, `.nav-item`. Die krijgen de nieuwe stijl. Het beginscherm en het inlogscherm worden opnieuw opgebouwd. De HTML van de overige pagina's blijft grotendeels staan.
2. **Alle pagina's opnieuw opbouwen vanuit JavaScript.** Netter, maar raakt de logica van afvinken en tellers in een app.js van 4800 regels. Te veel risico voor te weinig winst.
3. **Nieuwe stijl achter een schakelaar.** Niet nodig: de rig begint op 26 april 2027, er is tijd om lokaal te testen.

Pim liet de bouwkeuze aan Claude. Gekozen: 1.

## Ontwerp

### Stijl

- **Kleuren (licht):**
  - achtergrond `#F4EFE6`;
  - tegels wit `#FFFFFF` met rand `#E8DCC8`;
  - tekst `#221A12`;
  - zachte tekst `#857761`;
  - kopbalk `#221A12`;
  - voortgang oranje `#C2501E` (op donker `#E8835A`);
  - klaar groen `#2F7A3B`.
- **Kleuren (donkere modus):**
  - achtergrond `#17110B`;
  - tegels `#241C14` met rand `#33291E`;
  - kop `#0F0B07`;
  - tekst `#F4EFE6`;
  - zachte tekst `#A89A82`;
  - voortgang `#E8835A`.
  - De bestaande `data-theme="dark"`-schakelaar blijft. Alleen de waarden veranderen.
- **Letters:**
  - *Instrument Sans* (400–700) voor alle gewone tekst, cijfers, knoppen en labels, met cijfers van gelijke breedte;
  - *Playfair Display* alleen voor titels (RG27, paginatitels, kopjes);
  - DM Mono verdwijnt;
  - geen tekst meer in kleine hoofdletters met extra spatiëring.
- **Vormen:** tegels en kaarten hebben 12px afgeronde hoeken, een dunne rand en geen schaduw. Balkjes zijn 4–6px hoog.
- **Emoji blijven** als iconen in tegels, paginatitels en kaarten (Pim wil dat expliciet).

### Kop op het beginscherm

Een donkere balk (`#221A12`), van boven naar beneden:

- **Bovenste rij:**
  - links **RG27** in Playfair;
  - rechts de avatar (het eigen gezichtje van de gebruiker, zoals nu) met de naam;
  - een klein groen of grijs bolletje op de avatar voor live of offline (vervangt het "Live"-label).
- **Tijdlijn:** drie segmenten naar lengte.
  - Rig: 26 april t/m 16 mei, 21 dagen.
  - Quali: 17 t/m 22 mei, 6 dagen.
  - Toernooi: 23 mei t/m 6 juni, 15 dagen.
  - Daaronder de namen.
  - Voor de rig zijn alle segmenten leeg.
  - Tijdens het evenement kleurt het verstreken deel oranje en staat er een wit "vandaag"-streepje. De naam van de huidige fase wordt wit en vet, bijvoorbeeld "Rig · dag 8 van 21".
  - De datums staan al in `renderOdPhaseStrip()`. Hergebruik ze, niet dupliceren.
- **Regel daaronder:**
  - links, voor de rig: "Rig begint over **126** dagen";
  - links, daarna: "Nog **412** te doen";
  - na het toernooi: "Klaar" of iets vergelijkbaars, naar inzicht van de bouwer;
  - rechts het totaal "**2** / 1166".
- **Menu onder de avatar:** tik op de avatar en er opent een klein menu met
  - Admin, alleen voor admins; de rode stip voor verzoeken verhuist naar de avatar;
  - Donkere modus;
  - Uitloggen.
  - De losse knoppen 🔒 🌙 ↩ verdwijnen uit beeld. Hun functies (`openAdminModal`, `toggleDark`, `logout`) blijven.
- **Wat verdwijnt:**
  - het "Laatste update"-label;
  - de oude header met "Opbouw Checklist" en de grote 2027;
  - de aparte voortgangsbalk;
  - de groene cijferbalk (Voltooid / Resterend / Gereed);
  - de oplopende scorebalk.
  - "Laatste update" mag in het avatarmenu terugkomen als kleine regel.

### Inhoud van het beginscherm

Van boven naar beneden:

1. **Prep**: een brede balk met 🧳, de naam, een klein voortgangsbalkje en het percentage.
2. **Vier tegels in een vierkant**, elk met een emoji, naam, percentage in groot, "x van y" en een balkje:
   - 📹 **Courts Video**: het huidige Camera-deel, sectie `courts`, 886 punten;
   - 🎧 **Courts Audio**: sectie `audio`, 103 punten;
   - 🎙️ **Commentaar**;
   - 🖼️ **Gallery's**.
   - Een tegel die op 100% staat, krijgt een groene balk.
3. **Shift Overdracht**: een brede balk met 📋, de naam en rechts de status ("2 nieuw ›"). De bestaande badge en de lijst met openstaande punten blijven werken in de nieuwe vorm.

Tikken op Courts Video gaat direct naar `page-courts` met het camera-tabblad (`switchCourtTab('camera')`). Courts Audio gaat naar het audio-tabblad. De tussenpagina `page-courts-select` wordt niet meer vanaf het beginscherm gebruikt. Of die pagina blijft bestaan voor oude links of verdwijnt, beslist de bouwer, maar terug-knoppen die ernaar wijzen moeten naar het beginscherm gaan.

De boodschap "Terrain est prêt !" bij 100% en de avatarviering blijven, in de nieuwe stijl.

### Kop op alle andere pagina's

Dezelfde donkere balk in het klein:

- een ronde terug-knop met ←;
- daarnaast twee regels:
  - klein en zacht wat nu in `.rg-badge` staat, de plek, bijvoorbeeld "Gallery · 1e verdieping" waar dat bekend is, anders alleen "Gallery";
  - groot de paginatitel met emoji, in Playfair, zonder schuingedrukt;
- daaronder de voortgangsbalk van die pagina met "x van y" ernaast.

Dit kan grotendeels met CSS op de bestaande `.sub-header`- en `.progress-wrap`-opmaak. De verdieping in de kop van gallery-pagina's komt uit `GAL_FLOORS`.

### Gallery-pagina's

Drie tabbladen bovenaan: **Checklist**, **Plattegrond** en **Foto 2026**. Checklist staat standaard open. Een gallery zonder plattegrond of foto toont alleen de tabbladen die inhoud hebben. Zonder plattegrond en zonder foto zijn er geen tabbladen. Dit breidt het bestaande `galTab`-systeem uit.

### Checklist-items

- Wit vlak met afgeronde hoeken en een ruim tikvlak (minstens 44px hoog).
- Links een afgerond vinkvak.
- Afgevinkt: het vak wordt groen met een wit vinkje en de tekst zacht en doorgestreept.
- Rechts, als die informatie er al is, wie het afvinkte en wanneer.
- Notities en statuspillen blijven werken. Alleen hun stijl past zich aan.

### Inlogscherm

- Volledig donker (`#221A12`).
- Groot **RG27** in Playfair, daaronder "Opbouw · Stade Roland-Garros" en de tijdlijn.
- Onderaan:
  - de naamkeuze, die zichtbaar blijft (besluit van Pim);
  - het wachtwoordveld met oogje;
  - één oranje knop "Inloggen";
  - daaronder klein "Gravity Media · Production".
- Het tennisbal-icoon en het gouden label verdwijnen. De inlogwerking verandert niet.

### Overige pagina's

Admin, gebruikersbeheer, Shift Overdracht, Prep, Commentaar, Courts en de lijsten krijgen de nieuwe stijl via de gedeelde onderdelen. Waar een pagina eigen opmaak heeft (`.od-*`, `.admin-*`, `.cam-*`), brengt de bouwer die in lijn met de nieuwe kleuren en letters. Inline stijlen in index.html die oude kleuren of DM Mono afdwingen, worden opgeruimd.

## Keuzes van Claude (ter controle door Pim)

- Op de court-pagina's heet het tabblad "Camera" voortaan ook "Video", zodat het overeenkomt met de tegel "Courts Video". Interne sleutels (`courts`, `camck_*`) blijven ongewijzigd.
- Admin, Donkere modus en Uitloggen verhuizen naar een menu onder de avatar.
- Het "Live"-label wordt een bolletje op de avatar. "Laatste update" verhuist naar het avatarmenu.
- De groene cijferbalk (Voltooid / Resterend / Gereed) en de oplopende scorebalk van vorige week verdwijnen. De kop toont nu het totaal.
- Bij een afgevinkt item staat wie en wanneer. De app slaat dat al op (`user`, `ts`).
- Op gallery-pagina's staat het tabblad Checklist standaard open.

## Aan de bouwer

- De precieze CSS-opbouw, en of de oude regels in style.css worden herschreven of overschreven.
- De tekst na het toernooi.
- Of `page-courts-select` blijft bestaan.
- De animaties. Houd ze bescheiden: alleen bij het afvinken en bij het openen van het avatarmenu.
- Controle met Playwright op 390px breed en op desktop, in licht en donker, voor het beginscherm, inloggen, een court-pagina, een gallery-pagina, Shift Overdracht en het admin-scherm.
