const { test } = require("node:test");
const assert = require("node:assert");
const axios = require("axios");
const { RSSParser, DiscordNotifier } = require("../dist/index.js");

const day = n => `2026-01-0${n}T00:00:00.000Z`;
const items = [3, 1, 2].map(n => ({ title: `a${n}`, isoDate: day(n) }));

async function run(lastCheck, failOn) {
  const sent = [];
  const cache = { loadLastCheck: () => lastCheck, saveLastCheck: () => {} };
  const notifier = {
    sendToDiscord: async article => {
      if (article.title === failOn) return false;
      sent.push(article.title);
      return true;
    },
  };
  const rss = new RSSParser(cache, notifier);
  rss.parser = { parseURL: async () => ({ items }) };
  await rss.checkRSSFeed({ name: "f", url: "u", webhook: "w" });
  return { sent, last: lastCheck.u };
}

test("初回は最新1件のみ送信する", async () => {
  assert.deepStrictEqual(await run({}), { sent: ["a3"], last: day(3) });
});

test("新着をすべて古い順に送信し、2回目は送信しない", async () => {
  const state = { u: day(1) };
  assert.deepStrictEqual(await run(state), { sent: ["a2", "a3"], last: day(3) });
  assert.deepStrictEqual((await run(state)).sent, []);
});

test("送信失敗した記事以降は既読にしない", async () => {
  assert.deepStrictEqual(await run({ u: day(1) }, "a3"), {
    sent: ["a2"],
    last: day(2),
  });
});

test("Discordの文字数上限に収め、400以外の失敗は再送対象にする", async t => {
  let body;
  const post = t.mock.method(axios, "post", async (_url, b) => void (body = b));
  const article = { title: "t".repeat(300), contentSnippet: "d".repeat(5000) };
  const send = () => new DiscordNotifier().sendToDiscord(article, "f", "w");
  assert.strictEqual(await send(), true);
  assert.strictEqual(body.embeds[0].title.length, 256);
  assert.strictEqual(body.embeds[0].description.length, 4096);
  for (const [status, expected] of [[400, true], [429, false], [500, false]]) {
    post.mock.mockImplementation(async () => {
      throw new axios.AxiosError("x", "x", null, null, { status });
    });
    assert.strictEqual(await send(), expected);
  }
});
