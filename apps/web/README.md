# HandwerkFlow Web

The React and TypeScript web application for HandwerkFlow,
a multi-tenant field service management platform.

## Technology Stack

- React
- TypeScript
- Vite
- React Router
- Tailwind CSS
- Axios
- ESLint

## Prerequisites

- Node.js 24
- npm
- Running HandwerkFlow backend
- Running PostgreSQL development database

## Local Setup

From the web application directory:

```bash
npm ci
cp .env.example .env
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

| Command         | Responsibility                       |
| --------------- | ------------------------------------ |
| npm ci          | Install locked dependencies          |
| npm run dev     | Start development server             |
| npm run build   | Type-check and build for production  |
| npm run preview | Preview production build             |
| npm run lint    | Run ESLint                           |
| npm audit       | Check dependency security advisories |

## Architecture

The application follows a feature-based architecture.

Business functionality is organized under src/features.

Reusable technical components are located under src/shared.

Application routing and initialization are located under src/app.

## API Connectivity

The Vite development proxy forwards API requests
to the Laravel backend.

The home page currently displays the API connection status
for development verification.

The connection indicator is temporary and is not intended
to represent the final public landing page.

## Documentation

- [Frontend Architecture](../../docs/architecture/frontend-architecture.md)
- [Backend Architecture](../../docs/architecture/backend-architecture.md)
- [Local Development Setup](../../docs/development/local-setup.md)
- [API Documentation](../../docs/api/README.md)

## Project Status

The frontend foundation is under active development.

Business features and the final user interface will be
implemented in later development phases.
