# DevIdentity full-stack extension

## Implementation

Preserved the existing landing page, theme and profile controls. Added a same-origin Express API, PostgreSQL migrations, secure cookie sessions, account workspace, editor, preview and public profile rendering.

## Verification

Executed the migration against a local PostgreSQL 18 instance. The API integration suite passed eight tests covering validation, duplicate accounts, authentication, CSRF, ownership, safe rendering, publishing, logout, expiry and rate limiting. A headless Chrome UI run completed registration, editing, preview, publishing, unpublishing and logout.

## Deployment

The application has not been deployed to a public backend host. GitHub Pages cannot execute Node.js or PostgreSQL. Follow the README for environment configuration, migrations and hosting requirements.
