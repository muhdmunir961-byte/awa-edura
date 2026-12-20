import test from "node:test";
import assert from "node:assert/strict";
import { EN_TEXT } from "../src/i18n/enText.js";
import { translateText } from "../src/i18n/domTranslate.js";
import { DICT } from "../src/i18n/translations.js";

test("English text dictionary covers UI body copy", () => {
  const keys = Object.keys(EN_TEXT);
  assert.ok(keys.length >= 450, `expected >= 450 entries, got ${keys.length}`);
  for (const k of keys) {
    assert.equal(k, k.trim(), "key must be trimmed");
    assert.ok(k.length >= 3, `key too short: ${k}`);
    const v = EN_TEXT[k];
    assert.equal(typeof v, "string");
    assert.ok(v.trim().length >= 2, `empty translation for ${k}`);
    if (v === k) {
      // Same spelling in English is fine (e.g. "Import CSV"); Indonesian words are not.
      assert.match(k, /^[A-Za-z0-9\s·/—+⌘]+$/, `untranslated entry: ${k}`);
      assert.ok(!/\b(dan|atau|yang|untuk|dengan|siswa|kelas|tidak|belum|sudah|hari|akun|nilai|murid|wali|guru)\b/i.test(k), `still Indonesian: ${k}`);
    }
  }
});

test("every base dictionary key has an English value", () => {
  for (const section of Object.keys(DICT.id)) {
    const idVal = DICT.id[section];
    if (typeof idVal === "string") {
      assert.ok(DICT.en[section] || EN_TEXT[idVal], `missing EN for ${section}`);
    } else if (idVal && typeof idVal === "object") {
      for (const sub of Object.keys(idVal)) {
        assert.ok(DICT.en[section]?.[sub] || EN_TEXT[idVal[sub]], `missing EN for ${section}.${sub}`);
      }
    }
  }
});

test("translateText translates only in English mode and keeps spacing", () => {
  const sample = "Tambah siswa";
  assert.equal(translateText("id", sample), sample);
  assert.equal(translateText("en", sample), EN_TEXT[sample]);
  assert.equal(translateText("en", `  ${sample}\n`), `  ${EN_TEXT[sample]}\n`);
  assert.equal(translateText("en", "Nama Siswa XYZ"), "Nama Siswa XYZ");
  assert.equal(translateText("en", ""), "");
});
