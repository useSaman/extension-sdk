# What an instance checks

## Adding a repository

1. Administrator enters a URL. Only administrators may.
2. The instance fetches `repository.json` (https, SSRF guard, size and time limits) and validates the schema.
3. It shows the maintainer, the keys with their fingerprints, and a notice that the repository is not reviewed by
   EversIT. The administrator confirms; the keys are pinned.

## Installing an app

1. Pick a release the instance is compatible with (only stable releases are offered; a pre-release version is not shown).
2. Download (https, public addresses, at most three redirects, each hop checked again; 50 MiB and about 25 seconds at most). Check size, then `sha256` against the index.
3. Check the **signature** with a pinned key of that repository, over the statement in `signing.md`.
4. Check the hash is not in the `revoked` list of **the repository it comes from**.
5. Unpack safely (rules in `packaging.md`), validate `manifest.json`, and check that its `id` and `version` equal the
   index's, and that `compatibility.saman` includes this instance.
6. Show the consent dialog: name, source, author, **every scope with its reason**, egress hosts, requested storage
   and settings. Nothing is installed before the administrator agrees.
7. Store the package, create the installation (secret for HTTP apps, quota for storage), run the `installed` call.
8. Audit log: who installed what, from which repository, which scopes.

## Updating

- Updates are listed, never applied silently for community apps.
- If the new version asks for **more scopes, more egress hosts or a new runtime**, the consent dialog opens again
  and the old version keeps running until the administrator agrees.

## Uninstalling

The dialog offers to delete the app's data or keep it for a later reinstall (default from `dataOnUninstall`).
Backups of the instance include app data while it exists.
