# HandwerkFlow Web

The React and TypeScript web application for HandwerkFlow,
a multi-tenant field service management platform.

## User workflows

Company admins review reports, dispatchers plan appointments and technicians
manage assigned work. The interface supports German and English, with light,
dark and system themes.

The [hosted demo](https://handwerkflow-preview.onrender.com/) opens a role
selector without registration. Switch roles within one 20-minute visit to
follow the same job across dashboards. Invitations, uploads and account
changes are unavailable in this mode.

## Technology Stack

- React
- TypeScript
- Vite
- React Router
- Tailwind CSS
- Axios
- ESLint
- Prettier
- Vitest
- React Testing Library
- jsdom
- V8 Coverage

## Prerequisites

- Node.js 24
- npm
- Running HandwerkFlow backend
- Running PostgreSQL development database

## Local Setup

From the web application directory:

```bash
npm ci
test -f .env || cp .env.example .env
npm run dev
```

The development application is available at:

http://127.0.0.1:5173

The Laravel backend is expected to run at:

http://127.0.0.1:8000

## Environment Variables

| Variable          | Default               |
| ----------------- | --------------------- |
| VITE_APP_NAME     | HandwerkFlow          |
| VITE_API_BASE_URL | /api/v1               |
| API_PROXY_TARGET  | http://127.0.0.1:8000 |

Never store secrets in frontend environment variables.

## Available Commands

| Command                | Responsibility                       |
| ---------------------- | ------------------------------------ |
| npm ci                 | Install locked dependencies          |
| npm run dev            | Start development server             |
| npm run build          | Type-check and build for production  |
| npm run preview        | Preview production build             |
| npm run typecheck      | Run TypeScript checks                |
| npm run lint           | Run ESLint                           |
| npm run format         | Format source files                  |
| npm run format:check   | Check source formatting              |
| npm test               | Run automated tests                  |
| npm run test:watch     | Run tests in watch mode              |
| npm run test:coverage  | Generate coverage reports            |
| npm run analyze:bundle | Check asset budgets after building   |
| npm audit              | Check dependency security advisories |

## Architecture

The application follows a feature-based architecture.

Business functionality is organized under src/features.

Reusable technical components are located under src/shared.

Application routing and initialization are located under src/app.

## API Connectivity

The Vite development proxy forwards API requests
to the Laravel backend.

The client uses session cookies and CSRF protection for state-changing requests.

## Documentation

- [Frontend Architecture](../../docs/architecture/frontend-architecture.md)
- [Backend Architecture](../../docs/architecture/backend-architecture.md)
- [Local Development Setup](../../docs/development/local-setup.md)
- [API Documentation](../../docs/api/README.md)
- [Quality Assurance](../../docs/development/quality-assurance.md)
