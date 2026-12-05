import test from "node:test";
import assert from "node:assert/strict";

import { dispatchDownloads } from "../src/download.js";
import { normalizePost } from "../src/normalize.js";
import { mixedCarouselPost, photoCarouselPost } from "./fixtures/posts.js";

const post = (raw) => normalizePost(raw).post;

/** Stand in for the chrome APIs, recording calls and their order. */
function stubChrome() {
  const order = [];
  const calls = [];
  const registered = [];
  const resolvers = [];

  globalThis.chrome = {
    runtime: {
      async sendMessage(message) {
        order.push("register");
        registered.push(message);
        return { ok: true };
      },
    },
    downloads: {
      download(options) {
        order.push("download");
        calls.push(options);
        return new Promise((resolve) => resolvers.push(resolve));
      },
    },
  };

  return {
    order, calls, registered,
    acceptAll: () => resolvers.forEach((resolve, i) => resolve(i)),
  };
}

/** Let registration settle and the download burst be issued. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

test.afterEach(() => { delete globalThis.chrome; });

test("names are registered before the first download starts", async () => {
  // Chrome asks what to call a file the instant the download begins. A name
  // registered after that point arrives too late to be used, which is how the
  // CDN's own name ended up on disk.
  const stub = stubChrome();
  const p = post(photoCarouselPost());

  const done = dispatchDownloads(p, p.items);
  await flush();
  stub.acceptAll();
  await done;

  assert.equal(stub.order[0], "register", "registration must come first");
  assert.deepEqual(stub.order.slice(1), ["download", "download", "download"]);
});

test("the registered names cover every dispatched url", async () => {
  const stub = stubChrome();
  const p = post(photoCarouselPost());

  const done = dispatchDownloads(p, p.items);
  await flush();
  stub.acceptAll();
  await done;

  const [message] = stub.registered;
  assert.equal(message.type, "remember-names");
  for (const options of stub.calls) {
    assert.equal(message.names[options.url], options.filename);
  }
});

test("each request carries the agreed path and no save-as prompt", async () => {
  const stub = stubChrome();
  const p = post(photoCarouselPost());

  const done = dispatchDownloads(p, p.items);
  await flush();
  stub.acceptAll();
  await done;

  for (const [i, options] of stub.calls.entries()) {
    assert.equal(options.filename, `SnagShot/ig_someuser_ABC123xyz__0${i + 1}.jpg`);
    assert.equal(options.saveAs, false);
    assert.equal(options.conflictAction, "uniquify");
    assert.match(options.url, /^https:\/\//);
  }
});

test("the promise settles only once every request is accepted", async () => {
  const stub = stubChrome();
  const p = post(photoCarouselPost());

  let settled = false;
  const done = dispatchDownloads(p, p.items).then(() => { settled = true; });

  await flush();
  assert.equal(settled, false, "must not settle while requests are outstanding");

  stub.acceptAll();
  await done;
  assert.equal(settled, true);
});

test("items with nothing to download are skipped, not sent empty", async () => {
  const stub = stubChrome();
  const p = post(mixedCarouselPost());
  assert.equal(p.items[2].max, null, "item 3 offers only an adaptive stream");

  const done = dispatchDownloads(p, p.items);
  await flush();
  stub.acceptAll();
  await done;

  assert.equal(stub.calls.length, 2);
  assert.equal(Object.keys(stub.registered[0].names).length, 2);
});

test("a video is dispatched at its own extension", async () => {
  const stub = stubChrome();
  const p = post(mixedCarouselPost());

  const done = dispatchDownloads(p, p.items);
  await flush();
  stub.acceptAll();
  await done;

  assert.match(stub.calls[0].filename, /_01\.jpg$/);
  assert.match(stub.calls[1].filename, /_02\.mp4$/);
});
