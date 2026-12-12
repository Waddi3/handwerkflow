# HandwerkFlow API

## Overview

HandwerkFlow provides a versioned REST API for its web
and mobile applications.

## Base URL

Local development:

```text
http://127.0.0.1:8000/api/v1
```

## OpenAPI Specification

The API contract is documented using OpenAPI 3.1.

See [openapi.yaml](./openapi.yaml).

## Available Endpoints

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

The Content-Type header is required when sending a JSON body.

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

The currently available system endpoints are public.

Authentication and authorization will be implemented
during backend development.

## Localization

German is the default application language.

English is the fallback language.

Error codes remain language-independent.

Localized response messages will be introduced during
internationalization development.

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
