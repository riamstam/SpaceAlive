# Contributing

Read AGENTS.md. Use synthetic fixtures, dedicated workspaces and original or redistributable content. Keep English and Chinese entry points in sync. Preserve upstream attribution.

After installing both sets of dependencies run:

```sh
npm test
npm run test:tide
node tests/gallery.cjs
npm run smoke
npm run test:mobile
```

Use the venv Python interpreter to run `-m unittest discover -s tests`. Browser tests need Chrome. The mobile test opens a temporary LAN listener and uses fake media. Run only on a trusted network. No physical projector is tested by CI.

Keep Tidal Garden as the only bundled demo. Review static case images manually and never bundle other projects, their assets or their source code. Add new public files explicitly to release-files.txt. Run `python scripts/release.py` to build the allowlisted archive under dist. Never submit a workspace archive.
