import test from "node:test";
import assert from "node:assert/strict";
import { BOT_COMMANDS, BOT_COMMANDS_ROLE, botDeepLink, channelLink, normalizeLinkCode } from "../src/lib/tgLink.js";

test("link codes are upper-case alphanumeric, max 8 chars", () => {
  assert.equal(normalizeLinkCode(" ab-12 cd! "), "AB12CD");
  assert.equal(normalizeLinkCode("ABCD1234XYZ"), "ABCD1234");
  assert.equal(normalizeLinkCode(""), "");
});

test("bot deep link uses ?start=payload and strips @", () => {
  assert.equal(botDeepLink("@sdnceng_bot", "AB12CD"), "https://t.me/sdnceng_bot?start=AB12CD");
  assert.equal(botDeepLink("sdnceng_bot"), "https://t.me/sdnceng_bot");
  assert.equal(botDeepLink(""), "");
  assert.equal(channelLink("@sdnceng09"), "https://t.me/sdnceng09");
});

test("every role has a command set and all commands are in the catalogue", () => {
  const known = new Set([...BOT_COMMANDS.map((c) => c.cmd.split(" ")[0]), "/akun", "/murid", "/owner"]);
  for (const [role, cmds] of Object.entries(BOT_COMMANDS_ROLE)) {
    assert.ok(cmds.includes("/start"), `${role} needs /start`);
    for (const c of cmds) assert.ok(known.has(c.split(" ")[0]), `${role}: unknown ${c}`);
  }
  assert.ok(BOT_COMMANDS_ROLE.wali_murid.includes("/anak"));
});
