*This project has been created as part of the 42 curriculum by rlarbi, boschwie, alrey, eperrier, sben-has.*

# Peerly

## Description

Peerly is a collaborative social platform created for the 42 `ft_transcendence`
project. It gives students a shared space to manage their identity, find other
members, build a friend network, organize tasks, and visualize information
imported from their 42 account.

The application currently provides:

- account creation with email and password;
- email verification and password recovery;
- authentication through the 42 OAuth 2.0 API;
- protected sessions with secure cookies and refresh handling;
- editable profiles and avatar management;
- member search, friend requests, friend removal, and presence indicators;
- a personal planner with lists, tasks, ordering, sharing permissions, and due dates;
- a 42 dashboard with cursus, level, skills, projects, wallet points, and correction points;
- an activity analytics page with interactive charts, date ranges, source filters, live
  updates, written insights, and PDF/CSV exports;
- English, French, and Spanish interfaces;
- responsive desktop and mobile navigation.

## Instructions

### Prerequisites

- Docker Engine with Docker Compose;
- GNU Make;
- Git;
- a 42 API application for OAuth authentication;
- Node.js 24 and npm only when running checks outside Docker.

### Environment configuration

Copy the example file and fill in the required values:

```sh
cp .env.example .env
```

At minimum, configure:

- `CLIENT_ID` and `CLIENT_SECRET` with the credentials of the 42 application;
- `CALLBACK_URL` with the callback registered on the 42 API portal;
- `COOKIE_SECRET` and `JWT_SECRET` with long, random values;
- the `POSTGRES_*` variables;
- `FRONTEND_URL` and `VITE_BACKEND_URL` with the URLs used by the browser;
- the `SMTP_*` variables when real email delivery is required.

For the Docker stack, the usual local URLs are:

```env
CALLBACK_URL=https://localhost:8443/api/auth/intra/callback
FRONTEND_URL=https://localhost:8443
VITE_BACKEND_URL=/api
```

Never commit `.env` or real credentials. Only `.env.example` belongs in the repository.

### Start the complete application

Build and start PostgreSQL, the backend, and the frontend with one command:

```sh
make up
```

The services are then available at:

- secured application: <https://localhost:8443>;
- HTTP redirect to HTTPS: <http://localhost:8080>;
- local email inbox: <http://localhost:8025>;
- PostgreSQL: `localhost:5432`.

The frontend container creates a local self-signed certificate on first start and
stores it in the `tls_certificates` Docker volume. The browser may display a
certificate warning the first time; accept it only for this local `localhost`
environment. Register
`https://localhost:8443/api/auth/intra/callback` as the Redirect URI of the 42
OAuth application.

Database migrations are applied automatically when the backend starts.

| Command | Purpose |
| --- | --- |
| `make ps` | Show the state and health of every container |
| `make logs` | Follow all service logs |
| `make logs SERVICE=backend` | Follow only the backend logs |
| `make restart` | Restart the running services |
| `make down` | Stop the stack |
| `make clean` | Stop the stack and, after confirmation, delete its volumes |

### Development mode

Start the stack with Vite and backend hot reload:

```sh
make up-dev
```

The development frontend is also served at <https://localhost:8443>: nginx stays in
front and proxies pages to the Vite dev server (hot reload included) and `/api` to the
backend. The 42 Redirect URI, `CALLBACK_URL`, `FRONTEND_URL` and cookies are therefore
the same as in the production stack. Mailpit captures development emails at
<http://localhost:8025>.

`make up-dev` also seeds the test users `alice`, `bob`, `cedric` and the admin
`admin` (`<name>@peerly.local`, password `12345678`). With `make up`, run `make seed`
once the stack is running. Seeding again is safe: it only creates or resets these users.

### Administration and Portainer

Accounts with the `ADMIN` role see an **Admin** entry in the navigation
(<https://localhost:8443/admin>): search users, change their role, sign them out
everywhere or delete their account. To make an account admin, list its email in
`ADMIN_EMAILS` (comma-separated) in `.env`: it is promoted at its next sign-in,
including through 42. Admins can then promote others from the panel.

[Portainer](https://www.portainer.io/) is served at <https://localhost:8443/portainer/>,
in both stacks. nginx lets only signed-in Peerly admins through (it asks the backend's
`/admin/check`), then Portainer asks for its own login. On first start, open it within
5 minutes to create the Portainer admin account; otherwise Portainer locks itself and
needs `docker compose restart portainer`. The setup screen asks for a one-time setup
token, printed in Portainer's logs at each start:

```sh
docker compose logs portainer | grep -o 'setup_token=[0-9a-f]*'
```

Portainer has the Docker socket, which means full control of Docker on the host. Its
port is never published: keep it reachable only through the nginx admin check.

### Validation and tests

```sh
make check
```

This command runs backend TypeScript checking, frontend ESLint, the production
frontend build, and the complete backend and frontend unit test suites. The same
checks run in GitHub Actions for pull requests.

## Team Information

Every member also contributed as a developer. The additional roles describe the
main coordination responsibility assigned within the team.

| 42 login | Role | Main responsibilities |
| --- | --- | --- |
| `rlarbi` | Project Manager, Developer | Coordinated communication and task distribution; developed profiles, friendships, presence, 42 statistics, and their interfaces. |
| `boschwie` | Product Owner, Developer | Maintained product priorities; worked on routing, sessions, settings, development tooling, CI, and tests. |
| `alrey` | Tech Lead, Developer | Supported integration decisions; worked on registration, the initial 42 OAuth flow, reusable form elements, and the friend-request indicator. |
| `eperrier` | Developer | Developed the email lifecycle, authentication hardening, legal and authentication pages, translations, and security-related tests. |
| `sben-has` | Developer | Developed the planner domain and interface, including lists, tasks, persistence, ordering, and early session integration. |

These roles are coordination roles rather than strict boundaries: code was reviewed,
debugged, and integrated collaboratively.

## Project Management

Work was split into feature branches and integrated through pull requests. Each
substantial feature or fix used a focused commit and was reviewed before being merged
into `develop`. GitHub Issues and pull requests were used to track tasks, reviews, CI
results, and integration status. The team used regular syncs and a shared messaging
channel for blockers, ownership, and merge coordination.

The repository workflow is documented in [CONTRIBUTING.md](CONTRIBUTING.md).

## Technical Stack

### Frontend

- **React 19 and TypeScript** provide typed, component-based interfaces.
- **Vite 8** provides a fast development server and optimized production builds.
- **React Router** protects authenticated routes and organizes navigation.
- **Tailwind CSS and daisyUI** provide responsive utilities and reusable visual primitives.
- **i18next and react-i18next** provide English, French, and Spanish resources.
- **Lucide React** provides accessible and consistent interface icons.

React was selected because the application contains many stateful and reusable views.
TypeScript reduces integration errors between the frontend and API.

### Backend

- **Fastify 5 and TypeScript** expose the HTTP API, validation schemas, plugins, and authentication hooks.
- **Prisma ORM 8** defines the database contract and manages authored migrations.
- **bcrypt** hashes passwords before storage.
- **Fastify JWT and cookies** implement authenticated sessions.
- **Nodemailer** sends email verification and password-reset messages.
- **Vitest** runs isolated backend and frontend unit tests.

Fastify was chosen for its plugin architecture, schema support, and low runtime
overhead. Prisma provides a typed database contract and reproducible migration history.

### Infrastructure and database

- **PostgreSQL 18** stores relational application data and enforces constraints.
- **Docker Compose** starts the database, backend, and frontend consistently.
- **Nginx** serves the frontend production bundle and supports SPA routing.
- **GitHub Actions** runs checks on pull requests.
- **Mailpit** captures email safely in development.

PostgreSQL was chosen because users, friendships, tokens, planner data, and 42
statistics have explicit relationships and require transactional integrity.

## Database Schema

The following diagram represents the main logical relationships. `TasksList` and
`Tasks` currently use planner identifiers maintained by the planner service.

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
    User ||--o{ Friendship : requests
    User ||--o{ Friendship : receives
    TasksList ||--o{ Tasks : contains

    User {
        int id PK
        int id42 UK
        string login42 UK
        string email UK
        string username
        string password
        string avatar
        boolean emailVerified
        datetime lastSeenAt
    }
    Friendship {
        int id PK
        string pairKey UK
        int requesterId FK
        int addresseeId FK
        enum status
        datetime createdAt
        datetime updatedAt
    }
    IntraProfile {
        int userId PK, FK
        string campus
        string cursus
        float level
        int wallet
        int correctionPoints
        datetime updatedAt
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
        string reason
        datetime createdAt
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
        datetime usedAt
    }
    TasksList {
        int id PK
        int ownerId
        string title
        boolean private
        int_array allowedToRead
        int_array allowedToModify
    }
    Tasks {
        int id PK
        int plannerId
        string title
        string description
        boolean status
        datetime dueDate
        int_array position
    }
```

## Features and Contributors

| Feature | Functionality | Main contributors |
| --- | --- | --- |
| Authentication | Registration, login, logout, protected routes, secure session renewal, and password selection for 42 accounts | `boschwie`, `alrey`, `sben-has`, `eperrier` |
| Email lifecycle | Verification, resend, forgot-password, reset-password, localized templates, Mailpit, and SMTP configuration | `eperrier` |
| 42 OAuth | 42 authorization, account linking, locally stored avatar, and 42 profile synchronization | `alrey`, `rlarbi` |
| User profile | Public/private profile data, username editing, avatar upload/reset, account type, and profile presentation | `rlarbi` |
| Friends and presence | Member search, pagination, requests, accept/reject/cancel, friend removal, and online status | `rlarbi`, `alrey` |
| Planner | Lists and tasks, CRUD operations, completion, due dates, drag-and-drop ordering, search, visibility, and permissions | `sben-has`, `rlarbi` |
| 42 analytics | Cursus level, skill radar, project history, results, wallet, and correction points | `rlarbi` |
| Activity analytics | Daily activity tracking, 42 logtime and correction point history, charts, filters, insights, live updates, and PDF/CSV exports | `eperrier` |
| Settings | Account summary, language controls, logout, and the foundation for future preferences | `boschwie` |
| Internationalization | English, French, and Spanish resources for authentication and the main application interfaces | `eperrier`, `rlarbi`, `boschwie` |
| Responsive shell | Reusable header, protected layout, desktop navigation, and mobile bottom navigation | `boschwie`, `rlarbi` |
| Testing and CI | Unit tests, type checking, linting, production builds, and Compose validation | `boschwie`, all contributors |

## Modules

The table below lists only modules that are currently implemented and claimed. Major
modules are worth 2 points and minor modules are worth 1 point.

| Module | Type | Points | Implementation | Contributors |
| --- | --- | ---: | --- | --- |
| Frontend and backend frameworks | Major | 2 | React/Vite frontend and Fastify backend, both written in TypeScript | All members |
| Standard user management | Major | 2 | Editable profiles, avatar upload/default avatar, friends, presence, and public profiles | `rlarbi`, `boschwie`, `alrey` |
| Remote authentication | Minor | 1 | OAuth 2.0 authentication and profile synchronization through the 42 API | `alrey`, `rlarbi` |
| ORM | Minor | 1 | Prisma contract, typed queries, authored migrations, and PostgreSQL integration | All members |
| Custom design system | Minor | 1 | Peerly tokens plus more than ten reusable layout, form, profile, friend, navigation, and chart components | `eperrier`, `rlarbi`, `boschwie` |
| Advanced analytics dashboard with data visualization | Major | 2 | `/analytics` page: line, bar, step and donut charts with tooltips and toggles, date ranges and source filters, live updates over a WebSocket, PDF and CSV exports | `eperrier`, `rlarbi` |
| User activity analytics and insights dashboard | Minor | 1 | Daily activity per user (time online, sign-ins, tasks, friends, messages, 42 logtime) with streaks, active days, best weekday, and comparison with the previous period | `eperrier` |
| **Total currently claimed** |  | **10** |  |  |

The point list must be updated as additional modules become complete. An unfinished
page or a partially implemented requirement is intentionally not claimed.

### Analytics data and live updates

- **Peerly activity**: time online (one minute per presence heartbeat, counted once
  across tabs), sign-ins, and completed tasks are counted per user and per day
  (`UserDailyActivity`, Paris time). Friends added and messages sent are read from
  the existing `Friendship` and `Message` tables.
- **42 history**: after each 42 sign-in, the backend fetches the daily cluster logtime
  (`locations_stats`) and the correction point history (`correction_point_historics`)
  in the background. Only new data is requested, with at most 6 calls spaced 500 ms
  apart; a 42 API failure never blocks the sign-in.
- **Report**: `GET /analytics/me?from&to&sources` returns the days, totals, breakdown,
  and insights for a period of up to 366 days. `GET /analytics/me/export.csv` returns
  the same data as a CSV file; the PDF is built in the browser with jsPDF.
- **Live updates**: the page listens on `GET /analytics/ws`. The backend sends an
  `analytics:changed` event when the user's data changes, and the page reloads its
  report. While the socket is down, the page polls every 30 seconds instead.

## Individual Contributions

### rlarbi

- coordinated team communication and feature distribution;
- implemented profile viewing/editing, avatars, and public profiles;
- implemented the friendship data model, API, interface, and presence tracking;
- integrated and presented 42 cursus, skill, project, and account statistics;
- contributed responsive navigation, Docker fixes, CORS, and CI corrections;
- resolved authentication, Prisma timestamp, and planner authorization issues.

### boschwie

- implemented the authenticated application layout and protected routing;
- centralized frontend authentication calls, session refresh, and logout;
- developed the settings foundation and related translations;
- maintained Docker development workflows, Make targets, environment handling, and CI;
- introduced and expanded backend/frontend Vitest coverage;
- fixed form validation, CORS, JWT configuration, and application routing issues.

### alrey

- implemented registration backend routes and part of the login flow;
- implemented the initial 42 OAuth handler and 42 authentication button;
- improved reusable form inputs and registration behavior;
- added the incoming friend-request indicator to the navigation;
- contributed authentication fixes and integration support.

### eperrier

- designed the authentication pages and shared design tokens;
- implemented password reset, email confirmation, and password creation for 42 accounts;
- implemented Nodemailer, Mailpit, localized templates, and SMTP security;
- added rate limiting, transaction-safe token handling, password consistency, and tests;
- implemented legal pages and authentication translations in three languages;
- implemented the activity analytics page: activity tracking, 42 history sync, report
  and CSV API, charts, insights, PDF export, and live updates.

### sben-has

- implemented the planner backend and frontend;
- developed list/task creation, persistence, editing, deletion, completion, and ordering;
- added planner search, visibility controls, sharing permissions, and due dates;
- contributed early registration, token, cookie, and session integration;
- fixed planner controls and database synchronization issues.

## Resources

Primary references used during development:

- [React documentation](https://react.dev/)
- [Vite documentation](https://vite.dev/)
- [Fastify documentation](https://fastify.dev/docs/latest/)
- [Prisma documentation](https://www.prisma.io/docs/)
- [PostgreSQL documentation](https://www.postgresql.org/docs/)
- [Docker Compose documentation](https://docs.docker.com/compose/)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [i18next documentation](https://www.i18next.com/)
- [42 API documentation](https://api.intra.42.fr/apidoc)
- [OAuth 2.0 authorization framework](https://datatracker.ietf.org/doc/html/rfc6749)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)

### Use of artificial intelligence

AI-assisted tools were used as development aids for:

- explaining unfamiliar React, TypeScript, Docker, Prisma, OAuth, and Git concepts;
- investigating compiler, runtime, migration, and CI errors;
- proposing small refactors, test cases, translations, and documentation drafts;
- reviewing accessibility, security, and responsive-layout risks;
- comparing the implementation with the project subject requirements.

AI output was reviewed and adapted by team members. Architecture decisions,
credentials, final code, testing, and merge decisions remained the responsibility of
the team. No secret values are intentionally included in AI prompts or committed files.

## Known Limitations

- The chat page and several advanced settings are not complete and are not claimed as modules.
- Local development currently uses HTTP. TLS termination is a remaining mandatory task.
- The three-language module is not claimed until every planner string uses i18next.
- The privacy policy does not yet describe the activity data used by the analytics page.
- Planner ownership is enforced by the service; its logical task/list relation should
  later be represented by an explicit database foreign key.

## Additional Documentation

- [Git workflow and contribution rules](CONTRIBUTING.md)
- [Email configuration](docs/email.md)
