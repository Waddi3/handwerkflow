# HandwerkFlow — Brand Assets

## 1. Approved Logo Concept

The approved brand symbol combines a geometric letter H
with a forward-moving arrow representing organized workflows.

The symbol communicates craftsmanship, progress,
reliability and operational efficiency.

The final SVG symbol is a geometric adaptation of
the approved visual concept.

## 2. Brand Asset Inventory

| Asset                       | Purpose                        |
| --------------------------- | ------------------------------ |
| brand-symbol.svg            | Light theme brand symbol       |
| brand-symbol-dark.svg       | Dark theme brand symbol        |
| brand-symbol-monochrome.svg | Printing and monochrome usage  |
| app-icon.svg                | Mobile application icon source |
| favicon.svg                 | Browser tab icon               |

Primary brand assets are located in:

apps/web/src/assets/brand/

The browser favicon is located in:

apps/web/public/favicon.svg

## 3. Brand Colors

### Light Theme

- Primary: #172B4D
- Accent: #0F766E

### Dark Theme

- Primary: #F1F5F9
- Accent: #2DD4BF

### Monochrome

- Primary: #000000

### Application Icon

- Background: #172B4D
- Primary: #F1F5F9
- Accent: #2DD4BF

## 4. Dynamic Brand Name

The brand symbol does not contain embedded text.

The application display name must be rendered
separately using centralized brand configuration.

The future BrandLogo component will combine
the appropriate symbol with the configured display name.

This allows the application name to change without
redesigning the complete logo.

## 5. Asset Replacement Procedure

When replacing the brand symbol:

1. Update the primary SVG symbol.
2. Update the dark theme variant.
3. Update the monochrome variant.
4. Regenerate the browser favicon.
5. Regenerate the application icon.
6. Verify all theme variants.
7. Verify small-size readability.
8. Run frontend quality checks.

Business logic and individual application pages
should not require modification.

## 6. Asset Consistency

The primary brand symbol is the reference asset
for all derived variants.

Derived assets must preserve consistent geometry.

Automated asset generation may be introduced
during frontend implementation to prevent
inconsistencies between derived assets.

## 7. Mobile Application Assets

The current app-icon.svg is a design source.

During mobile application development, generate
the required platform-specific assets:

- High-resolution PNG application icon.
- Android adaptive icon.
- Splash screen assets.
- Platform-specific icon variants.

Platform requirements must be verified before
building and distributing the mobile application.

## 8. Quality Requirements

Brand assets must:

- Preserve their aspect ratio.
- Remain recognizable at small sizes.
- Support light and dark backgrounds.
- Avoid unnecessary visual complexity.
- Remain independent of business logic.
- Be replaceable through centralized asset management.

## 9. Implementation Status

Implemented:

- Primary SVG brand symbol.
- Dark theme symbol.
- Monochrome symbol.
- Browser favicon.
- Mobile application icon source.

Planned:

- Centralized brand configuration.
- Reusable BrandLogo component.
- Automated derived asset generation.
- Dynamic application metadata.
- Platform-specific mobile assets.
- Small-size visual verification.
- Complete application icon visual verification.

Trademark clearance remains outside the
current portfolio development scope.
