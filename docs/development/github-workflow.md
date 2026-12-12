# GitHub Workflow and Continuous Integration

## 1. Overview

HandwerkFlow follows GitHub Flow with short-lived branches,
pull requests, automated quality checks, and a stable main branch.

The repository is currently private during active development.

The primary goals are:

- Maintain a stable main branch.
- Detect defects before merging changes.
- Prevent accidental exposure of sensitive information.
- Maintain a readable development history.
- Ensure consistent development practices.
- Prepare the project for a future public portfolio release.

## 2. Branching Strategy

The main branch represents the latest integrated and verified
version of the project.

All development work must be performed in dedicated branches.

### Branch Naming

| Prefix    | Purpose                | Example                    |
| --------- | ---------------------- | -------------------------- |
| feat/     | New functionality      | feat/customer-management   |
| fix/      | Bug fixes              | fix/work-order-validation  |
| refactor/ | Internal improvements  | refactor/tenant-resolution |
| docs/     | Documentation          | docs/api-authentication    |
| test/     | Automated tests        | test/tenant-isolation      |
| chore/    | Maintenance            | chore/dependency-updates   |
| ci/       | Continuous integration | ci/backend-workflow        |
| style/    | Formatting changes     | style/code-formatting      |

Branches should be focused, short-lived, and deleted after
successful integration.

## 3. Development Workflow

### Start a New Task

    git switch main
    git pull --ff-only origin main
    git switch -c feat/example-feature

### Implement and Verify Changes

Implement the required changes and execute the relevant
local quality checks before committing.

Review the working tree:

    git status
    git diff
    git diff --check

### Commit Changes

Stage only the files related to the current task.

    git add <file-paths>
    git diff --cached --check
    git commit -m "feat: implement example feature"

### Push the Branch

    git push -u origin feat/example-feature

### Open a Pull Request

Create a pull request targeting the main branch.

The pull request should describe:

- The purpose of the change.
- The implemented functionality.
- Relevant architectural decisions.
- Testing and verification results.
- Known limitations or follow-up tasks.

### Review and Merge

Before merging:

- Review the changed files.
- Confirm that all CI workflows have passed.
- Resolve merge conflicts if necessary.
- Confirm that no sensitive information is included.

Use a merge commit to preserve the development history.

Delete the remote branch after merging.

### Synchronize the Local Repository

    git switch main
    git pull --ff-only origin main
    git branch -d feat/example-feature
    git fetch --prune
    git status

## 4. Commit Message Convention

HandwerkFlow follows Conventional Commits.

Format:

    type(scope): description

Examples:

    feat(api): implement customer management
    feat(web): add dashboard layout
    fix(api): prevent invalid status transitions
    test(api): verify tenant isolation
    docs(api): document authentication endpoints
    ci(web): improve frontend quality checks
    chore(deps): update development dependencies
    refactor(api): simplify tenant resolution

Commit messages should be concise, descriptive, and written
in English.

## 5. Continuous Integration

GitHub Actions provides automated quality verification.

Three independent workflows are currently implemented.

| Workflow    | Configuration                     |
| ----------- | --------------------------------- |
| Backend CI  | .github/workflows/backend-ci.yml  |
| Frontend CI | .github/workflows/frontend-ci.yml |
| OpenAPI CI  | .github/workflows/openapi-ci.yml  |

All workflows run on:

- Pushes to branches.
- Pull requests targeting main.
- Manual workflow dispatch when available.

Each workflow uses read-only repository permissions.

Concurrency controls cancel outdated runs within the same
workflow and Git reference.

## 6. Backend CI

The backend workflow verifies the Laravel application.

### Environment

- Ubuntu 24.04
- PHP 8.5
- Composer 2
- PostgreSQL 18 Alpine

### Quality Checks

1. Validate Composer configuration.
2. Install dependencies.
3. Check PHP platform requirements.
4. Audit Composer dependencies.
5. Prepare the application environment.
6. Create an isolated testing database.
7. Check code formatting with Laravel Pint.
8. Run Larastan and PHPStan static analysis.
9. Execute database migrations.
10. Run automated tests.

### Local Verification

From the repository root:

    source scripts/activate.sh
    cd apps/api

    composer validate --strict
    composer check-platform-reqs
    composer audit
    vendor/bin/pint --test
    composer analyse
    php artisan test

The local PostgreSQL service must be available before running
database-dependent tests.

## 7. Database Safety in CI

Backend CI uses an ephemeral PostgreSQL service container.

The testing database is:

    handwerkflow_test

The testing database user is:

    handwerkflow_test

The testing role is not a PostgreSQL superuser and does not
have database creation, role creation, replication, or
row-level security bypass privileges.

The Laravel DatabaseSafetyGuard verifies the testing
environment and database identity before application tests.

CI database credentials are temporary and must never be
reused in production or persistent environments.

CI does not connect to the local development database or
a production database.

## 8. Frontend CI

The frontend workflow verifies the React application.

### Environment

- Ubuntu 24.04
- Node.js 24
- npm

### Quality Checks

1. Install locked dependencies using npm ci.
2. Audit dependencies.
3. Check Prettier formatting.
4. Check TypeScript.
5. Run ESLint.
6. Run automated tests with coverage.
7. Build the production application.

### Local Verification

From the repository root:

    cd apps/web

    npm ci
    npm audit
    npm run format:check
    npm run typecheck
    npm run lint
    npm run test:coverage
    npm run build

The frontend tests currently use mocked API interactions.

Full browser-based end-to-end testing will be introduced
during later development phases.

## 9. OpenAPI CI

The OpenAPI workflow validates the REST API specification.

### Files

    docs/api/openapi.yaml
    docs/api/redocly.yaml

### Validation Tool

Redocly CLI 2.90.0 is explicitly versioned to reduce
unexpected validation changes.

### Local Verification

From the repository root:

    npx --yes @redocly/cli@2.90.0 lint docs/api/openapi.yaml --config docs/api/redocly.yaml

### Temporary Rule Exceptions

The following rules are currently disabled:

- info-license
- operation-4xx-response

The license rule will be reviewed before the public release.

The 4xx response rule must be re-enabled when business
endpoints are introduced.

OpenAPI linting validates the API description but does not
guarantee that every documented response matches the
running application.

## 10. Branch Protection

Automatic branch protection is currently deferred.

GitHub indicates that branch protection rules will not be
enforced for the private repository under the current
account configuration.

The repository will remain private during active development.

Until automatic enforcement becomes available, the following
rules are mandatory development conventions:

- Do not push development changes directly to main.
- Create a dedicated branch for every task.
- Use pull requests for integration.
- Wait for all CI checks to pass before merging.
- Do not force-push main.
- Do not delete main.
- Resolve merge conflicts before integration.

These conventions are manually enforced by the maintainer.

### Planned Branch Protection Configuration

| Setting                     | Planned Value             |
| --------------------------- | ------------------------- |
| Protected branch            | main                      |
| Require pull requests       | Enabled                   |
| Required reviewer approvals | None for solo development |
| Require status checks       | Enabled                   |
| Require up-to-date branches | Enabled                   |
| Prevent bypassing rules     | Enabled                   |
| Require linear history      | Disabled                  |
| Allow force pushes          | Disabled                  |
| Allow branch deletion       | Disabled                  |

Required checks:

- Backend Quality Checks
- Frontend Quality Checks
- OpenAPI Validation

Automatic enforcement will be reviewed before the public
release or when the repository becomes eligible.

## 11. Repository Security

Sensitive files must never be committed.

Examples include:

- Environment files containing real credentials.
- Composer authentication files.
- Private SSH keys.
- API tokens.
- Database credentials.
- Signing certificates.
- Production configuration secrets.

Environment example files may be committed only when they
contain empty values or safe placeholders.

SSH authentication is used for repository access.

Private SSH keys must remain on the developer's machine.

Repository history must be reviewed for sensitive information
before changing repository visibility to public.

## 12. Failed CI Checks

A failed CI check must be investigated before merging.

The standard procedure is:

1. Open the failed workflow run.
2. Identify the failing job and step.
3. Review the relevant logs.
4. Reproduce the issue locally when possible.
5. Implement the correction in the existing branch.
6. Commit and push the correction.
7. Wait for the new workflow run to complete.

Failed historical runs may remain visible in GitHub Actions.

A successful subsequent run verifies the corrected commit.

## 13. Versioning and Releases

HandwerkFlow uses Semantic Versioning.

    MAJOR.MINOR.PATCH

During initial development, versions use the 0.x series.

The first planned release is:

    v0.1.0

This release represents the verified application foundation,
not a production-ready business application.

Release tags must reference verified commits on main.

All required CI workflows must pass before a release is
created.

## 14. Current Limitations

- Automatic branch protection is not enforced.
- CI workflows currently run for all branch pushes.
- Push and pull request events may trigger duplicate checks.
- No minimum frontend coverage threshold is enforced.
- Full end-to-end browser tests are not implemented.
- OpenAPI runtime contract testing is not implemented.
- GitHub Actions dependencies use version tags rather than
  immutable commit SHA references.
- Continuous deployment is not configured.

These limitations will be reviewed as the project evolves.

## 15. Related Documentation

- [Local Setup](local-setup.md)
- [Database Setup](database.md)
- [Quality Assurance](quality-assurance.md)
- [Backend Architecture](../architecture/backend-architecture.md)
- [Frontend Architecture](../architecture/frontend-architecture.md)
- [API Documentation](../api/README.md)
