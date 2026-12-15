# Writing docs

How to keep `docs/` useful and accurate.

## Principles

- **Docs change with code.** If a pull request changes behavior, configuration,
  commands or structure, it also updates the page that describes it, in the same
  PR.
- **One home per fact.** Describe each thing fully on one page and link to it from
  the others. Environment variables, for example, are documented in
  [the reference](../reference/environment-variables.md), and other pages link
  there.
- **Explain why.** The code shows what happens. The docs should record the
  reasoning, the trade-off, and the failure you'll see if you get it wrong.
- **Point at source files** with paths in backticks (`src/proxy.ts`). Paths are
  relative to the repository root.
- **Show commands and code that work.** Copy them from a real run.
- **Write like you'd explain it to a teammate.** Short, plain sentences. Say what
  a thing does and when you'd use it. Skip filler, and don't dress things up with
  adjectives.

## Where things go

| Folder             | Purpose                                                | Voice                    |
| ------------------ | ------------------------------------------------------ | ------------------------ |
| `getting-started/` | Orientation and first run                              | tutorial                 |
| `architecture/`    | How and why the system works                           | explanation              |
| `guides/`          | Step-by-step tasks ("add a feature", "add a provider") | how-to                   |
| `reference/`       | Lookup tables: variables, scripts, routes, schema      | dry, complete, scannable |
| `operations/`      | Running it: deploy, Docker, CI, security, monitoring   | runbook                  |
| `contributing/`    | Working on the repository itself                       | process                  |

Keep each page to one purpose. If a guide turns into an explanation, move the
explanation to `architecture/` and link to it.

## Format

- Use plain Markdown (CommonMark plus GitHub tables). No MDX, no custom
  components.
- Each file has one `# H1` that matches its topic, followed by a one- or two-line
  summary.
- Write headings in sentence case, and don't skip levels.
- Use **relative links** between pages (`../guides/testing.md`), with `#anchors`
  where they help. Never use absolute GitHub URLs for pages in this repo.
- Fenced code blocks always have a language (`bash`, `ts`, `tsx`, `sql`, `json`,
  `yaml`, `mermaid`).
- Use tables for reference data, prose for reasoning, and checklists for
  procedures people tick off.
- Name files in lowercase kebab-case.

## Diagrams

Use [Mermaid](https://mermaid.js.org) when a picture explains something faster
than a paragraph does: a request moving through layers, steps between two
systems, how tables relate. GitHub renders Mermaid in fenced `mermaid` blocks, so
there's nothing to install.

- Keep each diagram small. If it needs more than about ten boxes, split it up.
- Don't use a diagram to repeat what a table already says.
- Say the important part in text as well. Not every viewer renders Mermaid.
- Put labels in double quotes when they contain parentheses or punctuation, and
  use `<br/>` for line breaks inside a label.

## Adding a page

1. Create it in the right folder.
2. Link to it from [`docs/README.md`](../README.md).
3. Link to it from the pages that should lead there.
4. Run the link check below.

## Checking links

Docs depend on relative links and heading anchors, and both break silently when a
file or heading is renamed. Before you commit docs changes, check that every
relative link points to a file that exists, and that every `#anchor` matches a
heading. GitHub makes the anchor by lowercasing the heading, dropping
punctuation (underscores stay) and joining the words with hyphens. Any Markdown
link checker will do. This one-off Node snippet checks the **file** part of each
link. Check the anchors by eye or with a dedicated tool:

```bash
node --input-type=module -e '
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
const walk = (d) => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith(".md") ? [p] : [];
});
let bad = 0;
for (const file of walk("docs")) {
  const text = readFileSync(file, "utf8");
  for (const [, target] of text.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
    if (/^(https?:|mailto:)/.test(target)) continue;
    if (!existsSync(resolve(dirname(file), target))) {
      console.log(`${file}: broken link ${target}`);
      bad++;
    }
  }
}
process.exit(bad ? 1 : 0);
'
```

## Keeping it accurate

When you change one of these things, update the matching page:

| You changed                          | Update                                                                                       |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| `src/shared/env/*` or `.env.example` | [Environment variables](../reference/environment-variables.md)                               |
| `package.json` scripts               | [Scripts](../reference/scripts.md), [Makefile](../reference/makefile.md)                     |
| `Makefile` targets                   | [Makefile](../reference/makefile.md)                                                         |
| Routes, redirects or the proxy       | [Routes](../reference/routes.md)                                                             |
| A server action or schema            | [Server actions catalog](../reference/server-actions.md)                                     |
| Tables or migrations                 | [Database schema](../reference/database-schema.md)                                           |
| Rate limits, fail mode, IP handling  | [Rate limiting](../architecture/rate-limiting.md), [Deployment](../operations/deployment.md) |
| Auth flows or session policy         | [Authentication](../architecture/authentication.md)                                          |
| Dockerfile or compose                | [Docker](../operations/docker.md)                                                            |
| `.github/workflows/ci.yaml`          | [CI/CD](../operations/ci-cd.md)                                                              |
| Headers or the CSP                   | [Security](../operations/security.md)                                                        |

## Docs and the Docker build

`.dockerignore` excludes `docs/` and every `*.md` file. Documentation never
enters the build context or the image, and editing docs doesn't invalidate any
image layers.

## Formatting on commit

`lint-staged` runs `ultracite fix` on staged `.md` files too. If it rewrites a
file, stage the result and commit again.
