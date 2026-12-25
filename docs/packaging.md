# The `.samanext` package

A `.samanext` file is a **gzip-compressed tar archive**. Its name is `<id>-<version>.samanext`.

```
manifest.json            required, at the root
icon.svg                 optional, as named by manifest.icon
README.md, CHANGELOG.md, LICENSE   recommended
ui/                      pages and their assets (HTML, JS, CSS, images, fonts)
wasm/app.wasm            for runtime.type "wasm"
i18n/en.json, de.json    message files named in manifest.i18n
```

## Rules the installer enforces

- At most 50 MiB packed, 200 MiB unpacked, 5000 entries, paths at most 200 characters.
- Only regular files and directories. **No symlinks, hard links, devices or absolute paths**, and no `..`.
- Paths use `A-Za-z0-9._/-` only. One leading `./` is allowed (`tar` writes it) and the root entry `./` is ignored.
- Extended-header entries that `tar` on macOS adds are skipped, never extracted.
- `manifest.json` is present, valid, and its `id` and `version` equal the ones the repository lists.
- Every path the manifest names exists in the package. Files nothing references are allowed but never served.
- No file is ever executed on the host. Page files are static assets; WASM runs in the sandbox.

## Build one by hand

```sh
cd my-app                       # the folder with manifest.json
tar -czf ../com.example.hello-panel-1.0.0.samanext --exclude='.git' --exclude='node_modules' .
shasum -a 256 ../com.example.hello-panel-1.0.0.samanext
```

Normally you do not do this: the example repository's `npm run build` packs, hashes, signs and updates
`repository.json` in one go, and its GitHub Action runs it on every tag.

## Versions

Bump `version` in `manifest.json` for every change that ships. Do not reuse a version. An instance offers an update
only for a higher version and never installs a lower one over a higher one without an explicit choice.
