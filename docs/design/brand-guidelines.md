# HandwerkFlow — Brand Guidelines

## 1. Brand Identity

- Brand name: HandwerkFlow
- Brand personality: Professional, calm, reliable and modern
- Design direction: Modern Industrial Minimalism
- Target market: German trade and service companies
- Default language: German

## 2. Brand Message

German:

Mehr Handwerk. Weniger Büro.

English:

More craftsmanship. Less paperwork.

Marketing messages must be maintained through
localization resources.

## 3. Visual Direction

| Element       | Specification             |
| ------------- | ------------------------- |
| Primary color | Deep Navy (#172B4D)       |
| Accent color  | Teal (#0F766E)            |
| Typography    | Inter                     |
| Iconography   | Lucide outline icons      |
| Border radius | 8–12px                    |
| Shadows       | Subtle                    |
| Animations    | Minimal and meaningful    |
| Layout        | Purposeful and responsive |
| Themes        | Light, Dark and System    |

Detailed color tokens, typography scales and component
specifications will be defined separately.

## 4. Logo Design Principles

The logo should communicate:

- Professional craftsmanship.
- Organized workflows.
- Reliability.
- Simplicity.
- Progress.

Avoid symbols that exclusively represent a single trade.

The logo must remain recognizable at small sizes and
work across different backgrounds and devices.

### 4.1 Required Logo Variants

- Primary horizontal logo.
- Standalone brand symbol.
- Light-background variant.
- Dark-background variant.
- Monochrome variant.
- Application icon.
- Browser favicon.

### 4.2 Logo Usage

- Preserve the original aspect ratio.
- Maintain appropriate clear space.
- Avoid stretching and distortion.
- Avoid unnecessary decorative effects.
- Ensure sufficient background contrast.

SVG is the preferred format for web brand assets.

Platform-specific raster assets may be generated
when required.

## 5. Centralized Brand Configuration

Brand identity must be configurable without requiring
changes throughout individual application features.

### 5.1 Web Application

Planned configuration structure:

- src/shared/config/brand.ts
- src/shared/components/branding/BrandLogo.tsx
- src/assets/brand/
- src/styles/tokens.css

The centralized brand configuration should provide:

- Application display name.
- Short display name.
- Brand asset references.
- Public website URL.
- Support contact information.

The existing VITE_APP_NAME configuration should remain
the source of the application display name.

Avoid introducing competing sources of truth.

### 5.2 Backend Application

Planned configuration structure:

- config/brand.php

Backend branding should support:

- Application display name.
- Email branding.
- Support contact information.
- Public website URL.
- Generated document branding.

The existing Laravel application name configuration
should remain the source of the backend display name.

Environment variables must be accessed through
Laravel configuration files.

### 5.3 Mobile Application

The future Expo application should centralize:

- Application display name.
- Application icon.
- Splash screen.
- Adaptive icon.
- Brand colors.

Mobile branding changes may require rebuilding
and redistributing the application.

### 5.4 Localization

Marketing messages and translated brand descriptions
must be maintained in localization resources.

The brand name itself should come from centralized
configuration rather than duplicated translation strings.

## 6. Reusable Branding Components

Branding components should be reusable across:

- Application sidebar.
- Authentication pages.
- Public landing pages.
- Customer tracking pages.
- Loading screens.
- Error pages.

Components must support appropriate size and theme
variants without duplicating brand assets.

## 7. Platform and Tenant Branding

Platform branding and company branding are
separate responsibilities.

Platform branding represents HandwerkFlow.

Tenant branding may eventually include:

- Company display name.
- Company logo.
- Company contact information.
- Customer-facing document branding.
- Customer portal customization.

Tenant branding must not override platform branding
unless explicitly supported by the relevant interface.

Advanced white-label functionality is outside
the current MVP scope.

## 8. Rebranding Requirements

Changing the platform identity should primarily
require updates to:

- Centralized brand configuration.
- Brand assets.
- Semantic design tokens.
- Localized marketing messages.
- Platform-specific metadata.

A visual rebrand should not require changes to:

- Business logic.
- Database relationships.
- Authorization policies.
- API resource contracts.
- Business workflows.

Public domains, package identifiers, application
store identities and authentication configuration
may require separate migration procedures.

## 9. Brand Consistency

All application interfaces must maintain:

- Consistent visual identity.
- Accessible contrast.
- Consistent typography.
- Meaningful color usage.
- Appropriate responsive behavior.
- Support for light and dark themes.

Visual consistency must not result in identical
page layouts or unnecessary repetition.

## 10. Implementation Status

These guidelines define the approved design direction.

Final logo assets and branding components will be
created during the relevant design and implementation
steps.

The proposed file structure may be refined during
implementation without changing these principles.

Trademark availability and commercial brand clearance
have not yet been verified.
