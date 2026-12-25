# repository.json

A repository is a folder that a web server can hand out:

```
repository.json
extensions/<id>/icon.svg        (optional, anything the index points to)
releases/<id>-<version>.samanext
```

The URL an administrator adds is the URL of `repository.json` (or of the folder holding it). Every relative URL
inside the index is resolved against the URL of the index, so a repository can be moved without editing it.

## Example

```json
{
  "schemaVersion": 1,
  "id": "example",
  "name": "Example repository",
  "maintainer": { "name": "Example", "contact": "security@example.com" },
  "updated": "2026-12-15T12:00:00Z",
  "keys": [{ "id": "example-2026", "alg": "ed25519", "publicKey": "<base64>", "status": "active" }],
  "extensions": [
    {
      "id": "com.example.hello-panel",
      "name": "Hello panel",
      "summary": "Shows a greeting on every issue.",
      "releases": [
        {
          "version": "1.0.0",
          "url": "releases/com.example.hello-panel-1.0.0.samanext",
          "sha256": "<hex>",
          "size": 1234,
          "signature": { "keyId": "example-2026", "value": "<base64>" },
          "published": "2026-12-15T12:00:00Z"
        }
      ]
    }
  ],
  "revoked": []
}
```

## Rules

- **Never edit the index by hand.** The build script of the example repository writes `sha256`, `size`,
  `signature` and `updated` for you.
- A `(id, version)` pair is immutable. To fix a release, publish a new version; to pull one, set `yanked: true`
  (no new installs) or list its hash under `revoked` (running copies stop).
- `scopes` and `compatibility` in a release are **copies for display**. An instance reads the real manifest from
  the package and trusts only that.
- Limits an instance enforces: index at most 2 MiB, at most 500 apps, 100 releases per app, a package at most
  50 MiB. Larger is refused.
- **Redirects.** A package address may redirect (GitHub Releases do), at most three times. Every hop must be
  https and a public address; an instance checks each one again.
- A revocation list applies to what was installed **from that repository**. A repository cannot switch off an app
  that came from another source.
- Keep a key's entry as `retired` while releases signed with it stay listed.

## What an instance does with it

1. Fetch the index over `https` through the SSRF guard (no private addresses unless the administrator allows them).
2. Validate it against the schema.
3. Compare its keys with the ones it pinned when the repository was added. A changed key set needs confirmation
   from an administrator; nothing is trusted silently.
4. Show the apps. Releases that are `yanked`, outside `compatibility.saman` or on another channel are hidden.
5. Apply `revoked`: any installed package whose hash is listed is disabled and the administrators are told.
