import test from "node:test";
import assert from "node:assert/strict";

import { matchPendingName } from "../src/filename-match.js";

const PHOTO = "https://scontent.cdninstagram.com/v/t51/p1080x1350/518273645_n.jpg?stp=dst-jpg&_nc_ht=a";
const VIDEO = "https://scontent.cdninstagram.com/o1/v/t16/f2/82002_1080p.mp4?efg=abc&_nc_ht=a";

const names = {
  [PHOTO]: "SnagShot/ig_someuser_ABC123xyz__01.jpg",
  [VIDEO]: "SnagShot/ig_someuser_ABC123xyz__02.mp4",
};

test("an exact URL matches", () => {
  assert.equal(matchPendingName(names, [PHOTO]), PHOTO);
  assert.equal(matchPendingName(names, [VIDEO]), VIDEO);
});

test("finalUrl is considered as well as url", () => {
  assert.equal(matchPendingName(names, [undefined, VIDEO]), VIDEO);
});

test("a re-signed URL still matches on its path", () => {
  // The query string authorises the fetch; the path identifies the object.
  // Video URLs are re-signed or redirected more often than images.
  const resigned = VIDEO.replace("efg=abc", "efg=COMPLETELY_DIFFERENT&bytestart=0");
  assert.equal(matchPendingName(names, [resigned]), VIDEO);
});

test("a redirect to another CDN host still matches on its path", () => {
  const redirected = VIDEO.replace("scontent.cdninstagram.com", "instagram.fedge1-1.fna.fbcdn.net");
  assert.equal(matchPendingName(names, [VIDEO, redirected]), VIDEO);
});

test("a different object does not match", () => {
  const other = VIDEO.replace("82002_1080p", "99999_720p");
  assert.equal(matchPendingName(names, [other]), null);
});

test("a download we never registered yields null, not a wrong name", () => {
  // Chrome asks about every download, including ones from other extensions
  // and ordinary page clicks. Guessing here would rename someone else's file.
  assert.equal(matchPendingName(names, ["https://example.test/report.pdf"]), null);
  assert.equal(matchPendingName({}, [PHOTO]), null);
});

test("missing or unparseable urls are handled, not thrown on", () => {
  assert.equal(matchPendingName(names, []), null);
  assert.equal(matchPendingName(names, [undefined, null]), null);
  assert.equal(matchPendingName(names, ["not a url"]), null);
});

test("photo and video of the same post resolve to their own names", () => {
  assert.match(names[matchPendingName(names, [PHOTO])], /_01\.jpg$/);
  assert.match(names[matchPendingName(names, [VIDEO])], /_02\.mp4$/);
});

// --- the path fallback is restricted to the CDN -------------------------

test("a third-party host never inherits a registered name by path", () => {
  // The worker is asked about EVERY download in the browser. Matching on path
  // alone would let an unrelated site's file be renamed and filed here just
  // by sharing a path with something SnagShot registered.
  const sameePath = "https://evil.test/o1/v/t16/f2/82002_1080p.mp4?efg=abc";
  assert.equal(matchPendingName(names, [sameePath]), null);
});

test("a lookalike domain does not qualify as the CDN", () => {
  // cdninstagram as the FIRST label, not the registrable domain.
  const lookalike = "https://cdninstagram.evil.test/o1/v/t16/f2/82002_1080p.mp4";
  assert.equal(matchPendingName(names, [lookalike]), null);
});

test("a non-https URL does not match on path", () => {
  const insecure = VIDEO.replace("https://", "http://");
  assert.equal(matchPendingName(names, [insecure]), null);
});

test("the restriction does not break a genuine cross-host CDN redirect", () => {
  // This is why the path fallback exists; it must still work.
  const redirected = VIDEO.replace("scontent.cdninstagram.com",
                                   "instagram.fedge1-1.fna.fbcdn.net");
  assert.equal(matchPendingName(names, [redirected]), VIDEO);
});

test("an exact URL match is unaffected by the host rule", () => {
  assert.equal(matchPendingName(names, [PHOTO]), PHOTO);
});

test("a registrable-domain lookalike does not qualify as the CDN", () => {
  // An earlier version of this check tested only that the second-to-last
  // label was "cdninstagram" or "fbcdn". Anyone can register cdninstagram.io
  // or fbcdn.co, so that check was satisfiable by an attacker.
  for (const host of ["evil.cdninstagram.io", "cdninstagram.io",
                      "fbcdn.co", "a.fbcdn.com", "notcdninstagram.com"]) {
    const url = `https://${host}/o1/v/t16/f2/82002_1080p.mp4?efg=abc`;
    assert.equal(matchPendingName(names, [url]), null, `${host} must be rejected`);
  }
});

test("a fully-qualified host with a trailing dot is the same host", () => {
  const fqdn = VIDEO.replace("scontent.cdninstagram.com", "scontent.cdninstagram.com.");
  assert.equal(matchPendingName(names, [fqdn]), VIDEO);
});
