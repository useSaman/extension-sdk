# manifest.json

Lives at the root of the package. Validated against `schemas/manifest.schema.json`. Unknown fields are rejected,
so a typo is an error, not a silently ignored setting.

## Minimal manifest

```json
{
  "schemaVersion": 1,
  "id": "com.example.hello-panel",
  "name": "Hello panel",
  "version": "1.0.0",
  "description": "Shows a greeting on every issue.",
  "author": { "name": "Example" },
  "license": "MIT",
  "compatibility": { "saman": ">=0.1.0" },
  "runtime": { "type": "ui", "ui": {} },
  "scopes": [{ "scope": "ui:contribute", "reason": "Adds a panel to the issue view." }],
  "contributes": {
    "issuePanels": [{ "id": "hello", "title": "Hello", "entry": "ui/panel.html" }]
  }
}
```

## Fields

| Field             | Notes                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `id`              | Reverse DNS (`com.example.tempo`), at least three parts, lower case. **Permanent**: it is the app's identity across versions and repositories. |
| `version`         | Semver. A repository never lists the same version twice with different contents.               |
| `compatibility.saman` | Semver range of saman versions. The instance refuses to install outside it.                   |
| `runtime.type`    | `ui` (pages only), `http` (saman calls your server) or `wasm` (module runs in the instance).     |
| `scopes`          | Every permission with a human reason, shown at install. See below.                              |
| `egress`          | Origins (`https://host[:port]`) a WASM app may call through the host's `fetch`; the administrator approves them at install. Always through the SSRF guard. |
| `contributes`     | Where the app plugs in: issue panels and actions, project, admin and user pages, automation actions, events. |
| `settings`        | A flat form the administrator fills in (`secret: true` values are stored encrypted).            |
| `storage.quotaKiB`| Key-value storage the app wants. The instance may grant less.                                    |
| `dataOnUninstall` | What the uninstall dialog preselects for the data the app keeps: `ask` (the administrator must choose), `delete` or `keep`. Only a preselection: data is deleted only if the administrator chooses it. |
| `i18n`            | Message files by language. User-facing strings may also be `{ "en": "...", "de": "..." }`; `en` is required. |

## Rules a schema cannot say

saman checks these when it reads the package; a manifest that breaks one is refused.

- Pages and panels (`issuePanels`, `projectPages`, `adminPages`, `userPages`, actions with an `entry`) need the scope `ui:contribute`.
- `runtime.http.lifecycle` names a path for `installed`, `enabled`, `disabled`, `uninstalled`; `runtime.wasm.lifecycle` lists them for a module (see `signing.md` and `wasm.md`).
- `contributes.events` needs `events:receive` (a module needs no connecting); `contributes.endpoints` needs `network:inbound` and an app with a server or a module; `automationActions` need `automation:action`.
- `egress` hosts need `network:egress`; `storage.quotaKiB` above 0 needs `storage:own`.
- A scope appears once. Page and action ids are unique within their kind.
- Every path the manifest names (`icon`, the WASM module, page entries, `i18n` files) exists in the package.
- `compatibility.saman` is written with spaces between comparators (`>=0.1.0 <0.3.0`), not commas.

## Scopes

| Scope               | Allows                                                    |
| ------------------- | --------------------------------------------------------- |
| `read:project`, `read:workspace`, `read:user` | Read projects, workspaces, people the acting user can see |
| `read:issue`, `write:issue` | Read or change issues the acting user can access  |
| `read:comment`, `write:comment` | Comments                                      |
| `read:wiki`, `write:wiki` | Wiki pages                                          |
| `read:asset`, `write:asset` | Assets                                            |
| `storage:own`       | The app's own key-value storage                           |
| `events:receive`    | Receive the events listed in `contributes.events`          |
| `automation:action` | Offer actions to automations                              |
| `ui:contribute`     | Show pages and panels                                     |
| `network:egress`    | Call the hosts in `egress` (WASM)                         |
| `network:inbound`   | Take calls from outside services at `contributes.endpoints` and pass them on to the app's server (HTTP) or its module (wasm) |
| `identity:service`  | Act on its own, without a person, in the projects an administrator adds it to. Needs a module. |

An app acts **for a person**. What it may do is the overlap of its scopes and that person's own rights; an app
never sees an issue the person could not open.

## Runtimes

- **ui**: pages only. State goes into the app's storage through the bridge. The simplest app, and the one that
  needs no server.
- **http**: `runtime.http.baseUrl` is where saman calls the app. Requests are signed (see `docs/signing.md`,
  "Calls from saman to an app"). Use `"{{settings.url}}"` when the administrator hosts the app themselves.
- **wasm**: `runtime.wasm.module` is a WebAssembly *component* built for host interface `abi: 1` (`wit/saman-app.wit`, see
  `docs/wasm.md`). Every call runs in a fresh instance. It has no file or network access except through host calls the
  scopes allow (`api`, `fetch` and `setting`), and runs with the memory, time and fuel limits it declares (the instance may lower them).

## Pages

Every page's `entry` is an HTML file in the package. It is served from the package, shown in a frame with
`sandbox="allow-scripts"` and a Content-Security-Policy that allows no network access at all. It cannot read
cookies, tokens or the page around it. It talks to work through the bridge: see `bridge.md`, and copy
`bridge/bridge.js` into your package to use it.

## Acting where nobody is there (`identity:service`)

A module acts as the person who is using it. Where nobody is present (an event, a hook, a lifecycle call) it has no API, because there is nobody whose rights it could use. An app that needs to do something then, such as comment on a card when an event arrives, asks for the scope `identity:service`.

The administrator approves it at install like any other scope. saman then makes an **account for the app** as soon as an administrator adds it to a project (`Settings of the app → Access of the app itself`), with the role `viewer`, `member` or `admin`, never `owner`. Before that the app has no account and still gets 403. With it, `api` works as it does for a person: the same scopes, the same table of what is offered, but only in the projects the account was added to.

- A person who is there always wins: on a page the module acts as that person, whatever it asks for.
- The account is a role and not a login: it has no password, no session and no token, can never be an administrator, and is not sent mail.
- Switched off or removed with the app. Everything it changes is written to the audit log as the app.

## Tokens that run out (`credentials`)

A service you talk to may want a token that runs out after an hour and has to be renewed. saman can hold and renew it so that **your module never sees a token**. Declare a credential and name it in a header of `fetch` as you would a secret: `"authorization": "Bearer {{secret.crm}}"` (with the key of the credential). saman puts the current token in when the request goes out, renewing it first if it is about to run out.

```json
"settings": [
  { "key": "clientId", "label": "Client id", "type": "string", "required": true },
  { "key": "clientSecret", "label": "Client secret", "type": "string", "secret": true }
],
"credentials": [{
  "key": "crm", "label": "The CRM", "grant": "client_credentials",
  "tokenUrl": "https://auth.crm.example/oauth/token", "scopes": ["read"],
  "clientId": "clientId", "clientSecret": "clientSecret"
}]
```

- `grant: client_credentials`: saman asks with the client id and secret; no person is involved.
- `grant: refresh_token`: the administrator enters a refresh token (a secret setting, named by `refreshToken`) that they got from the service; saman uses it and keeps the one the service returns, if it rotates them.
- `grant: authorization_code`: the administrator signs in at the service in the browser (`authorizeUrl`; PKCE with S256). They register the return address saman shows them (`<saman address>/api/v1/auth/extensions/oauth/callback`) at the service.

The origin of `tokenUrl` must be in `egress`, and the app needs the scope `network:egress` and a module. If the service refuses the grant (`invalid_grant` and the like) the credential has to be connected again and your `fetch` answers `400 {"error": "this credential has to be connected again"}`; an outage of the service answers `no token could be obtained` and is tried again. You never see the token, the client secret or what the service answered. When a refusal ends the connection while your app is in use, saman mails the administrators once, so they connect it again.

## Showing your app in the marketplace

The marketplace looks like a store: a card with the icon and the short description, and a page per app with pictures, a longer description, what is new, what the app asks for, and facts such as the publisher, license and links. You provide:

- `icon`: a PNG, JPEG or WebP file in the package (an SVG icon is accepted but not shown in the marketplace). At most 2 MiB.
- `listing.details`: a longer description of up to 8000 characters, as a text or texts by language. Paragraphs are separated by a blank line; a block in which every line starts with `- ` is a list. There is no markup and no links in it: it is always shown as plain text.
- `listing.screenshots`: up to 8 pictures, each `{ "path": "img/board.png", "alt": "…" }` (`.png`, `.jpg` or `.webp`, at most 2 MiB each) with an `alt` text for people who cannot see it.
- `listing.support` and `listing.privacy`: https addresses.

These are part of the signed package, so once an app is installed what it says about itself is what you signed. Before it is installed, the marketplace shows what the repository's `repository.json` says (see [repository.md](repository.md): `details`, `screenshots` with the hash of each file, `homepage`, `support`, `privacy`), and the release's `changelog` as "What's new".

saman fetches and serves the pictures itself: the browser never loads an address a repository names. A picture is shown only if its first bytes say it is a PNG, JPEG or WebP image (a file that is something else is not shown, whatever it is called), and, from a repository, only if it is the file with the hash the index gives.
