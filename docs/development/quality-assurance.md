# Quality Assurance

## 1. Overview

HandwerkFlow uses automated testing, static analysis, code formatting,
and dependency auditing to maintain a reliable and maintainable codebase.

Quality checks are part of the development workflow and are integrated
into continuous integration using GitHub Actions.

## 2. Backend Quality Tools

| Tool           | Responsibility                    |
| -------------- | --------------------------------- |
| Pest           | Automated PHP testing             |
| PHPUnit        | PHP testing infrastructure        |
| Laravel Pint   | PHP code formatting               |
| Larastan       | Laravel-aware static analysis     |
| PHPStan        | PHP static analysis               |
| Composer Audit | Dependency vulnerability auditing |
| PostgreSQL     | Database integration testing      |

### Static Analysis

PHPStan is configured at level 6 with Larastan.

Configuration:

`apps/api/phpstan.neon`

Analysis includes:

- Application code
- Bootstrap files
- Configuration files
- Database files
- Route definitions

Static analysis errors should be resolved rather than suppressed
without a documented justification.

Test files are not currently included in static analysis.

### Backend Commands

Run from the repository root:

```bash
source scripts/activate.sh
cd apps/api
```

Run automated tests:

```bash
php artisan test
```

Run static analysis:

```bash
composer analyse
```

Format PHP code:

```bash
./vendor/bin/pint
```

Check PHP formatting:

```bash
./vendor/bin/pint --test
```

Validate and audit dependencies:

```bash
composer validate --strict
composer audit
```

## 3. Database Testing Safety

Backend feature tests use a dedicated PostgreSQL database.

| Property    | Development  | Testing           |
| ----------- | ------------ | ----------------- |
| Database    | handwerkflow | handwerkflow_test |
| Username    | handwerkflow | handwerkflow_test |
| Environment | local        | testing           |

The testing database uses a restricted PostgreSQL role.

Database safety is enforced through:

1. PostgreSQL database permissions.
2. PHPUnit environment configuration.
3. Application-level database safety verification.

### Database Safety Guard

Location:

`apps/api/tests/Support/DatabaseSafetyGuard.php`

The guard verifies:

- The application environment is testing.
- Configuration is not cached.
- PostgreSQL is the default database driver.
- The configured database name is correct.
- The configured database username is correct.
- Database URL overrides are not present.
- The connected database identity matches the expected identity.
- The current and session database users match the testing role.

The guard runs during test application creation before database
testing traits are initialized.

Unsafe or unverifiable configurations cause tests to fail immediately.

### Limitations

The guard verifies the default database connection during application
creation.

It does not prevent subsequent connection changes, direct database
commands, or destructive Artisan commands executed outside the test
lifecycle.

Parallel database testing is not currently supported.

Never execute destructive database commands against the development
or production database.

## 4. Backend Testing Strategy

Backend tests are organized into:

- Feature tests
- Unit tests
- Architecture tests
- Infrastructure tests

Current automated checks cover:

- Application availability
- Versioned API routing
- API response contracts
- Exception rendering
- Validation error responses
- HTTP response headers
- Database health checks
- Database testing safety
- Module registration
- Architecture dependency rules

Database-backed business features must include integration tests.

Tenant-owned resources must include authorization and cross-tenant
isolation tests.

## 5. Frontend Quality Tools

| Tool                         | Responsibility                    |
| ---------------------------- | --------------------------------- |
| TypeScript                   | Static type checking              |
| ESLint                       | Code quality                      |
| Prettier                     | Code formatting                   |
| Tailwind CSS Prettier Plugin | Utility class ordering            |
| Vitest                       | Automated testing                 |
| React Testing Library        | Component testing                 |
| jest-dom                     | DOM assertions                    |
| user-event                   | User interaction simulation       |
| jsdom                        | Browser environment simulation    |
| V8 Coverage                  | Test coverage reporting           |
| npm Audit                    | Dependency vulnerability auditing |

## 6. TypeScript Standards

The frontend uses strict TypeScript configuration.

Important compiler options include:

- strict
- noUncheckedIndexedAccess
- noImplicitReturns
- noUnusedLocals
- noUnusedParameters
- forceConsistentCasingInFileNames

Explicit use of the any type is prohibited by ESLint.

Type-only imports should use the import type syntax.

TypeScript definitions do not validate external data at runtime.

External data must be validated where appropriate before it is
used by application logic.

## 7. Import Conventions

The @/ alias resolves to the frontend src directory.

Example:

```typescript
import { env } from '@/shared/config/env'
```

Use relative imports for closely related files within the same
directory.

Use path aliases when importing across application features and
shared directories.

Aliases are configured in TypeScript and Vite.

## 8. Frontend Formatting

Prettier is responsible for frontend code formatting.

Formatting conventions:

- Two-space indentation
- Single quotes
- No semicolons
- Trailing commas
- LF line endings
- Preferred line width of 100 characters
- Automatic Tailwind CSS class ordering

ESLint formatting conflicts are disabled through
eslint-config-prettier.

Generated files, dependency directories, and coverage reports are
excluded from formatting.

## 9. Frontend Testing Strategy

Tests are colocated with the source files they cover.

Example:

```text
src/
  features/
    public-portal/
      pages/
        HomePage.tsx
        HomePage.test.tsx
  shared/
    lib/
      api/
        health.ts
        health.test.ts
  test/
    setup.ts
    setup.test.ts
```

Frontend tests should focus on observable behavior rather than
implementation details.

Preferred testing practices:

- Query elements using accessible roles and labels.
- Simulate realistic user interactions.
- Mock external dependencies when appropriate.
- Verify loading, success, and failure states.
- Verify request cancellation and component cleanup.
- Avoid unnecessary assertions against CSS classes.

Frontend unit and component tests do not require a running backend.

## 10. API Runtime Validation

The API health service validates external response data before
returning it to the application.

Validation includes:

- Response object structure
- Successful response indicator
- Health status
- Application availability
- Database availability

Malformed responses are rejected even when the HTTP status indicates
success.

## 11. Frontend Commands

Run from the repository root:

```bash
cd apps/web
```

Check TypeScript:

```bash
npm run typecheck
```

Check ESLint:

```bash
npm run lint
```

Format code:

```bash
npm run format
```

Check formatting:

```bash
npm run format:check
```

Run tests:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Generate coverage reports:

```bash
npm run test:coverage
```

Build the application:

```bash
npm run build
```

Audit dependencies:

```bash
npm audit
```

## 12. Coverage Reports

Frontend coverage reports are generated in:

`apps/web/coverage/`

Available formats:

- Terminal summary
- HTML report
- LCOV report

Coverage reports are excluded from Git.

Coverage is used to identify untested behavior rather than as the
sole measure of software quality.

No minimum coverage threshold is currently enforced.

## 13. Quality Baseline

The initial quality foundation established the following results.

### Backend

| Metric                 | Result    |
| ---------------------- | --------- |
| Automated tests        | 70 passed |
| Assertions             | 188       |
| PHPStan level          | 6         |
| Static analysis errors | 0         |
| Formatting             | Passed    |

### Frontend

| Metric             | Result    |
| ------------------ | --------- |
| Test files         | 4 passed  |
| Automated tests    | 20 passed |
| Statement coverage | 92.30%    |
| Branch coverage    | 85.18%    |
| Function coverage  | 90%       |
| Line coverage      | 92%       |
| Type checking      | Passed    |
| Linting            | Passed    |
| Formatting         | Passed    |
| Production build   | Passed    |

These results represent the foundation-stage codebase and are not
permanent coverage guarantees.

## 14. Pre-Commit Checklist

Before committing changes:

- Run relevant automated tests.
- Run static analysis or TypeScript checks.
- Check code formatting.
- Run linting.
- Review dependency audit results when dependencies change.
- Review Git changes.
- Ensure secrets and generated files are not staged.
- Update affected documentation.

## 15. Planned Quality Improvements

Future development will introduce:

- Authentication and authorization tests
- Tenant isolation tests
- Business workflow integration tests
- Browser-based end-to-end testing with Playwright
- Accessibility testing
- Performance testing
- Coverage thresholds for critical business logic
- OpenAPI runtime contract testing
- Automatic branch protection when available
- Production deployment verification

## 16. Continuous Integration

Automated quality checks are implemented using GitHub Actions.

The repository includes three independent workflows:

- Backend CI
- Frontend CI
- OpenAPI CI

All three workflows have been successfully executed on
the main branch.

Development changes must pass the relevant local checks
and all CI workflows before integration.

Automatic branch protection is currently deferred due to
the private repository's account restrictions.

For branching conventions, pull requests, CI configuration,
and release procedures, see:

[GitHub Workflow and Continuous Integration](github-workflow.md).
