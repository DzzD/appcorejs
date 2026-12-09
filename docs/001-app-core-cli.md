# 001 - app-core CLI

`app-core` synchronizes framework layers and project layers in the target root directory.

## Command shape

```bash
app-core --project myProject [--target prj] --back --server --front [--ext] [--intro] --model
```

`--project <name>` is mandatory.

`--target <dir>` is optional.

## Options

### `--project <name>`
Target business project/module name.

### `--target <dir>`
Destination root directory used for generation.

Default: current directory.

Example with `--target prj`:

```text
prj/app/
prj/core/
prj/<project>/
prj/<project>/public/
prj/server.js
prj/index.js
```

### `--back`
Synchronizes backend layers and backend entrypoint.

### `--front`
Synchronizes frontend layers into `./<project>/public/`.

### `--ext`
Synchronizes external frontend modules into `./<project>/public/ext/`.

Constraint:

- requires `--front`

### `--intro`
Synchronizes intro files into `./<project>/public/intro/`.

Constraints:

- requires `--front`
- implies `--ext`

### `--server`
Creates/updates server entrypoint and project server class.

### `--model`
Generates ORM models from database schema.

Model generation requires:

- `--dbuser`
- `--dbpassword`
- `--dbname`

Optional model options:

- `--dbhost`
- `--dbport`
- `--dboptions` (for example `databaseid=<database-id>`)
- `--dbschema`
- `--model-prefix`
- `--model-noprefix`

## Dependencies

- `--model` implies `--back`
- `--server` implies `--back`
- `--intro` implies `--ext`
- `--intro` requires `--front`
- `--ext` requires `--front`

## Agent skill

On initialization and updates, `app-core` installs the [AppCoreJS skill](../.agents/skills/appcorejs/SKILL.md) at
`<target>/.agents/skills/appcorejs/` for GitHub Copilot and OpenCode. Updates refresh the bundled guides.

Projects with the legacy `agent/appcorejs/` directory are migrated automatically. Files with matching content are
deduplicated, and legacy files with no name conflict are moved into the skill. If a legacy file differs from a file
already at the new path, it is kept next to that file with a `.legacy` suffix (or `.legacy-2`, etc. if needed).
The old `agent/appcorejs/` and `agent/` directories are removed if empty. Other skills and `AGENTS.md` files are left untouched.

Use `--no-agent-files` to skip both skill synchronization and legacy migration.

## Synchronization summary

### Backend (`--back`)

- `<target>/core/` replaced completely.
- `<target>/app/` synchronized without overwrite.
- `<target>/<project>/db/` synchronized for project overrides.
- `<target>/index.js` created if missing.

### Frontend (`--front`)

Target root: `<target>/<project>/public/`

- `public/core/` replaced completely.
- `public/app/` synchronized without overwrite.
- other `public/*` copied only if missing.
- `public/ext/` copied only when `--ext` (or `--intro`) is used.
- `public/intro/` copied only when `--intro` is used.

### Server (`--server`)

Created if missing:

- `<target>/server.js`
- `<target>/<project>/server/`
- `<target>/<project>/server/components/`
- `<target>/<project>/server/<ProjectClassName>Server.js`

### Models (`--model`)

Generated in:

```text
<target>/app/db/models/
<target>/core/db/models/
```

Optional override layer remains:

```text
<target>/<project>/db/models/
```

## Concrete examples

Backend only:

```bash
npx app-core --back --project myProject
```

Backend + server:

```bash
npx app-core --back --server --project myProject
```

Backend + server + frontend:

```bash
npx app-core --back --server --front --project myProject

With explicit target root:

```bash
npx app-core --back --server --front --project myProject --target prj
```
```

Frontend + ext only:

```bash
npx app-core --front --ext --project myProject
```

Frontend + intro (implies ext):

```bash
npx app-core --front --intro --project myProject
```

Frontend + intro + ext:

```bash
npx app-core --front --intro --ext --project myProject
```

Invalid usage examples:

```bash
npx app-core --intro --project myProject
npx app-core --ext --project myProject
npx app-core --intro --ext --project myProject
```

Full generation with models:

```bash
npx app-core --back --server --front --model --project myProject --dbuser appcore --dbpassword appcore --dbname appcore
```

With PostgreSQL connection options:

```bash
npx app-core --model --project myProject --dbuser appcore --dbpassword appcore --dbname appcore --dboptions "databaseid=my-database-id"
```

## Next

Continue with [002 - Architecture](./002-architecture.md).
