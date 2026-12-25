# The bridge

How an app's page talks to saman. Protocol version **1**. The host side (saman's frontend) and the client side
(`bridge/bridge.js` in this SDK) implement exactly this document.

A page runs in a frame the app does not control the surroundings of: it has no cookies, no token and no access to
the page around it. Everything it can do goes through the bridge, and the **host decides** on every call.

## The frame

The host renders a page as

```html
<iframe sandbox="allow-scripts" allow="" referrerpolicy="no-referrer" src="/api/v1/apps/<installation>/ui/<signed>/<entry>">
```

- `sandbox="allow-scripts"` only: no `allow-same-origin` (the page gets an opaque origin), no forms, popups, top
  navigation, downloads or modals.
- The page is served by saman from the package, under the app's own route, with
  `Content-Security-Policy: sandbox allow-scripts; default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`
  and `Access-Control-Allow-Origin: *` (needed so `type="module"` scripts load into an opaque origin). `connect-src
  'none'` means **the page cannot reach the network at all**; it uses the bridge. `script-src 'self'` means **no inline
  scripts**: put code in a file of the package (`<script type="module" src="panel.js">`). `sandbox` keeps the page cut off
  from saman's origin even if someone opens its address in a tab.
- The address contains a short-lived signed token instead of a login: a frame navigation carries no bearer token. The
  token proves only "this installation, this package version", not a person and not one file (a page loads its own
  scripts through the same address), and expires after 10 minutes. saman checks on every request that the app is still
  installed and switched on. Package files are
  not secret.
- The route is on saman's own origin, so the existing `frame-src 'self'` of the shell's CSP is enough. No new origin
  is allowed.

## Connecting

Frames and `postMessage` alone cannot tell who is who once the origin is opaque, so the connection uses a
`MessageChannel` that only this frame and the host hold.

1. The page loads and posts `{ "saman": "load" }` to `window.parent` (`targetOrigin "*"`: it has no way to name the
   host's origin, and the message carries nothing).
2. The host accepts this only if `event.source` is that frame's `contentWindow`. It creates a new `MessageChannel`,
   keeps `port1` and sends `{ "saman": "hello", "protocol": 1, "capabilities": [...] }` to the frame with `port2`
   transferred. A later `load` from the same frame gets a **new** channel and closes the old one.
3. The page takes `event.ports[0]` from a `hello` whose `event.source` is `window.parent`. Everything from here on
   goes over that port; window messages are ignored.
4. The page sends the notification `ready`. Until then the host shows a loading state; without `ready` after
   10 seconds it shows "this app did not respond".

`capabilities` lists the methods this host supports, so an app can adapt to an older saman.
If `protocol` is higher than the page understands, it shows an update notice instead of guessing.

## Messages

JSON only, at most **256 KiB** each, over the port.

```jsonc
// page -> host, request
{ "id": 7, "method": "storage.get", "params": { "key": "greeting", "scope": "user" } }
// host -> page, answer to that id
{ "id": 7, "result": { "value": "Hi", "version": 3 } }
{ "id": 7, "error": { "code": "forbidden", "message": "Scope storage:own is not granted" } }
// page -> host, notification (no id, no answer)
{ "method": "ready" }
// host -> page, event
{ "event": "theme.changed", "data": { "mode": "dark" } }
```

`id` is a positive integer chosen by the page. The host answers every request exactly once, in any order. A request
not answered within **30 seconds** fails on the page with `timeout`.

### Error codes

| Code            | Meaning                                                                          |
| --------------- | -------------------------------------------------------------------------------- |
| `forbidden`     | The scope is not granted, or the acting person may not do this                   |
| `not_found`     | The thing does not exist, or the person may not know it exists                   |
| `invalid`       | Parameters are missing or wrong                                                  |
| `too_large`     | Message, value or response over the limit                                        |
| `rate_limited`  | Too many requests; try again later                                               |
| `quota_exceeded`| The app's storage quota is used up                                               |
| `conflict`      | `ifVersion` did not match                                                        |
| `unsupported`   | The host does not know this method                                               |
| `unavailable`   | The app's server (HTTP) or module (WASM) did not answer                          |
| `internal`      | Something broke in saman; nothing more is said                                    |

## Methods

Required scopes come from the app's manifest. Without the scope the answer is `forbidden`, whatever else is true.

### `context.get` → context

Needs only `ui:contribute`. Fields appear according to the scopes.

```jsonc
{
  "protocol": 1,
  "app": { "id": "com.example.hello-panel", "version": "1.0.0", "installationId": "..." },
  "placement": { "type": "issuePanel", "id": "hello" },
  "locale": "de",
  "theme": { "mode": "dark", "accent": "#6e5dc6" },
  "user": { "id": "...", "displayName": "..." },               // e-mail only with read:user
  "issue": { "id": "...", "key": "WORK-12" },                   // title, status, type... only with read:issue
  "project": { "id": "...", "key": "SAMAN" },                    // name only with read:project
  "args": {}                                                    // what the opener passed (dialogs, actions)
}
```

`issue` is present for issue panels and issue actions, `project` for project pages.

### `ui.*`

| Method        | Params                                                           | Notes                                                             |
| ------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| `ui.resize`   | `{ height }`                                                     | Clamped to 80 to the manifest's `height` maximum (or 1200)        |
| `ui.toast`    | `{ kind: "info"\|"success"\|"error", message }`                  | At most 200 characters, shown as text, at most 3 per 10 seconds   |
| `ui.navigate` | `{ to }` with `{type:"issue",key}`, `{type:"project",key}` or `{type:"appPage",pageId}` | Targets inside saman only; no URLs |
| `ui.close`    | none                                                             | Closes the dialog an action opened; no effect elsewhere           |

### `storage.*` (scope `storage:own`)

Key-value storage owned by this installation. Keys: 1 to 128 characters of `A-Za-z0-9._:/-`. Values: any JSON, at
most 64 KiB each, counted against `storage.quotaKiB`.

| Method           | Params                                                     | Result                     |
| ---------------- | ---------------------------------------------------------- | -------------------------- |
| `storage.get`    | `{ key, scope }`                                           | `{ value, version }` or `null` |
| `storage.set`    | `{ key, scope, value, ifVersion? }`                        | `{ version }`              |
| `storage.delete` | `{ key, scope, ifVersion? }`                               | `{}`                       |
| `storage.list`   | `{ scope, prefix?, limit? (max 100), cursor? }`            | `{ keys, cursor? }`        |

`scope` is required: `"user"` (only the acting person's own values) or `"app"` (shared by everyone using the
installation). Shared values are readable and writable by anyone who can open the page, so the app decides who may
change what. Put secrets in an HTTP app's own server, never in storage. `ifVersion` makes a write conditional;
`conflict` says someone else wrote first.

### `api.request` (scopes as the operation requires)

Calls saman's REST API **as the acting person**, with that person's rights, narrowed to the app's scopes.

```jsonc
{ "method": "GET", "path": "/issues/WORK-12", "query": { "expand": "fields" } }
// -> { "status": 200, "body": { ... } }
```

- `path` is relative to `/api/v1`, no `..`, no scheme or host.
- An operation is reachable only if it carries `x-saman-scope` in the OpenAPI document (`apps/backend/openapi.json`),
  naming the scopes it needs, and the app holds **all** of them. Operations without the annotation, such as
  sign-in, tokens, sessions, MFA, administration, backups and the apps themselves, are never reachable.
- The result is the real API answer, at most 1 MiB. Errors from saman arrive as `{ status: 4xx, body }`, not as bridge
  errors; bridge errors are for what the bridge itself refuses.
- Every call that changes something (anything but a read) is written to the audit log as "app X for person Y". Reads are not logged: a panel that polls would fill the log. Only operations that carry `x-saman-scope` in saman's API description can be called, with every scope listed there granted; deletes are not offered.

### `app.call` (HTTP and WASM apps)

Calls the app's own back end, so a page never needs the network.

```jsonc
{ "method": "POST", "path": "/worklogs", "query": {}, "body": { "issue": "WORK-12", "minutes": 30 } }
// -> { "status": 201, "body": { ... } }
```

- **HTTP:** saman sends **one signed POST** to `runtime.http.baseUrl` + `runtime.http.uiPathPrefix` (default `/ui`) +
  `path`. The `method`, `query` and `body` of the call and the person asking (`user.id`, `user.displayName`, and
  `user.email` only with `read:user`) are inside the signed body, so the server can trust them (see `signing.md`).
  The app may only be reached under that prefix from a page. Whatever the server answers comes back as
  `{ status, body }`, error statuses included; redirects are not followed.
- **WASM:** the module's exported `handle` function gets the same request and returns the same answer.
- Request and response bodies are JSON, at most 1 MiB. The app must answer within 10 seconds.

### Events from the host

| Event             | Data                              | When                                                   |
| ----------------- | --------------------------------- | ------------------------------------------------------ |
| `theme.changed`   | `{ mode, accent }`                | The person switches light or dark mode, or the accent changes |
| `locale.changed`  | `{ locale }`                      | The language changes                                   |
| `context.changed` | the new context                   | The issue or project the panel shows changed           |
| `visibility`      | `{ visible }`                     | The frame is hidden or shown (tab, collapsed panel); stop polling when hidden |

Business data is not pushed; read it again through `api.request` when `context.changed` arrives.

## Limits the host enforces

| What                       | Limit                                                  |
| -------------------------- | ------------------------------------------------------ |
| Message size               | 256 KiB                                                |
| Requests in flight         | 20 per frame                                           |
| Request rate               | 30 per second per frame, burst 60; beyond: `rate_limited` |
| Request timeout            | 30 s (page), 10 s (app back end)                       |
| Frame lifetime             | Closed with the panel; the port is closed, in-flight calls fail |

Repeated violations (flooding, malformed messages) end the connection and the frame shows an error.

## What the host must do with everything it receives

Treat every message as hostile input: check shape and size first, reject unknown methods with `unsupported`, never
put page-supplied values into markup (toasts are text), allow only the listed navigation targets, and answer from
the **database state of the acting person's rights**, not from anything in the message. The frame never receives an
access token, a refresh token or a signing secret.
