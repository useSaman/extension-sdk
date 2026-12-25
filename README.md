# saman extension SDK

Documentation: <https://usesaman.github.io/extension-sdk/>

The contract between **saman** (the instance), **repositories** (where apps are listed) and **apps** (the
extensions themselves). Status: draft, schema version 1. saman implements the installer side (repositories, signatures, packages, install
consent), the bridge host and the `http` and `wasm` runtimes.

| Document                                   | What it answers                                              |
| ------------------------------------------ | ------------------------------------------------------------ |
| [docs/overview.md](docs/overview.md)       | The model: apps, repositories, trust levels                  |
| [docs/manifest.md](docs/manifest.md)       | `manifest.json`: what an app declares                        |
| [docs/repository.md](docs/repository.md)   | `repository.json`: how a repository lists apps               |
| [docs/packaging.md](docs/packaging.md)     | The `.samanext` package and how to build one                  |
| [docs/bridge.md](docs/bridge.md)           | How a page talks to saman (protocol 1), with `bridge/bridge.js` |
| [docs/signing.md](docs/signing.md)         | Keys, signatures, rotation, revocation                       |
| [docs/install-flow.md](docs/install-flow.md) | What an instance checks before and after installing         |
| [docs/ui.md](docs/ui.md)                   | The UI kit: pages that look like saman, `ui/saman-ui.css`/`.js` |
| `schemas/manifest.schema.json`             | JSON Schema of the manifest                                  |
| `schemas/repository.schema.json`           | JSON Schema of the repository index                          |

The schemas are the source of truth; the documents explain them. saman and every
community repository validate against the same files.

A working repository to copy: **marketplace-example**.
