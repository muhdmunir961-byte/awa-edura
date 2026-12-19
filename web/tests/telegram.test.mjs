import test from "node:test";
import assert from "node:assert/strict";
import { chatKindLabel, normalizeChatId, validateChatId } from "../src/lib/telegramChat.js";

test("channel username gets @ prefix, including t.me links", () => {
  assert.equal(normalizeChatId("sdnceng09"), "@sdnceng09");
  assert.equal(normalizeChatId("@sdnceng09"), "@sdnceng09");
  assert.equal(normalizeChatId("https://t.me/SDNCB09_Info"), "@SDNCB09_Info");
  assert.equal(normalizeChatId("t.me/sdnceng09"), "@sdnceng09");
  assert.deepEqual(validateChatId("sdnceng09"), { ok: true, value: "@sdnceng09", kind: "channel" });
});

test("group / chatroom accepts supergroup -100 and normal negative group ids", () => {
  assert.equal(normalizeChatId("-1005312180288"), "-1005312180288");
  assert.deepEqual(validateChatId("-1005312180288"), { ok: true, value: "-1005312180288", kind: "group" });
  // normal Telegram groups report ids like -5312180288 from the bot's /id
  assert.deepEqual(validateChatId("-5312180288"), { ok: true, value: "-5312180288", kind: "group" });
});

test("plain numeric id is accepted as private chat and empty is allowed", () => {
  assert.deepEqual(validateChatId("123456789"), { ok: true, value: "123456789", kind: "private" });
  assert.deepEqual(validateChatId("   "), { ok: true, value: "", kind: "empty" });
  assert.equal(chatKindLabel("channel"), "Channel");
  assert.equal(chatKindLabel("group"), "Grup / chatroom");
});

test("garbage is rejected with a helpful message", () => {
  const res = validateChatId("bukan id!");
  assert.equal(res.ok, false);
  assert.match(res.error, /@username/);
});
