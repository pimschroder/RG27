// Versleutelt alle afbeeldingen uit afbeeldingen/ (alleen op deze Mac, niet in git)
// naar app/images/<pad>.enc. Alleen de .enc-bestanden komen op de site; de app
// ontsleutelt ze pas na inloggen (sleutel staat in Supabase, alleen voor ingelogden).
//
// Gebruik:  node tools/versleutel-afbeeldingen.mjs
// Sleutel:  ~/RG27-foto-sleutel.txt (of RG_FOTO_SLEUTEL=/pad/naar/bestand)
//
// Formaat .enc:  "RGE1" (4 bytes) + IV (12 bytes) + AES-256-GCM ciphertext+tag
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { createHmac, randomBytes, webcrypto } from "node:crypto";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "afbeeldingen");
const OUT = join(ROOT, "app", "images");
const MANIFEST = join(ROOT, "tools", "afbeeldingen-manifest.json");
const KEYFILE = process.env.RG_FOTO_SLEUTEL || join(homedir(), "RG27-foto-sleutel.txt");
const EXT = /\.(png|jpe?g|webp|gif)$/i;

if (!existsSync(KEYFILE)) { console.error("Sleutelbestand niet gevonden: " + KEYFILE); process.exit(1); }
const raw = Buffer.from(readFileSync(KEYFILE, "utf8").trim(), "base64");
if (raw.length !== 32) { console.error("Sleutel moet 32 bytes (base64) zijn"); process.exit(1); }
const key = await webcrypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);

// Vingerafdruk met de sleutel (HMAC), zodat het manifest niets over de afbeeldingen verraadt
const fp = buf => createHmac("sha256", raw).update(buf).digest("base64url").slice(0, 22);

const walk = dir => readdirSync(dir).flatMap(n => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : (EXT.test(n) ? [p] : []);
});

const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
const next = {};
let made = 0, kept = 0, removed = 0;

for (const file of walk(SRC)) {
  const rel = relative(SRC, file).split("\\").join("/");
  const plain = readFileSync(file);
  const f = fp(plain);
  const out = join(OUT, rel + ".enc");
  next[rel] = f;
  if (manifest[rel] === f && existsSync(out)) { kept++; continue; }
  const iv = randomBytes(12);
  const ct = Buffer.from(await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.concat([Buffer.from("RGE1"), iv, ct]));
  // Controle: direct terug ontsleutelen
  const back = Buffer.from(await webcrypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct));
  if (!back.equals(plain)) { console.error("Controle mislukt voor " + rel); process.exit(1); }
  made++;
}

// .enc-bestanden zonder bron opruimen, en nooit een onversleuteld bestand laten staan
for (const file of existsSync(OUT) ? readdirSync(OUT, { recursive: true }).map(n => join(OUT, n)) : []) {
  if (statSync(file).isDirectory()) continue;
  const rel = relative(OUT, file).split("\\").join("/");
  if (rel.endsWith(".enc") && !next[rel.slice(0, -4)]) { unlinkSync(file); removed++; }
  else if (!rel.endsWith(".enc")) { unlinkSync(file); removed++; }
}

writeFileSync(MANIFEST, JSON.stringify(next, null, 1) + "\n");
console.log(`Versleuteld: ${made}, ongewijzigd: ${kept}, verwijderd: ${removed}, totaal: ${Object.keys(next).length}`);
