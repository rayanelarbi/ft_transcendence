# Contributing to ft_transcendence

This document defines the Git and GitHub workflow used by the team.

---

## Branches

### `main`

The `main` branch contains the stable version of the project.

- Never push directly to `main`.
- Changes must go through a Pull Request.
- A Pull Request requires at least one approval.

### `develop`

The `develop` branch contains the current development version.

All new features, fixes and other changes should start from `develop`.

---

## Workflow

### 1. Update `develop`

Before starting a new task, always make sure your local `develop` branch is up to date:

```bash
git switch develop
git pull origin develop
```

### 2. Create a new branch

Create a branch dedicated to your task:

```bash
git switch -c <type>/<name>
```

Examples:

```bash
git switch -c feat/chat
git switch -c feat/planner
git switch -c feat/profile
git switch -c fix/login
git switch -c docs/api
```

---

## Branch Naming

Use the following prefixes:

| Prefix | Usage |
|---|---|
| `feat/` | New feature |
| `fix/` | Bug fix |
| `docs/` | Documentation |
| `refactor/` | Code refactoring |
| `test/` | Tests |
| `chore/` | Configuration or maintenance |

Examples:

```text
feat/chat
feat/planner
feat/friend-system
feat/oauth-42
fix/login-redirect
docs/api
refactor/auth
```

---

## Commits

We use **Conventional Commits**.

Format:

```text
type(scope): description
```

Examples:

```text
feat(chat): add private messaging
feat(planner): add event creation
feat(profile): add user avatar
fix(auth): fix login redirect
docs(api): document authentication endpoints
test(chat): add websocket tests
refactor(auth): simplify token service
chore(docker): update configuration
```

Avoid unclear commit messages:

```text
update
work
changes
test
fix
final
final2
```

A commit should represent **one logical change**.

---

## Saving Your Work

Check the current state of your repository:

```bash
git status
```

Add your changes:

```bash
git add .
```

Create a commit:

```bash
git commit -m "feat(chat): add private messaging"
```

Push your branch for the first time:

```bash
git push -u origin <branch-name>
```

Example:

```bash
git push -u origin feat/chat
```

After the first push, you can simply use:

```bash
git push
```

---

## Pull Requests

When your feature is ready, create a **Pull Request on GitHub**.

For normal development:

```text
feat/... ──→ develop
fix/...  ──→ develop
docs/... ──→ develop
```

When `develop` is ready to become the stable version:

```text
develop ──→ main
```

The `main` branch is protected.

Changes to `main` require:

- A Pull Request
- At least one approval
- The Pull Request to be merged on GitHub

For important changes, another team member should review the Pull Request before merging it into `develop`.

---

## Updating Your Branch

If another team member has updated `develop` while you are working:

```bash
git switch develop
git pull origin develop
```

Then return to your branch:

```bash
git switch feat/chat
```

Merge the latest `develop` into your branch:

```bash
git merge develop
```

If there are conflicts, resolve them before continuing.

---

## Code Style

### Formatting and lint

- **Prettier** formats the whole repository (`.prettierrc.json`): no semicolons, single
  quotes, trailing commas, 100 columns. Run `make format` before committing; the CI fails on
  unformatted code (`make format-check`).
- **ESLint** checks the frontend and the backend. `make check` runs it with the type check,
  the build and the tests.
- `.editorconfig` and `.gitattributes` keep LF line endings and 2-space indentation.
- The commit that formatted the codebase is listed in `.git-blame-ignore-revs`. To skip it
  in `git blame`, run once:

```bash
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

### Naming

| What | Rule | Example |
|---|---|---|
| React components | PascalCase file and component | `components/AppFooter.tsx` |
| Pages | PascalCase, ending in `Page` | `pages/LoginPage.tsx` |
| Hooks, services, utils | camelCase | `hooks/useScheduleRoom.ts`, `utils/week.ts` |
| Frontend API calls | `services/<area>Api.ts` | `services/authApi.ts` |
| Backend functions and files | camelCase | `forgotPassword`, `service/scheduleLive.ts` |
| Types and interfaces | PascalCase | `TaskRoute`, `ErrorResponse` |
| Translation keys | camelCase | `importExport.errors.sendFailed` |

- Backend routes live in `backend/src/routes/<prefix>/index.ts`, and the plugin parameter
  is called `fastify`. Autoload only loads `index.ts` in a folder that has one, so another
  file there (such as `ws.ts`) must be registered from `index.ts`.
- URL paths are part of the API: renaming one means changing the frontend and the tests in
  the same pull request.

### Comments

- Write comments in English, and explain *why* rather than *what*.
- No commented-out code: Git history keeps old versions.

### Languages

Peerly is available in English, French and Spanish, and must stay complete in all three:

- Every text the user can see goes through `t()`, with its key in
  `frontend/src/i18n/translations/en.ts`, `fr.ts` and `es.ts`. This includes error messages.
- Never show a raw server message or `Error` text to the user: map it to a translated key.
- The privacy policy and the terms of service live in `frontend/src/i18n/legal.ts`. Any
  change is made in the three languages at once.

### Tests

- Frontend tests sit next to the file they test (`week.ts` and `week.test.ts`).
- Backend tests live in `backend/test/`.
- A bug fix comes with a test that fails without it, when it can be tested.

---

## Environment Variables

Never commit sensitive information such as:

```text
.env
API keys
Passwords
Access tokens
Secrets
```

The real `.env` file must stay local and must be ignored by Git.

We use:

```text
.env.example
```

to document the environment variables required by the project without exposing their real values.

Example:

```env
DATABASE_URL=
JWT_SECRET=
FORTYTWO_CLIENT_ID=
FORTYTWO_CLIENT_SECRET=
```

---

## Important Rules

1. Never push directly to `main`.
2. Start new work from `develop`.
3. One feature or fix = one branch.
4. Use clear branch names.
5. Use Conventional Commits.
6. Keep commits small and meaningful.
7. Never commit `.env`, passwords, tokens or API keys.
8. Update `develop` before starting new work.
9. Use Pull Requests to integrate features.
10. Review important Pull Requests from other team members.
11. Resolve conflicts before merging.
12. Delete feature branches after they have been merged.
13. Run `make format` and `make check` before opening a Pull Request.
14. Keep every user-facing text available in English, French and Spanish.

---

## Quick Workflow

The workflow to remember is:

```text
develop
   │
   │ git switch -c feat/my-feature
   ▼
feat/my-feature
   │
   │ Work
   │
   │ git add .
   │ git commit
   │ git push
   ▼
Pull Request
   │
   ▼
develop
   │
   │ When a stable version is ready
   ▼
Pull Request
   │
   ▼
main
```

### Typical Example

```bash
# Update develop
git switch develop
git pull origin develop

# Create your branch
git switch -c feat/chat

# Work on the feature...

# Check your changes
git status

# Format the code, then run every check: formatting, type check, lint, build and unit tests
make format
make check

# Add changes
git add .

# Commit
git commit -m "feat(chat): add private messaging"

# Push the branch
git push -u origin feat/chat
```

Then create a Pull Request on GitHub:

```text
feat/chat → develop
```

After the Pull Request is merged, you can delete the feature branch.
