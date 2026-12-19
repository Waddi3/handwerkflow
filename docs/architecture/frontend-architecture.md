# HandwerkFlow Frontend Architecture

## 1. Architecture Overview

HandwerkFlow uses a standalone React single-page application
that communicates with the Laravel backend through a versioned
REST API.

The frontend follows a feature-based architecture to maintain
clear business boundaries, reusable components, and scalable
application organization.

## 2. Technology Stack

| Technology   | Responsibility                       |
| ------------ | ------------------------------------ |
| React        | User interface development           |
| TypeScript   | Static type safety                   |
| Vite         | Development server and build tooling |
| React Router | Client-side routing                  |
| Tailwind CSS | Utility-first styling                |
| Axios        | HTTP communication                   |
| ESLint       | Static code analysis                 |
| npm          | Dependency management                |

Exact dependency versions are maintained in package.json
and package-lock.json.

## 3. Application Structure

```text
apps/web/
├── public/
├── src/
│   ├── app/
│   │   ├── layouts/
│   │   ├── providers/
│   │   ├── router/
│   │   └── App.tsx
│   ├── assets/
│   ├── features/
│   ├── i18n/
│   │   └── locales/
│   │       ├── de/
│   │       └── en/
│   ├── shared/
│   │   ├── components/
│   │   ├── config/
│   │   ├── constants/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── types/
│   │   └── utils/
│   ├── styles/
│   ├── test/
│   ├── main.tsx
│   └── vite-env.d.ts
├── .env.example
├── package.json
├── package-lock.json
└── vite.config.ts
```

## 4. Business Features

| Feature          | Responsibility                         |
| ---------------- | -------------------------------------- |
| auth             | Authentication and account recovery    |
| companies        | Company management                     |
| users            | User and membership management         |
| customers        | Customer records and addresses         |
| technicians      | Technician management                  |
| service-requests | Customer service requests              |
| work-orders      | Work order management                  |
| scheduling       | Appointments and calendar              |
| work-reports     | Work reports and attachments           |
| notifications    | Application notifications              |
| dashboard        | Operational overview                   |
| settings         | Application and company settings       |
| public-portal    | Public pages and customer interactions |

Feature directories are implemented incrementally.

A feature may contain pages, components, hooks, API functions,
schemas, types, and utilities when required.

## 5. Dependency Rules

- Shared components must not depend on business features.
- Application-level components coordinate routing and providers.
- Business-specific logic belongs to its corresponding feature.
- Cross-feature dependencies should remain explicit.
- Circular dependencies should be avoided.
- Reusable abstractions are introduced only when justified.
- Components should remain focused and maintainable.
- API communication should use the centralized HTTP client.

### Import Path Aliases

The @/ alias resolves to the src directory.

Path aliases are configured in both TypeScript and Vite.

Relative imports are preferred for closely related files
within the same directory.

Path aliases are preferred for imports across application
features and shared directories.

## 6. Application Routing

React Router provides client-side navigation using
the Data Router API.

The router is configured in:

```text
src/app/router/index.tsx
```

Route composition lives in `src/app/router/routes.tsx` and the browser
router is initialized in `src/app/router/index.tsx`. Public, authentication,
platform and workspace routes use nested layouts and role-aware gates.

Pages and heavier layouts are loaded with static dynamic imports and
React.lazy/Suspense. Each lazy element has a localized loading state.
A root route error boundary offers explicit reload or home navigation
without displaying internal exception details. The application does not
automatically retry failed chunks in a reload loop.

Landing and not-found pages remain part of the initial route graph.
Use `npm run build && npm run analyze:bundle` to measure the initial
static JavaScript dependency graph separately from deferred chunks.
The backend remains responsible for authorization and tenant isolation.

Production hosting must support SPA fallback routing.

Frontend route protection is not a security boundary.

## 7. API Communication

The frontend communicates with the backend through Axios.

```text
React Application
        |
        v
Centralized Axios Client
        |
        v
Vite Development Proxy
        |
        v
Laravel REST API
        |
        v
PostgreSQL
```

Important files:

```text
src/shared/config/env.ts
src/shared/lib/api/client.ts
src/shared/lib/api/health.ts
src/shared/types/api.ts
```

The HTTP client provides a centralized API base URL,
request timeout, and JSON response preferences.

The current health check verifies basic frontend-to-backend
communication.

TypeScript response types provide compile-time safety but
do not validate API responses at runtime.

See [API Documentation](../api/README.md).

### Runtime Response Validation

TypeScript types do not guarantee the validity of external
JSON responses at runtime.

The API health service validates the response structure,
success indicator, health status, and availability checks.

Invalid responses are rejected even when the HTTP request
returns a successful status code.

## 8. Environment Configuration

| Variable          | Responsibility                |
| ----------------- | ----------------------------- |
| VITE_APP_NAME     | Application display name      |
| VITE_API_BASE_URL | Versioned API base URL        |
| API_PROXY_TARGET  | Development proxy destination |

Variables prefixed with VITE_ are exposed to client-side code.

Secrets and private credentials must never be stored in
client-side environment variables.

The local development proxy forwards API requests to Laravel.

Production API routing and authentication configuration
will be defined during deployment preparation.

## 9. State Management Strategy

The planned state management approach distinguishes between:

- Local component state
- Shared client-side state
- Remote server state
- Form state
- Authentication state

React hooks are used for local component state.

TanStack Query is planned for server state management.

React Hook Form and Zod are planned for form handling
and validation.

Additional global state management will be introduced
only when justified.

## 10. Styling and Design System

Tailwind CSS provides the styling foundation.

The planned design system will include:

- Semantic color tokens
- Typography standards
- Consistent spacing
- Reusable UI components
- Accessible interaction states
- Responsive layouts
- Light and dark themes

Temporary foundation styles do not represent the final
HandwerkFlow visual identity.

## 11. Visual Design Principles

HandwerkFlow should provide a calm, professional,
human-centered interface designed for daily business use.

### Color

Use a restrained color palette with neutral surfaces
and carefully selected accent colors.

Colors should communicate meaning, priority, and status
rather than serve as unnecessary decoration.

Avoid excessive gradients, visual noise, and decorative effects.

### Visual Hierarchy

Important information should receive greater visual emphasis
through size, position, typography, and spacing.

Content blocks should be sized according to their purpose,
information density, and operational importance.

### Layout Diversity

Pages should share a consistent visual identity without
repeating identical layouts unnecessarily.

Use balanced asymmetric layouts where appropriate.

For example, a dashboard may contain one prominent
analytical panel alongside smaller supporting panels.

Scheduling pages should prioritize calendar interactions,
while work order pages should prioritize operational
information and actions.

### Human-Centered Experience

Design decisions should support real workflows rather
than follow generic dashboard templates.

Use intentional spacing, clear typography, meaningful
empty states, and subtle interaction feedback.

Animations should be purposeful and restrained.

## 12. Responsive Design

The application must support:

- Small mobile devices
- Larger smartphones
- Tablets
- Laptops
- Desktop monitors
- Ultrawide and high-resolution displays

Layouts should adapt their structure to available space
rather than simply shrink desktop content.

Responsive behavior must consider navigation, tables,
forms, calendars, charts, dialogs, and touch interactions.

Both portrait and landscape orientations should be supported
where appropriate.

## 13. Theme Management

The planned theme system supports:

- Light mode
- Dark mode
- System preference

Theme preferences will be persisted locally.

Both themes must provide consistent visual quality,
readability, and accessible contrast.

Class-based dark mode styling is currently configured.

A complete theme provider and theme selection interface
will be implemented later.

## 14. Internationalization

German is the default application language.

English is the secondary supported language.

The planned internationalization system includes:

- Centralized translation resources
- Language switching
- Dynamic document language
- Locale-aware dates and numbers
- EUR currency formatting
- Europe/Berlin time zone presentation

User-generated content must not be translated automatically.

Current placeholder pages contain temporary text.

## 15. Accessibility

The application targets WCAG 2.2 Level AA.

Accessibility considerations include:

- Semantic HTML
- Keyboard navigation
- Visible focus indicators
- Accessible form labels
- Appropriate color contrast
- Screen reader compatibility
- Reduced motion preferences
- Accessible status announcements

Accessibility compliance must be verified through testing.

## 16. Mobile Application Integration

The web application will include a Download App entry point.

Before mobile application availability, the entry point
will display an appropriate coming-soon state.

Download destinations will be configurable when the
mobile application becomes available.

The planned mobile application will communicate with
the same versioned backend API.

## 17. Security Principles

- Never expose secrets in client-side code.
- Treat all client-side data as untrusted.
- Enforce authorization and tenant isolation on the backend.
- Avoid storing authentication tokens in localStorage.
- Use secure authentication and CSRF protection.
- Handle API errors without exposing sensitive information.
- Keep dependencies updated.

Authentication and tenant-aware frontend behavior
are not implemented yet.

## 18. Testing Strategy

The frontend uses automated quality checks and component tests.

### Static Quality Checks

- Strict TypeScript configuration
- ESLint
- Prettier
- Production builds
- Dependency security audits

### Automated Testing

- Vitest
- React Testing Library
- jest-dom
- user-event
- jsdom
- V8 coverage reporting

Tests are colocated with their corresponding source files.

Current tests cover application rendering, API health response
validation, connection states, request cancellation, and
not-found page navigation.

Unit and component tests do not require a running backend.

### Planned Testing

- Playwright end-to-end testing
- Authentication workflow testing
- Business feature integration testing
- Accessibility testing
- Cross-browser testing

See [Quality Assurance](../development/quality-assurance.md)
for testing commands and quality standards.

## 19. Implementation Status

### Implemented

- React and TypeScript application foundation
- Vite development and build configuration
- Feature-based directory structure
- React Router foundation
- Tailwind CSS integration
- Class-based dark mode styling
- Environment configuration
- Centralized Axios client
- TypeScript API response types
- Local API proxy
- API connectivity verification
- Strict TypeScript configuration
- TypeScript and Vite import path aliases
- ESLint environment-specific configuration
- Prettier and Tailwind CSS class ordering
- Vitest and React Testing Library
- Automated component and API service tests
- Runtime API health response validation
- V8 coverage reporting

### Planned

- Complete design system
- Application layouts
- Internationalization
- Theme management
- Authentication
- Protected routes
- Business feature implementation
- Server state management
- Form management
- Automated frontend tests
- Production deployment configuration

## Role-Based Workspace Views

The frontend supports role-specific workspace views:

- Management.
- Operations.
- Field Work.

Users with multiple authorized roles may switch
between available workspace views.

Workspace views control presentation and navigation.
They do not grant or revoke backend permissions.

Effective permissions are provided by the backend
and must not be independently duplicated in the frontend.

The detailed requirements are defined in
[Role-Based User Experience](../design/role-based-ux.md).
