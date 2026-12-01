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

# Run the checks: typecheck, lint, build and unit tests (make test runs only the tests)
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
