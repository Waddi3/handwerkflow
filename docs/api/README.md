# HandwerkFlow API

## Overview

HandwerkFlow provides a versioned REST API for its web
client. A mobile client is planned.

## Base URL

Local development:

```text
http://127.0.0.1:8000/api/v1
```

## OpenAPI Specification

The API contract is documented using OpenAPI 3.1.

See [openapi.yaml](./openapi.yaml).

## Selected endpoints

Paths below include the version prefix. OpenAPI paths are relative to the API base URL.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/auth/login` | Start an authenticated session |
| GET | `/api/v1/auth/me` | Read the signed-in user |
| GET | `/api/v1/companies/{company}/dashboard` | Read the company dashboard |
| GET | `/api/v1/companies/{company}/notifications` | List notifications |
| GET | `/api/v1/companies/{company}/work-reports/{report}/attachments` | List report attachments |

### System checks

| Method | Endpoint       | Description                        |
| ------ | -------------- | ---------------------------------- |
| GET    | /api/v1        | API information                    |
| GET    | /api/v1/health | Application and database readiness |
| GET    | /up            | Laravel application liveness       |

The `/up` endpoint is outside the versioned API contract.

## Request Headers

Clients should send:

```http
Accept: application/json
Content-Type: application/json
```

Use JSON content type for JSON bodies only. For multipart uploads, let the client set the boundary.

## Success Response

```json
{
    "success": true,
    "message": null,
    "data": {}
}
```

## Error Response

```json
{
    "success": false,
    "message": "The requested resource was not found.",
    "code": "RESOURCE_NOT_FOUND",
    "errors": null
}
```

## Validation Response

```json
{
    "success": false,
    "message": "The given data was invalid.",
    "code": "VALIDATION_FAILED",
    "errors": {
        "email": [
            "The email field is required."
        ]
    }
}
```

## HTTP Status Codes

| Code | Description           |
| ---- | --------------------- |
| 200  | OK                    |
| 201  | Created               |
| 202  | Accepted              |
| 204  | No Content            |
| 400  | Bad Request           |
| 401  | Unauthenticated       |
| 403  | Forbidden             |
| 404  | Not Found             |
| 405  | Method Not Allowed    |
| 409  | Conflict              |
| 419  | CSRF Token Mismatch   |
| 422  | Validation Failed     |
| 429  | Too Many Requests     |
| 500  | Internal Server Error |
| 503  | Service Unavailable   |

HTTP 204 responses do not contain a response body.

## Error Handling

API clients should use HTTP status codes and stable
error codes to determine application behavior.

Human-readable messages must not be used as identifiers.

Internal exception details must not be exposed to clients.

## Authentication

The web client uses Laravel Sanctum session cookies. For a first-party SPA,
request `GET /sanctum/csrf-cookie` before login, retain cookies and send the
URL-decoded `XSRF-TOKEN` cookie value as `X-XSRF-TOKEN` on state-changing requests.
Company operations also require appropriate membership and permissions.

### Interactive demo

The hosted demo has a separate entry flow. These routes are not listed in
the current OpenAPI file:

- `POST /api/v1/public/demo` starts a visit or switches roles. Starts are rate-limited.
- `POST /api/v1/public/demo/exit` ends an authenticated visit.

The demo restricts uploads, invitations and account changes. Use a local
environment for full API testing.

## Localization

The web interface supports German and English. Branch on stable error
codes rather than translated messages.

## Versioning

The current API version is v1.

Breaking API changes require an appropriate versioning strategy.

## Testing

From the Laravel application directory:

```bash
php artisan test
```

## Documentation Maintenance

Update the OpenAPI specification whenever an API endpoint,
request schema, response schema, or error contract changes.
