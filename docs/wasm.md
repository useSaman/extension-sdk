# Apps that run inside saman (`runtime: wasm`)

An app of this kind has no server of its own. Its module is run **by saman**, for one call at a time, and
answers what a page asks through `bridge.app(...)`. Use it for small things that need logic but no state of
their own and no network; use `runtime: http` when you need a database, a schedule or a server you already have.

## The module

A WebAssembly **component** (not a plain module) for the interface in `wit/saman-app.wit`:

```wit
package saman:app@1.0.0;

world app {
  export handle: func(request: string) -> string;
}
```

Build it with any toolchain that makes components, for example Rust with `cargo component`, or `wasm-tools component new`
for a core module. Name it in the manifest and keep it small:

```json
"runtime": { "type": "wasm", "wasm": { "module": "app.wasm", "abi": 1, "limits": { "memoryMib": 16, "timeoutMs": 1000, "fuel": 200000000 } } }
```

## One call

The request is the JSON document an app with its own server gets for `app.call`, plus the `path` (a module has no
address):

```json
{ "event": "call", "method": "POST", "path": "/report", "query": { "week": 3 }, "body": { "hours": 2 },
  "user": { "id": "…", "displayName": "Ada Lovelace" } }
```

`user.email` is there only with the scope `read:user`. The answer is a JSON document too:

```json
{ "status": 200, "body": { "total": 12 } }
```

`status` is 100 to 599; `body` is anything JSON (or left out). That is what `bridge.app(...)` returns to the page.

## What the module can and cannot do

* **Each call is a fresh instance.** Globals, memory and tables start from what the module declares. Nothing survives a call,
  and one person's call cannot see another's. Keep state with `storage.*` from the page, or use an app with a server.
* **Four imports, `api`, `fetch`, `setting` and `verify`.** There is no WASI: no file, clock, random source or direct network. A module that imports
  anything else is refused when the app is prepared for installation.
* **`api(request) -> answer`** is `bridge.api(...)` for modules: `{"method":"GET","path":"/issues/WORK-12"}` in,
  `{"status":200,"body":{…}}` out. It acts as the person who made the call, with their own rights, and only reaches what the
  scopes of the app allow (the table in `bridge.md`, "api.request"). Changes are written to the audit log. What is refused comes
  back as a status you can handle: 403 (not offered, or the scope is not granted), 400 (malformed), 429 (more than 20 host
  calls in one call, or too often), 504 (out of time). Calls to `app.call` and `api.request` of apps are not offered, so a
  module cannot call itself.
* **Limits per call.** `memoryMib` (at most 64), `timeoutMs` (at most 5000) and `fuel` (instructions, at most 2·10⁹). What the
  manifest leaves out is 32 MiB, 2 s and 10⁹. Running out of any of them ends the call; the page sees a 502 and the
  administrator's log has the reason. Memory growing past the limit ends the call, it does not return "no".
* **Size.** The request and the answer may each be 1 MiB.
* **Concurrency.** The instance runs about one module per core at a time; a call that waits more than a few seconds for a free
  slot gets a 503.

* **`fetch(request) -> answer`** sends an HTTP request: `{"method":"POST","url":"https://api.example.com/v1/x","headers":{"authorization":"…"},"body":"…"}`
  in, `{"status":200,"headers":{"content-type":"…"},"body":"…","bodyEncoding":"utf8"}` out (`base64` for a body that is not
  text). It needs the scope `network:egress`, and the URL's origin (scheme, host **and port**) must be one the administrator
  approved when installing, from `egress` in the manifest: a subdomain or another port is another origin. Only `https`; no
  private addresses (unless the instance's administrator allows them for the whole instance); redirects are **not** followed,
  you get the 3xx and its `location`. The request and the answer are at most 1 MiB, the time is what is left of the call. saman
  adds nothing: no work headers, no secret, no session. You cannot set `Host`, `Cookie`, `Content-Length`, proxy or
  `X-Saman-*` headers. For an API key, see "Settings and secrets" below.
  Statuses of your own to handle: 403 (not approved, scope missing), 400, 429 (too many calls, 20 per call and 60 a minute
  per app), 502 (the host did not answer, or the answer was too large), 504.

## Settings and secrets

Declare `settings` in the manifest (see `manifest.md`); the administrator fills them in on the app's settings page.

* **`setting(key) -> answer`** returns `{"status":200,"body":{"value":…}}` for a setting that is not secret (its default until
  it is set), or 404. Ask on every call: a change applies at once.
* **Secrets** (`"secret": true`, type `string`, no `default`) are never handed to the module, not even by `setting`
  (that answers 404, as for a key that does not exist). Use one in a header value of `fetch`:
  `"headers": {"authorization": "Bearer {{secret.apikey}}"}`. saman puts the value in when the request goes out, only after
  the host has been checked against the approved list. A placeholder in the URL or the body, or one that names no set secret, is
  a 400 and nothing is sent. The secret must be printable ASCII. An app with a secret setting needs an instance with
  `SAMAN_ENCRYPTION_KEY`; the install is refused otherwise.
* A host that echoes your headers back will show the secret to the module; use hosts you trust with the key.

## Checked at install

The module is compiled when an administrator prepares the app. A module that is not a binary component, does not export
`handle(string) -> string`, or cannot start without imports is refused there, with the reason.

## Events

List events in `contributes.events` and ask for `events:receive` (and `read:issue`, plus `read:comment` for comments, as for any app).
No connecting is needed: an enabled module gets them. `handle` is called with
`{"event":"issue.created","payload":{…}}` (the same payload as an app with a server gets, small: ids, the issue key and title, what
changed) in a fresh instance and answers `{"status":200}` to say it took it. A 4xx is not sent again (408 and 429 are), anything else and
every trap, out-of-time or out-of-fuel is tried again later (30 s, 2 min, 10 min, 1 h, 6 h). An app that fails 30 times in a row is switched
off and the administrator sees it in the audit log. If the instance is busy the event waits a few seconds and nothing is counted against you.

**Nobody is behind an event.** `api` answers 403 (there is no person to act as), `setting` and `fetch` saman. A change sent with `fetch` is
audited with no actor and `"trigger":"event"`. So a module cannot read more of saman than the payload says; for the rest it needs a person's call from a page.

## Endpoints (calls from outside)

Declare `contributes.endpoints` and ask for `network:inbound`. Someone outside (GitHub, a payment service) calls
`POST /api/v1/apps/<installation>/hooks/<name>`; no connecting is needed. `handle` gets
`{"event":"hook","endpoint":"<name>","path":"<the path of the endpoint>","method":"POST","query":"…","headers":{…},"body":"…","bodyEncoding":"utf8"}`:
the body exactly as it came (`base64` if it is not text), and only a fixed list of headers (content type, the usual signature and
event headers of GitHub, GitLab, Stripe, Slack; never cookies or authorization). saman does **not** check who is calling; you do.
Answer `{"status":200}`: the sender learns only whether it worked (2xx is 200, a 4xx you answer is passed as it is, anything else, a trap
or running out of time is 502) and never what you said. If the instance is busy the sender gets a 503 and can come back.
Nobody is behind the call, so there is no `api`; `setting`, `fetch` and `verify` saman.

**Checking the sender.** Most senders sign the body with a secret you share with them. Put that secret in a secret setting. Then
call `verify` with its key, the message that was signed and the signature that was sent:
`{"secret":"webhooksecret","message":"<body>","signature":"<hex from the header>"}` (take a prefix such as `sha256=` off yourself;
use `"messageEncoding":"base64"` when `bodyEncoding` is `base64`). It answers `{"status":200,"body":{"valid":true}}` or `false`. You
never hold the secret, and the check takes the same time wherever it differs. Answer 401 when it is not valid. Schemes that sign more
than the body (Stripe, Slack: a timestamp and the body joined) saman too, as you build the message; check the timestamp yourself.

## Lifecycle

List what you want to hear in `runtime.wasm.lifecycle`, any of `installed`, `enabled`, `disabled`, `uninstalled`. `handle` is called with
`{"event":"disabled","installation":"…","app":"com.example.app","version":"1.2.0"}` and answers `{"status":200}`.

* `installed` runs when the administrator connects the app, after saving its settings and secrets. That is the moment to register a
  webhook at an outside service with the key they gave you. Answer 2xx or the app is not connected. A module with an `installed`
  call gets a **Connect** button in its settings. Connecting only records that the call worked: your calls, events and endpoints do not
  wait for it, so check your own settings if you need them.
* `enabled` and `disabled` are sent when the administrator switches the app on or off (not when nothing changed). `uninstalled` is
  sent before the installation is deleted, **while its settings and secrets still exist**: sign out of the outside service with them
  (`fetch` with a placeholder for the secret). It is also sent if the app was switched off.
* Only these three never wait on you: what you answer, a trap, a time-out or a busy instance is written to the audit log and nothing
  else; the switch and the removal happen anyway. Keep it short (your time limit applies).
* `uninstalled` carries `"deleteData": true|false`: whether the administrator deletes what you keep in saman's storage (`storage.*`).
  Nothing is deleted unless it is `true`.
* Only an administrator's action starts a call, never saman switching you off by itself, and a revoked package is not run at all.
* Nobody is behind the call: `api` answers 403; `setting`, `fetch` and `verify` saman. A change sent with `fetch` is audited with no
  actor and `"trigger":"lifecycle"`.


## Secrets that expire

An administrator can give a secret setting a time after which saman stops using it. Then a header that names the secret is not sent and `fetch` answers `400 {"error": "this secret has expired"}`; `verify` answers the same error (not `valid: false`). Treat it as a reason to tell the person that the app needs a new key. You never see the value or the time.
