*This project has been created as part of the 42 curriculum by rlarbi, boschwie, sben-has, eperrier.*

# Peerly

## Description

**Peerly** is a collaborative social platform for 42 students, built for the
`ft_transcendence` project. Students get one place to manage their identity, meet other
students, chat, plan work together and follow their progress at 42.

The goal is to replace the mix of separate tools that students use for group projects
(a chat app, a to-do app, a shared calendar, the intra) with one web application. Peers
see the same data in real time, and each user's 42 data is part of their profile.

### Key features

- **Accounts**: sign-up with email and password (salted bcrypt hashes), email
  verification, forgot/reset password, change of email with a confirmation link, change
  of password, sign-out from every device, and account deletion.
- **42 OAuth 2.0**: sign in with 42. The 42 profile, avatar, cursus, skills, projects,
  logtime and correction points are synchronized.
- **Profiles and friends**: editable profile, avatar upload with a default avatar, public
  profiles, member search with pagination, friend requests, friend list and online status.
- **Chat**: direct and group conversations in real time, with typing indicators, read
  receipts, unread badges, group roles (owner/admin/member), invitations, renaming,
  member removal, conversation deletion and user blocking.
- **Collaborative planner**: To-Do, Kanban and weekly lists. Includes tasks with due dates,
  assignees, drag-and-drop ordering, sharing with read or write permission, live updates
  and "who is viewing" presence, bulk actions, and import/export (JSON, CSV, PDF).
- **Shared schedules**: weekly calendars shared with members (read only or editor), with
  public/private schedules and events, updated live.
- **Notifications**: a persistent notification center with real-time toasts for friend,
  chat, planner, schedule and profile events.
- **Analytics**: a 42 dashboard (level, skill radar, projects, wallet, correction points)
  and an activity analytics page. It has interactive charts, date ranges, source filters,
  live updates, written insights and PDF/CSV exports.
- **Administration**: admin role, admin panel to search, edit, promote, sign out or delete
  users, and Portainer reachable only by Peerly admins.
- **Internationalization**: English, French and Spanish, with a language switcher.
- **Legal pages**: Privacy Policy and Terms of Use, linked from every page footer.
- Responsive desktop and mobile layout, served only over HTTPS, tested in Chrome,
  Firefox, Safari and Brave.

## Instructions

### Prerequisites

- Docker Engine with Docker Compose v2;
- GNU Make;
- Git;
- a 42 API application (client ID and secret) for 42 sign-in;
- Node.js 24 and npm, only to run the checks outside Docker;
- the latest stable Google Chrome.

### 1. Configure the environment

```sh
git clone <repository-url> ft_transcendence
cd ft_transcendence
cp .env.example .env
```

Fill in `.env`:

| Variable | Purpose |
| --- | --- |
| `CLIENT_ID`, `CLIENT_SECRET` | Credentials of the 42 API application |
| `CALLBACK_URL` | `https://localhost:8443/api/auth/intra/callback` (must be registered as Redirect URI on the 42 API portal) |
| `COOKIE_SECRET`, `JWT_SECRET` | Long random secrets that sign the session cookies and tokens |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_HOST`, `POSTGRES_PORT` | Database credentials |
| `FRONTEND_URL` | `https://localhost:8443` |
| `VITE_BACKEND_URL` | `/api` (nginx proxies it to the backend) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Mail server. The defaults use the local Mailpit inbox |
| `ADMIN_EMAILS` | Comma-separated emails promoted to `ADMIN` at their next sign-in |

`.env` is ignored by Git. Only `.env.example` is committed.

### 2. Start the application

```sh
make up
```

This single command builds and starts PostgreSQL, the backend, the frontend (nginx),
Mailpit and Portainer. Database migrations run automatically when the backend starts.

| Service | URL |
| --- | --- |
| Application (HTTPS) | <https://localhost:8443> |
| HTTP, redirected to HTTPS | <http://localhost:8080> |
| Local email inbox (Mailpit) | <http://localhost:8025> |
| Portainer (admins only) | <https://localhost:8443/portainer/> |

On first start, the frontend container generates a self-signed certificate for
`localhost` and stores it in the `tls_certificates` volume. Accept the browser warning
once for this local environment.

Optional: create the test users `alice`, `bob`, `cedric` and the admin `admin`
(`<name>@peerly.local`, password `12345678`):

```sh
make seed
```

### 3. Development mode

```sh
make up-dev
```

This starts the same stack with Vite and backend hot reload, still behind nginx at
<https://localhost:8443>, and seeds the test users automatically.

### Useful commands

| Command | Purpose |
| --- | --- |
| `make help` | List every command |
| `make ps` | State and health of the containers |
| `make logs` / `make logs SERVICE=backend` | Follow the logs of all services or of one service |
| `make restart` | Restart the services |
| `make down` / `make down-dev` | Stop the stack |
| `make clean` | Stop the stack and delete its volumes (after confirmation) |
| `make back` / `make front` | Rebuild and restart only the backend or the frontend |
| `make install` | Install the locked npm dependencies locally |
| `make format` | Format the frontend and the backend with Prettier |
| `make test` | Run the backend and frontend unit tests |
| `make check` | Formatting check, backend type check and lint, frontend lint and build, and all unit tests |

### Administration and Portainer

Accounts with the `ADMIN` role see an **Admin** entry in the navigation
(<https://localhost:8443/admin>). To create the first admin, put its email in
`ADMIN_EMAILS`. Admins can then promote other users from the panel.

Portainer is only reachable through nginx, which first asks the backend
(`/api/admin/check`) whether the user is a Peerly admin. On first start, create the
Portainer admin account within 5 minutes using the setup token:

```sh
docker compose logs portainer | grep -o 'setup_token=[0-9a-f]*'
```

## Team Information

The team has four members. Everyone is a developer. Three members also hold an
additional role.

| Login | Role(s) | Responsibilities |
| --- | --- | --- |
| `rlarbi` | **Project Manager**, Developer | Organizes meetings and planning, tracks progress and deadlines, distributes tasks, manages blockers and risks, and handles merges into `develop`. Develops profiles, friends, presence, notifications, 42 statistics, HTTPS and legal content. |
| `boschwie` | **Technical Lead / Architect**, Developer | Defines the architecture and technical stack (React, Fastify, Prisma, Docker, nginx), sets the code conventions, reviews critical changes, and maintains the tooling, CI and tests. Develops the chat, real-time WebSockets, shared schedules, settings and administration. |
| `sben-has` | **Product Owner**, Developer | Defines the product vision and maintains the backlog, sets feature priorities, validates completed work and presents the product to evaluators. Develops the planner, import/export, planner notifications, group chat administration and legal pages. |
| `eperrier` | Developer | Develops the email lifecycle, authentication hardening, authentication pages and design tokens, and the activity analytics page. |

Roles describe the main responsibility of each member, not strict boundaries. Code was
reviewed, debugged and integrated together.

## Project Management

- **Organization**: the product was split into feature areas (authentication, social,
  chat, planner, schedules, analytics, administration). Each area had a main owner and at
  least one reviewer. The Project Manager ran regular syncs on progress and blockers. The
  Product Owner ordered the backlog by priority and by how much each feature adds to the
  module count.
- **Git workflow**: feature branches (`feat/`, `fix/`, `docs/`, `refactor/`, `test/`,
  `chore/`) start from `develop` and are merged with pull requests. `main` is protected and
  needs an approval. Commits follow Conventional Commits. See
  [CONTRIBUTING.md](CONTRIBUTING.md).
- **Tools**: GitHub Issues (with bug and feature templates) and pull requests to track
  tasks and reviews. GitHub Actions runs the formatting check, type checking, linting,
  unit tests, the production build and Compose validation on every pull request.
- **Communication**: a shared team messaging channel for daily discussion, blockers,
  ownership and merge coordination, plus pull request comments for code review.

## Technical Stack

### Frontend

- **React 19 + TypeScript**, built with **Vite 8**: component-based, typed interfaces for
  a highly interactive application.
- **React Router**: routing, with guards for authenticated and admin-only routes.
- **Tailwind CSS 4 + daisyUI**: styling solution, with a custom Peerly theme.
- **i18next / react-i18next**: English, French and Spanish.
- **Recharts**: analytics charts. **jsPDF** + **svg2pdf.js**: PDF exports.
- **Lucide React**: icons. **iziToast**: notification toasts.

### Backend

- **Fastify 5 + TypeScript** (run directly by Node 24): plugin architecture, JSON
  schema validation of every route with **TypeBox**, low overhead.
- **@fastify/websocket**: real-time channels for chat, planner and schedules, and
  analytics.
- **@fastify/jwt + @fastify/cookie**: sessions in HTTP-only cookies, with refresh and
  server-side revocation.
- **@fastify/rate-limit**, **bcrypt**, **@fastify/multipart** (avatar upload),
  **Nodemailer** (transactional emails).
- **Vitest**: backend and frontend unit tests.

### Database

- **PostgreSQL 18** with **Prisma ORM 8**. Users, friendships, conversations, lists,
  schedules and notifications are strongly relational and need foreign keys, cascades,
  unique constraints and transactions (for example when several users reorder the same
  list at once). PostgreSQL provides all of these. Prisma gives a typed contract and a
  reviewed migration history.

### Infrastructure

- **Docker Compose**: one command (`make up`) starts the whole stack.
- **nginx**: serves the production bundle, ends TLS (HTTPS only, HTTP redirected), and
  proxies `/api` and the WebSockets to the backend.
- **Mailpit**: catches emails locally. **Portainer**: container administration, behind
  an admin check.
- **GitHub Actions**: continuous integration.

### Main technical choices

- **Fastify instead of Express**: built-in schema validation and serialization fit the
  requirement that every input is validated on the backend.
- **WebSockets instead of polling**: chat, collaborative lists, schedules and
  notifications must update immediately for every connected user. Polling stays only as
  a fallback.
- **One origin behind nginx**: the frontend and the API share
  `https://localhost:8443`, so cookies stay `SameSite` and the browser only uses HTTPS.

## Database Schema

The full schema is in [`backend/prisma/contract.prisma`](backend/prisma/contract.prisma).
Every relation uses a foreign key. Deleting a user cascades to their own data, and
shared data (tasks, events, notifications) keeps a `NULL` reference instead.

```mermaid
erDiagram
    User ||--o| IntraProfile : has
    User ||--o{ IntraSkill : has
    User ||--o{ IntraProject : has
    User ||--o{ IntraLogtime : has
    User ||--o{ IntraCorrectionPoint : has
    User ||--o{ UserDailyActivity : has
    User ||--o{ PasswordResetToken : owns
    User ||--o{ EmailVerificationToken : owns
    User ||--o{ EmailChangeToken : owns
    User ||--o{ Friendship : "requests / receives"
    User ||--o{ Block : "blocks / is blocked"
    User ||--o{ ConversationMember : joins
    Conversation ||--o{ ConversationMember : has
    Conversation ||--o{ Message : contains
    User ||--o{ Message : sends
    User ||--o{ TasksList : owns
    TasksList ||--o{ ListMember : "shared with"
    User ||--o{ ListMember : is
    TasksList ||--o{ Tasks : contains
    User |o--o{ Tasks : "assigned / modified / completed"
    User ||--o{ Schedule : owns
    Schedule ||--o{ ScheduleMember : has
    User ||--o{ ScheduleMember : is
    Schedule ||--o{ ScheduleEvent : contains
    User |o--o{ ScheduleEvent : creates
    User ||--o{ Notification : receives
    User |o--o{ Notification : triggers

    User {
        int id PK
        int id42 UK
        string login42 UK
        string email UK
        string username
        string password "bcrypt hash, null for 42-only"
        string avatar
        enum role "USER | ADMIN"
        string sessionToken UK
        boolean emailVerified
        datetime lastSeenAt
    }
    Friendship {
        int id PK
        string pairKey UK
        int requesterId FK
        int addresseeId FK
        enum status "PENDING | ACCEPTED"
    }
    Block {
        int id PK
        string blockKey UK
        int blockerId FK
        int blockedId FK
    }
    Conversation {
        int id PK
        boolean isGroup
        string name
        string dmKey UK
        datetime lastMessageAt
    }
    ConversationMember {
        int id PK
        string memberKey UK
        int conversationId FK
        int userId FK
        enum role "OWNER | ADMIN | MEMBER"
        datetime lastReadAt
    }
    Message {
        int id PK
        int conversationId FK
        int senderId FK
        string content
        datetime createdAt
    }
    TasksList {
        int id PK
        string title
        string type "To-Do | Kanban | Weekly"
        int ownerId FK
        boolean private
    }
    ListMember {
        int id PK
        int listId FK
        int userId FK
        boolean canModify
    }
    Tasks {
        int id PK
        int plannerId FK
        int ownerId FK
        string title
        boolean status
        datetime dueDate
        int position
        string column
        int modifiedBy FK
        int completedBy FK
    }
    Schedule {
        int id PK
        int ownerId FK
        string title
        enum visibility "PRIVATE | PUBLIC"
    }
    ScheduleMember {
        int id PK
        string memberKey UK
        int scheduleId FK
        int userId FK
        boolean canEdit
    }
    ScheduleEvent {
        int id PK
        int scheduleId FK
        int creatorId FK
        string title
        datetime startsAt
        datetime endsAt
        boolean allDay
        enum visibility
    }
    Notification {
        int id PK
        int recipientId FK
        int actorId FK
        enum type
        string resourceType
        int resourceId
        boolean isRead
    }
    IntraProfile {
        int userId PK
        string campus
        string cursus
        float level
        int wallet
        int correctionPoints
    }
    IntraSkill {
        int id PK
        int userId FK
        string name
        float level
    }
    IntraProject {
        int id PK
        int userId FK
        int projectId
        string name
        string status
        int finalMark
        boolean validated
    }
    IntraLogtime {
        int id PK
        int userId FK
        string day
        int seconds
    }
    IntraCorrectionPoint {
        int id PK
        int userId FK
        int historicId UK
        int sum
        int total
    }
    UserDailyActivity {
        int id PK
        int userId FK
        string day
        int minutesOnline
        int logins
        int tasksCompleted
    }
    PasswordResetToken {
        int id PK
        int userId FK
        string tokenHash UK
        datetime expiresAt
        datetime usedAt
    }
    EmailVerificationToken {
        int id PK
        int userId FK
        string tokenHash UK
        datetime expiresAt
    }
    EmailChangeToken {
        int id PK
        int userId FK
        string newEmail
        string tokenHash UK
        datetime expiresAt
    }
```

Email tokens are stored only as SHA-256 hashes, so a leaked database contains no usable
links.

## Features List

| Feature | Description | Member(s) |
| --- | --- | --- |
| Registration and login | Email/password sign-up and login, validated in frontend and backend, salted bcrypt hashes, protected routes | `sben-has`, `boschwie`, `eperrier` |
| Sessions | JWT in HTTP-only cookies, session refresh shared between parallel requests, revocation, sign-out from every device | `boschwie`, `sben-has` |
| Email lifecycle | Verification, resend, forgot/reset password, localized templates, Mailpit, SMTP with TLS | `eperrier` |
| 42 OAuth | 42 sign-in with state check, password creation for 42 accounts, locally stored 42 avatar | `rlarbi`, `boschwie`, `eperrier` |
| Profiles | Editable profile, avatar upload/reset with default avatar, public profiles | `rlarbi` |
| Friends and presence | Member search with pagination, requests (send/accept/reject/cancel), removal, online status | `rlarbi`, `boschwie` |
| Chat | Direct and group conversations, typing indicator, read receipts, unread badge, live updates | `boschwie` |
| Group chat administration | Owner/admin roles, invite, rename, remove members, delete groups and conversations | `sben-has`, `boschwie` |
| Blocking | Block/unblock from chat or settings. Blocking ends the friendship and closes direct messages | `boschwie` |
| Planner | To-Do, Kanban and weekly lists, tasks with due dates and assignees, drag-and-drop, search | `sben-has`, `boschwie`, `rlarbi` |
| Collaborative planner | Sharing with read/write permission, live list updates, viewer presence, conflict-safe reordering | `boschwie`, `sben-has` |
| Planner import/export | JSON, CSV and PDF export, validated atomic import of one or several files, bulk list actions | `sben-has`, `rlarbi` |
| Shared schedules | Weekly shared calendars, members with edit rights, private/public schedules and events, live updates | `boschwie` |
| Notifications | Persistent notification center, real-time toasts, covers friend, chat, planner, schedule and profile events | `rlarbi`, `sben-has` |
| 42 dashboard | Cursus level, skill radar, project history, wallet, correction points | `rlarbi` |
| Activity analytics | Daily activity, 42 logtime and correction history, charts, filters, insights, live updates, PDF/CSV export | `eperrier` |
| Settings | Change email or password, delete account, blocked users, language, legal pages | `boschwie`, `sben-has` |
| Administration | Admin role, admin panel (search, edit, promote, revoke, delete users), Portainer behind an admin check | `boschwie` |
| Internationalization | English, French and Spanish across the application, language switcher | all members |
| Legal pages | Privacy Policy and Terms of Use in three languages, linked in every footer | `sben-has`, `rlarbi`, `eperrier` |
| HTTPS and deployment | Self-signed TLS certificate, HTTP→HTTPS redirect, nginx proxy, one-command Docker stack | `rlarbi`, `boschwie` |
| Testing and CI | Vitest suites, type checking, lint, build and Compose validation in GitHub Actions | `boschwie`, `eperrier`, `rlarbi` |

## Modules

Major = 2 points, Minor = 1 point. We list only modules that are implemented and
working.

| # | Module | Type | Pts | How it is implemented | Member(s) |
| --- | --- | --- | ---: | --- | --- |
| 1 | Use a framework for both the frontend and backend | Major | 2 | React 19 (Vite) frontend and Fastify 5 backend, both in TypeScript | all members |
| 2 | Real-time features using WebSockets | Major | 2 | `@fastify/websocket` channels: `/chat/ws`, `/planner/ws` (lists and schedules), `/analytics/ws`. Broadcast to the members of each room, automatic reconnection on the client, clean handling of disconnections | `boschwie`, `rlarbi`, `eperrier` |
| 3 | Allow users to interact with other users | Major | 2 | Chat (direct and group), public profiles, friends system (add, remove, list) | `boschwie`, `rlarbi`, `sben-has` |
| 4 | Standard user management and authentication | Major | 2 | Profile editing, avatar upload with default avatar, friends with online status, profile page | `rlarbi`, `boschwie` |
| 5 | Advanced permissions system | Major | 2 | `USER`/`ADMIN` roles. Admins view, edit, promote and delete users. Navigation and routes depend on the role, checked by the frontend router and by every `/admin` backend route | `boschwie` |
| 6 | An organization system | Major | 2 | Shared planner lists act as organizations, with their owner as administrator. The owner creates, renames and deletes the list, adds users (invite or send to friends), removes them (read permission withdrawn) and sets read or write rights per member (`ListMember`). Members view the list and create, read and update its tasks. Shared schedules follow the same model (create, edit, delete, add and remove members with edit rights, events) | `sben-has`, `boschwie` |
| 7 | Advanced analytics dashboard with data visualization | Major | 2 | `/analytics`: line, bar, step and donut charts, date ranges, source filters, live updates, PDF and CSV export | `eperrier`, `rlarbi` |
| 8 | Use an ORM for the database | Minor | 1 | Prisma 8 contract, typed queries, versioned migrations | all members |
| 9 | Remote authentication with OAuth 2.0 | Minor | 1 | 42 OAuth with `state` check and profile synchronization | `rlarbi`, `boschwie` |
| 10 | Complete notification system | Minor | 1 | Persistent `Notification` table and real-time toasts for creation, update and deletion of friendships, conversations, lists, tasks, schedules, events and profiles | `rlarbi`, `sben-has` |
| 11 | Real-time collaborative features | Minor | 1 | Shared planner lists and schedules edited by several users at once, with live updates, viewer presence and conflict detection on reorder | `boschwie`, `sben-has` |
| 12 | Support for multiple languages | Minor | 1 | i18next with full English, French and Spanish translations and a language switcher. Emails are localized too | all members |
| 13 | Custom-made design system | Minor | 1 | Peerly daisyUI theme, palette, typography (DM Sans, Titan One), icons, and more than 10 reusable components (`AppHeader`, `LabelInput`, `UserAvatar`, `FriendCard`, `ChartCard`, `NotificationMenu`, …) | `eperrier`, `rlarbi`, `boschwie` |
| 14 | User activity analytics and insights dashboard | Minor | 1 | Daily activity per user (time online, sign-ins, tasks, friends, messages, 42 logtime) with streaks, active days, best weekday and comparison with the previous period | `eperrier` |
| 15 | Data export and import | Minor | 1 | Planner export as JSON, CSV and PDF. Validated, atomic import of one or several JSON/CSV files. Bulk actions on lists | `sben-has`, `rlarbi` |
| 16 | Support for additional browsers | Minor | 1 | Every feature tested in Firefox, Safari and Brave in addition to Chrome, with the same UI. Browser-specific fixes: delayed revocation of CSV/PDF download URLs (Firefox and Safari), filtered Vite `modulepreload` hints (Safari), `-webkit-` prefixes for masks and `<details>` markers, a username `pattern` valid in every engine | all members |
| | **Total** | | **23** | 14 required + bonus (capped at 5 points) | |

### Why these modules

- The **framework, ORM, WebSockets and user interaction** modules make up the core of a
  collaborative social application. Every other feature is built on them.
- **User management, OAuth and permissions** fit a platform for 42 students: they sign in
  with their school account, and admins can moderate the community.
- **Collaborative features, notifications and data import/export** make the planner
  and schedules useful for real group projects.
- The **organization system** comes from the same need: a group project team gathers
  in a shared list or schedule, with an owner who manages its members and their rights.
- The **analytics** modules use the 42 data that Peerly already synchronizes, to give
  students feedback on their own activity.
- **Multiple languages** and the **design system** keep the application consistent and
  usable by every student of an international campus.
- **Additional browsers** support makes sure every student can use Peerly with the
  browser they already have, not only Chrome.

### Analytics details

- **Peerly activity**: time online (one minute per presence heartbeat, counted once
  across tabs), sign-ins and completed tasks are counted per user and per day
  (`UserDailyActivity`, Paris time). Friends added and messages sent are read from the
  `Friendship` and `Message` tables.
- **42 history**: after each 42 sign-in, the backend fetches the daily logtime and the
  correction point history in the background (only new data, at most 6 calls 500 ms
  apart). A 42 API failure never blocks the sign-in.
- **API**: `GET /analytics/me?from&to&sources` returns days, totals, breakdown and
  insights for up to 366 days. `GET /analytics/me/export.csv` returns the same data as
  CSV. The PDF is built in the browser.
- **Live updates**: `/analytics/ws` sends `analytics:changed` events. While the socket is
  down, the page polls every 30 seconds.

## Individual Contributions

### rlarbi: Project Manager, Developer

- Coordinated the team: meetings, task distribution, follow-up of pull requests and
  merges into `develop`.
- Profiles: profile editing, avatars, public profile endpoint and page.
- Friends: data model, API, interface and presence tracking.
- 42 integration: storing 42 avatars locally, syncing cursus, skills, projects and
  account statistics, 42 dashboard.
- Notification system: persistent model, API, notification center, real-time toasts, and
  coverage of every chat, friend, planner and schedule event.
- HTTPS for the local stack, nginx proxy for the API and WebSockets, replacement of the
  placeholder legal content.
- Planner: bulk list actions, multi-file import with validation and atomic saving, task
  ownership fixes, translations.
- **Challenge**: notifications had to cover dozens of event types without storing
  translated text. *Solution*: store only a typed event (`NotificationType` plus
  resource) and translate it in the frontend.

### boschwie: Technical Lead, Developer

- Defined the architecture: Fastify plugins, React Router guards, the Prisma contract,
  Docker Compose and Makefile, dev stack behind nginx.
- Chat: conversation and message API, WebSocket hub, chat page, typing indicator, read
  receipts, unread counters, blocking.
- Real-time planner: live list updates and viewer presence, list locking and conflict-safe
  moves, weekly view with drag and drop, list/task foreign keys and `ListMember` table.
- Shared schedules: data model, API, page and live updates.
- Settings: change email or password, sign out other devices, delete account, blocked
  users.
- Administration: user roles, `ADMIN_EMAILS` promotion, admin API and panel, Portainer
  behind the nginx admin check, seeded test users.
- Security: OAuth `state` check, revoked sessions, login rate limiting.
- Testing and CI: introduced Vitest, wrote most backend tests, GitHub Actions workflow.
- **Challenge**: several users reordering the same list at once could corrupt positions.
  *Solution*: transactions with a per-list lock, rejection of moves based on stale
  data, and the server order sent back to clients on conflict.

### sben-has: Product Owner, Developer

- Product: vision, backlog and priorities, validation of finished features, demo flow for
  the evaluation.
- Early authentication: registration completion, `/me` route, cookie and session token
  integration, centralized frontend fetch calls.
- Planner: lists and tasks, Kanban view, list types and icons, list sharing ("Send" and
  "Invite") with permissions and friend suggestions, owner-only deletion.
- Import/export: first JSON/CSV import and export, weekly PDF export, import into the
  weekly view.
- Group chat administration: admin role, invitations, renaming, member removal,
  group and conversation deletion.
- Notifications for planner and group chat events, and WebSocket for shared lists.
- Footer with Terms of Use and Privacy Policy on every page, planner translations.
- **Challenge**: merging the collaborative planner branch with the WebSocket rework
  caused many conflicts. *Solution*: merge in steps with the Tech Lead, regenerate
  the Prisma contract and migrations, and test the sharing flows again.

### eperrier: Developer

- Authentication pages and shared design tokens (typography, alerts, mascot artwork).
- Email lifecycle: Nodemailer, Mailpit, localized templates, TLS for SMTP logins,
  confirmation email rate limiting.
- Security: email tokens used inside transactions and kept out of logs, simultaneous
  first 42 logins handled, 42 password required on the server.
- Activity analytics: daily activity tables, 42 logtime and correction point sync,
  report and CSV API, charts and filters, insights, PDF export, live updates.
- Translation key tests and authentication translations in three languages.
- **Challenge**: counting online time correctly with several open tabs and across
  midnight. *Solution*: one counter update per heartbeat per user, a single `UPDATE`,
  and Paris-time days.

## Resources

- [React](https://react.dev/) · [Vite](https://vite.dev/) · [React Router](https://reactrouter.com/)
- [Fastify](https://fastify.dev/docs/latest/) · [@fastify/websocket](https://github.com/fastify/fastify-websocket)
- [Prisma](https://www.prisma.io/docs/) · [PostgreSQL](https://www.postgresql.org/docs/)
- [Tailwind CSS](https://tailwindcss.com/docs) · [daisyUI](https://daisyui.com/)
- [i18next](https://www.i18next.com/) · [Recharts](https://recharts.org/)
- [Docker Compose](https://docs.docker.com/compose/) · [nginx](https://nginx.org/en/docs/)
- [42 API](https://api.intra.42.fr/apidoc) · [OAuth 2.0 (RFC 6749)](https://datatracker.ietf.org/doc/html/rfc6749)
- [MDN WebSockets API](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [Conventional Commits](https://www.conventionalcommits.org/)
- [React Tutorial](https://www.youtube.com/watch?v=SqcY0GlETPk&t=3908s)
- [JavaScript Tutorial](https://www.youtube.com/watch?v=W6NZfCO5SIk)
- [TypeScript Tutorial](https://www.youtube.com/watch?v=d56mG7DezGs&t=88s)
- [Docker Tutorial](https://www.youtube.com/watch?v=pTFZFxd4hOI)

### Use of AI

AI assistants were used as development aids, never as a replacement for understanding:

- **Learning**: explanations of React, TypeScript, Fastify, Prisma, WebSocket, OAuth and
  Docker concepts.
- **Debugging**: reading compiler, runtime, migration and CI errors.
- **Code support**: suggestions for small refactors, unit test cases, and edge cases to
  check (reconnection, race conditions, validation).
- **Content**: first drafts of translations, legal pages and documentation (including
  this README), which the team then rewrote and checked against the project.
- **Review**: checking the project against the subject's requirements, and looking for
  accessibility, security and responsive-layout issues.

Each member reviewed, tested and adapted any AI output before committing it, and can
explain it. Architecture decisions, final code and merges stayed the team's
responsibility. No secrets were shared with AI tools.

## Known Limitations

- The local certificate is self-signed, so the browser shows a warning on first visit.
- 42 sign-in needs valid 42 API credentials in `.env`.
- The chat has no game features (game invitations, tournament notifications), because
  Peerly has no game. The "Advanced chat features" module is therefore not claimed.
- Supported browsers are recent versions of Chrome, Firefox, Safari and Brave. Each
  browser asks the user to accept the self-signed certificate separately.

## Additional Documentation

- [Git workflow and contribution rules](CONTRIBUTING.md)
- [Email configuration](docs/email.md)
