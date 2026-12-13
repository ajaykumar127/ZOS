# Lightweight audit database

ZOS now supports a real, local SQLite database for account sessions and audit receipts. Sign in with **ajaykumar** and the unchanged password **Admin01!**. The displayed identity is **Ajay Kumar**. Clicking the bottom-left profile in the command center, or the name on the welcome/setup screens, opens a full activity-history page in the application pane, with Access and Changes & decisions filters, scope selection, pagination and field-level before/after values. Use Back to return to the previous workspace, welcome screen or onboarding stage; browser Back and Forward also work.

## Run the database-backed application

Use the project's supported Node 24.15+ LTS line and run:

```sh
npm ci --ignore-scripts
npm start
```

Open `http://127.0.0.1:4187/` in a regular browser. The server listens only on the local loopback interface. The database is created automatically at `data/audit.sqlite`; the first account is initialized once. Opening `preview.html` as a file is still supported, but that mode uses browser-local history and does not connect to SQLite. The desktop right-pane browser may block local-server URLs; that browser policy does not stop use in a regular browser.

`PORT` changes the listening port. `ZOS_AUDIT_DB` changes the database location. `ZOS_BOOTSTRAP_PASSWORD` optionally supplies the first account's password when creating a new database; it does not silently rotate the password of an existing account. Keep the requested default only for this local prototype.

## Why SQLite

SQLite is a good fit for a lightweight, single-server audit store: no separate database service, a compact on-disk database and SQL queries for history. Its own guidance supports embedded and application-specific server storage. [SQLite use cases](https://www.sqlite.org/whentouse.html)

The implementation uses Node's built-in `node:sqlite` binding, avoiding a runtime npm database dependency. It uses prepared statements, transactions, a rollback journal, full synchronization and a bounded busy timeout. Node's SQLite API maturity varies by release; this implementation is tested with Node 24.15. [Node SQLite documentation](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)

Choose PostgreSQL when the audit service needs multiple application servers, substantial concurrent writes, central tenant authorization or managed high availability. The browser's event contract and HTTP interface can remain stable while the storage adapter changes. This audit database is independent of the portable Agent Memory storage architecture.

## What is stored

| Record | Contents |
| --- | --- |
| Account | Stable user ID, username, display name, salted scrypt password hash and creation time |
| Session | Hash of an opaque session token, user ID, session ID and expiry; never the raw cookie token |
| Server-observed access | Successful sign-in, denied sign-in and sign-out, recorded by the authentication service |
| Browser-reported activity | Known page/subview visits, inspectors, profile-history views, explicit rehearsals and existing simulated control changes |
| Change details | Allowed field paths, before/after values, outcome, scope, policy references and correlation ID |
| Receipt metadata | Server sequence and receipt time, authenticated receiving account/session, plus separately labeled browser-reported occurrence time/session |

Failed credential and rate-limit sign-ins use an anonymous actor with no authenticated session. When the submitted username exactly resolves to an existing account, the server records a separate `subjectAccount: {id, name}` reference so that account can see attempts against it in Access history. This identifies the targeted account, not the initiating person. The reason is generic; submitted passwords and unknown username values are never stored. Successful sign-ins retain the authenticated actor. The personal-history endpoint returns the authenticated account’s own activity plus server-observed denied sign-ins targeting that account. Client-supplied actor or account-subject fields cannot select another person’s history, create a trusted failed-sign-in association, or impersonate an account during ingestion. Anonymous failures with no resolved account remain outside personal history. Region labels on browser events describe the reported simulation context; they are not proof of production tenant authorization.

Server-observed authentication is distinct from browser-reported business activity. A SQLite receipt proves the local server received a report from the authenticated account. It does not prove that a real ERP mutation occurred, and a browser can still fabricate its own simulated event contents.

Schema migration 002 adds an indexed, nullable account-subject reference without changing historical audit rows. Old anonymous failures remain unassigned because no trustworthy target username was retained; the migration cannot reconstruct them. New associations survive service restart and use the same scope, kind and cursor filters as other personal records.

## Delivery and integrity

Large changes are split into bounded, numbered parts with a shared change-set ID, correlation ID and total field count; no changed field is dropped. These remain browser-reported parts, not a server assertion that a complete business transaction occurred.

New events captured during an authenticated server session enter a per-event browser outbox. The client sends bounded batches and removes items only after server acknowledgment. The server deduplicates by account and client event ID; a reused ID with different normalized content is rejected. Batch validation and insertion are transactional. Prior browser-local history is not automatically imported or relabeled as server-verified history.

A reconnect or later sign-in by the same account can deliver pending reports. The receiving server session is authoritative; the report's original browser session and time remain explicitly unverified metadata. Delivery failures remain visible. If browser storage is unavailable, queued events can survive only while that tab stays open.

The API exposes no update or delete operation for audit events, and schema triggers block routine event changes. The database owner can still alter the file or schema. This is not a cryptographically tamper-evident log, WORM archive or compliance certification. Frontend state changes and their audit delivery are not one shared database transaction; production operations would need a transactional outbox in the authoritative service.

Sessions use HttpOnly, SameSite=Strict cookies with an eight-hour expiry. POST endpoints require the expected loopback Host, exact same-origin Origin and JSON content type. Login attempts are rate limited. The server does not enable cross-origin access and does not expose database, environment, backend source or migration files through static routes. The local cookie is intended for loopback HTTP; a future network deployment requires TLS, secure cookie policy, enterprise identity and deployment review.

## Git and backups

Commit the server code, SQL migrations, tests and this documentation. **Do not commit live database files, backups, session data or environment files.** `.gitignore` and the downloadable code package exclude `data/`, SQLite database sidecars and database files. Git therefore versions how audit storage works, while the database retains what happened.

For a consistent snapshot while the server runs:

```sh
npm run audit:backup
# Or choose a new destination:
npm run audit:backup -- ./data/backups/manual-snapshot.sqlite
```

The backup command uses SQLite's backup API, restricts the resulting file to the account owner on supported systems and refuses to overwrite an existing destination. Backups include audit/account metadata and must be protected accordingly. To restore, stop the server, preserve the current database, and start against a tested backup using `ZOS_AUDIT_DB`. No automatic retention deletion is configured; define a retention and deletion process before broader use.

## Implementation map

- `server/migrations/001-audit.sql`: account, session and audit tables, indexes and append-only triggers.
- `server/migrations/002-audit-account-subject.sql`: optional known-account associations for denied sign-ins, without rewriting old evidence.
- `server/audit-store.mjs`: authentication, schema initialization, validated ingestion and history queries.
- `server/http-api.mjs`, `serve.mjs`: local authenticated API and protected static serving.
- `dist/audit-client.js`: acknowledged delivery, retry outbox and server requests.
- `dist/audit-access.js`: declared access/interaction observations with redraw deduplication.
- `dist/account-history.js`: personal history UI.
- `scripts/audit-backup.mjs`: consistent backup command.

Automated checks cover authentication, origin and host rejection, identity binding, persistent reopen, duplicate/conflicting ingestion, invalid-batch rollback, redaction, own-history filtering, failed-sign-in association, anonymous initiators, association-spoofing rejection, legacy migration, pagination, static-file boundaries, transport retries, access observations, personal history, expiry/logoff behavior and backups. They do not establish production security or legal compliance.
