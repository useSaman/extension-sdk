# Signing

Algorithm: **Ed25519**. Public keys are the raw 32 bytes in base64 (44 characters). Signatures are 64 bytes in base64.

## What is signed

The UTF-8 bytes of this statement, with `\n` line endings and a final newline:

```
work-ext-v1
<id>
<version>
<sha256 of the .samanext file, lower-case hex>
```

Signing the id and version as well as the hash stops a valid package from being passed off as another app or
version. The signature goes into the release entry of `repository.json`.

## Keys

- Create a key **once per repository** and keep the private half in a secret store (for GitHub, a repository or
  environment secret). **Never commit it.** The example repository ignores `*.pem` and reads the key from the
  environment variable `SAMAN_EXT_SIGNING_KEY`.
- The public half goes into `keys` in `repository.json`.
- saman has no official repository yet, so no key ships inside it. The key of a repository is pinned by the instance
  when an administrator adds it: the instance shows the key's fingerprint (SHA-256 of the 32 raw bytes, hex,
  grouped in fours) so it can be compared with the one the maintainer publishes elsewhere.

## Rotation

1. Add the new key as `active`, mark the old one `retired`.
2. Sign new releases with the new key. Old releases keep their signature and the retired key stays listed.
3. Instances that pinned the old key ask an administrator to confirm the new key set.

If a key leaks: publish a new key, **re-sign every release you still want to offer**, list the hashes of anything
that was tampered with under `revoked`, and tell your users out of band. Instances cannot trust the leaked key any
longer once an administrator removes the repository or confirms the new set.

## Calls from saman to an app (HTTP apps)

At install, saman creates a random secret for the installation and shows it to the app through the `installed`
lifecycle call. Every later request from saman carries:

- `X-Saman-Install: <installation id>`
- `X-Saman-Timestamp: <unix seconds>`
- `X-Saman-Signature: sha256=<hex HMAC-SHA256 of "<timestamp>.<body>" with the secret>`

The `installed` call carries the secret in its body (`{"event":"installed","installation":…,"secret":…,"workUrl":…}`),
signed with that secret. An administrator connects the app once its settings are saved; a new server address needs
connecting again.

When a page calls `bridge.call('app.call', …)`, saman sends one **POST** to `baseUrl + uiPathPrefix + path`. The method,
query and body of the call and the person asking are inside the signed body, so the server can trust who is asking:

```json
{"event":"call","method":"GET","query":{"week":3},"body":null,"user":{"id":"…","displayName":"Ada Admin"}}
```

**Who is asking is not what they may see.** `query` and `body` come from the page: never decide access from an issue
key or board in them. Since Saman 0.6.0 a call made from a page on an issue or a board also carries `context`, which
saman adds after checking the person's rights (a person who may not see the place gets an error instead):

```json
"context":{"issue":{"id":"…","key":"WORK-12"},"workspace":{"id":"…","key":"WORK"},"can":{"write":true,"admin":false}}
```

`workspace` is the board, as in events (the page's own `project.id` is the id of the project around it). `issue` needs the scope `read:issue`; a board without an issue needs `read:project`. A page
that belongs to no place (a `userPages` entry) has no `context`: give out only what belongs to `user.id` there.

`user.email` is only included if the app was granted `read:user`. Redirects are not followed, the answer is cut at
1 MiB, and an address on an internal network is only reached if the administrator agreed to that for this app.

The app rejects timestamps older than five minutes and compares signatures in constant time. The secret is stored
encrypted by saman and never put in a manifest or a repository.

## Events

An HTTP app that lists events in `contributes.events` and an `eventsPath` gets each of them as a signed POST to
`baseUrl + eventsPath` (no `uiPathPrefix`), with the same three headers plus `X-Saman-Event: <name>`. It must hold
`events:receive` and the scopes for the data: `read:issue` for the issue events, `read:issue` and `read:comment` for
`comment.created`. The body is small and signed:

```json
{"event":"issue.created","occurredAt":"…","workspace":{"id":"…"},"issue":{"id":"…","key":"WORK-12","title":"…"},
 "actor":{"id":"…"},"change":{}}
```

`issue.updated` has `change: {field, old, new}`, `issue.stage_changed` has `{from, to}` (stage names),
`comment.created` has `{commentId}`. Read more through the bridge or the API if the app was granted the scopes.

Answer with any 2xx. Events are delivered by a background job, not inside the request that caused them: a server that
fails is tried again after 30 s, 2 min, 10 min, 1 h and 6 h, then the event is dropped; a 4xx (other than 408 and 429)
is not tried again. Delivery is at least once and not ordered, so use the event `id`s you already know to deduplicate.
At most 1000 events wait per app, and an app whose server fails 30 attempts in a row is switched off (the audit log
says so). `app.installed` and `app.uninstalled` are accepted in a manifest so older manifests stay valid, but they are not delivered: what happens to your own app comes through the lifecycle calls (below).

## Lifecycle calls

Name a path for any of `installed`, `enabled`, `disabled`, `uninstalled` in `runtime.http.lifecycle` and saman sends a signed POST to
`baseUrl + path` (no `uiPathPrefix`) when an administrator does that with the app:

```json
{"event":"disabled","installation":"…","app":"com.example.app","version":"1.2.0"}
```

`uninstalled` also has `"deleteData": true|false`: whether the administrator deletes what the app keeps in saman's storage. If your server keeps
data of its own, do the same. Nothing in your data is deleted by saman itself unless that is `true`.

`installed` is sent when the administrator connects the app (after saving its settings) and carries the secret and `workUrl`; it has to
answer 2xx or the app is not connected. The others never wait on you: they are sent once the app is connected, only when the state really
changed, and what you answer is only written to the audit log. `uninstalled` is sent **before** the installation is deleted (an app that is
switched off gets it too), so you can clean up. They are sent only for what an administrator does, never when work switches your app off
itself, and never for a package that was revoked.

## Calls from outside (endpoints)

An HTTP app with the scope `network:inbound` can list `contributes.endpoints` (`{ "name": "github", "path": "/hooks/github" }`).
Each gets an address on saman, `POST <saman>/api/v1/apps/<installation id>/hooks/<name>`, with **no sign-in**, which the
administrator gives to the outside service. saman checks nothing about the caller: it only limits the size (256 KiB), the
rate (60 per minute and app, 120 per minute and address) and the verb (POST only), then passes the call on to `baseUrl + path` (no
`uiPathPrefix`), signed as above, with `X-Saman-Event: hook`:

```json
{"event":"hook","endpoint":"github","method":"POST","query":"a=1","headers":{"x-hub-signature-256":"sha256=…"},
 "body":"<the original body as text>","bodyEncoding":"utf8"}
```

`body` is the original bytes (as text, or base64 with `"bodyEncoding":"base64"` if they are not text), so the app can
verify the sender's own signature, which **the app must do**: saman's signature only says the call came through saman.
Only a fixed set of headers is passed on (content type, user agent and the usual webhook signature and event headers);
never cookies or authorization. The caller gets `{"ok":true}` (200) if the app answered 2xx, the app's status if it
answered 4xx, and 502 otherwise; what the app says is not passed back. An app that is off, not connected, without the
scope or without that endpoint answers 404.

## What a signature does not mean

It tells you the package came from the holder of the key and was not changed. It does not mean the code is safe.
The scope list and the sandboxes are what limit an app.
