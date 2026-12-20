# RG Opbouw Checklist

Web-app voor de opbouw van Roland-Garros: checklists per court, commentaar en gallery, shiftoverdrachten en Prep.

## Mappen

| Map | Inhoud | Online? |
|---|---|---|
| `app/` | De app zelf: HTML, JavaScript, CSS, service worker | Ja, dit is de map die gepubliceerd wordt |
| `assets/` | Plattegronden, audioplannen en teamfoto's | Nee. Upload naar Supabase Storage, bucket `rg-assets` (zelfde mappen) |
| `bronbestanden/` | Originele tekeningen (pdf) waar de afbeeldingen uit komen | Nee |
| `supabase/` | Database (`setup.sql`, `update-1.sql`) en de functie voor pushmeldingen | Nee, in Supabase draaien/installeren |
| `google-sheet/` | Script voor de live coördinator-sheet | Nee, plakken in Google Apps Script |
| `tests/` | Test die het synchroniseren tussen telefoons nabootst | Nee |
| `tools/` | Lokale testserver | Nee |
| `archief/` | Oude bestanden, niet in git | Nee |

## Lokaal testen

```
python3 tools/serve.py
```

Open daarna http://127.0.0.1:8127. De server haalt `/images/...` uit `assets/`, zoals de app dat online uit Supabase Storage doet.

Synchronisatietest: `node tests/sync.test.js`

## Bij elke wijziging aan de app

Verhoog `CACHE` bovenaan `app/sw.js` (bijv. `rg2027-v105` → `rg2027-v106`), anders blijven telefoons de oude versie tonen.
Veranderen de afbeeldingen, verhoog dan ook `ASSET_CACHE`.
