# Releasing liblouis-env

Every release is a version tag on `main`. Pushing the tag publishes both JS packages
(`@brailletools/liblouis-env` and `@brailletools/liblouis-env-web`) to npm and creates a
GitHub Release. The Python package is installed straight from the tag, so it needs no
publish step.

## Cutting a release

1. In a PR, bump the version in all of these and merge it:
   - `js/packages/node/package.json`
   - `js/packages/web/package.json` (and `js/packages/web/package-lock.json`)
   - `python/pyproject.toml` and `python/pixi.toml` (then regenerate `python/pixi.lock`)
   - the tag in the install instructions in `python/README.md`
2. Tag the merge commit. The tag **must equal `v` + that version**:

   ```bash
   git switch main && git pull
   git log -1 --oneline            # confirm this is the merge commit you mean to release
   git tag v0.1.4
   git push origin v0.1.4
   ```

3. The **Release** workflow (`.github/workflows/release.yml`) checks the tag (format
   `vX.Y.Z`, matches every version above, the commit is on `main`), runs the JS tests,
   publishes to npm, and creates the GitHub Release. If a check fails, the workflow run
   says why. A version that's already on npm is skipped, so re-running the workflow is safe.

## npm trusted publishing

The workflow publishes with npm's trusted publishing: GitHub proves to npm which repo and
workflow is publishing, so no npm token is stored here and no 2FA prompt is needed. npm also
attaches a provenance statement linking each version to the workflow run that built it.

This was set up once per package, by an owner of the `@brailletools` npm org:

```bash
npm trust github @brailletools/liblouis-env --repo brailletools/liblouis-env --file release.yml --allow-publish
npm trust github @brailletools/liblouis-env-web --repo brailletools/liblouis-env --file release.yml --allow-publish
```

(or on npmjs.com: package → Settings → Trusted Publisher → GitHub Actions). If the workflow
file is ever renamed, update both trusted publishers to match, or publishing will fail.
