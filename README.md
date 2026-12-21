# RG Opbouw Checklist

Web-app voor de opbouw van Roland-Garros: checklists per court, commentaar en gallery, shiftoverdrachten en Prep.

## Mappen

| Map | Inhoud | Online? |
|---|---|---|
| `app/` | De app zelf: HTML, JavaScript, CSS, service worker | Ja, dit is de map die gepubliceerd wordt |
| `app/images/` | Alle afbeeldingen, **versleuteld** (`.enc`) | Ja, maar onleesbaar zonder inloggen |
| `afbeeldingen/` | De originele afbeeldingen, niet in git | Nee, alleen op de Mac van de beheerder |
| `bronbestanden/` | Originele tekeningen (pdf), niet in git | Nee |
| `supabase/` | Database (`setup.sql`, `update-1.sql`, `update-2.sql`) en de functie voor pushmeldingen | Nee, in Supabase draaien/installeren |
| `google-sheet/` | Script voor de live coördinator-sheet | Nee, plakken in Google Apps Script |
| `tests/` | Test die het synchroniseren tussen telefoons nabootst | Nee |
| `tools/` | Lokale testserver en het versleutelscript | Nee |
| `archief/` | Oude bestanden, niet in git | Nee |

## Lokaal testen

```
python3 tools/serve.py
```

Open daarna http://127.0.0.1:8127.

Synchronisatietest: `node tests/sync.test.js`

## Bij elke wijziging aan de app

Verhoog `CACHE` bovenaan `app/sw.js` (bijv. `rg2027-v105` → `rg2027-v106`), anders blijven telefoons de oude versie tonen.

## Afbeeldingen toevoegen of wijzigen

Afbeeldingen staan versleuteld op de site, zodat niemand ze zonder wachtwoord kan zien.
De app haalt na inloggen de sleutel uit Supabase (tabel `app_secrets`, alleen leesbaar voor
ingelogden) en de service worker ontsleutelt de afbeeldingen op het apparaat.

1. Zet het bestand in `afbeeldingen/` (zelfde mappen als in de app, bijv. `afbeeldingen/galleries/foto/`).
2. Draai `node tools/versleutel-afbeeldingen.mjs`. Dat maakt `app/images/<pad>.enc`.
3. Verwijs in de app gewoon naar `images/<pad>` (zonder `.enc`).

De sleutel staat in `~/RG27-foto-sleutel.txt` (alleen op deze Mac) en in Supabase. Nooit in git.
De controle op GitHub weigert elke onversleutelde afbeelding of pdf in `app/`.

### Als iemand het team verlaat

Wie ooit heeft ingelogd, kan de afbeeldingssleutel bewaard hebben. Vervang daarom samen met het teamwachtwoord ook de sleutel:

1. Nieuwe sleutel maken (oude eerst wegzetten) en alles opnieuw versleutelen:
   `mv ~/RG27-foto-sleutel.txt ~/RG27-foto-sleutel-oud.txt`, dan een nieuwe maken met
   `(umask 077; node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("base64"))' > ~/RG27-foto-sleutel.txt)`,
   `rm tools/afbeeldingen-manifest.json` en `node tools/versleutel-afbeeldingen.mjs`.
2. In Supabase de waarde van `image_key` in `app_secrets` vervangen (zie `supabase/update-2.sql`).
3. Cacheversie in `app/sw.js` verhogen en publiceren. Apparaten halen bij de volgende start met internet de nieuwe sleutel op.
