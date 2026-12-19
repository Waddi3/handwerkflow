# Web MVP performance and accessibility review (Phase 6.4)

## Source review and regression controls

- The Phase 6.2 Vite build reported a 430.47 kB main JavaScript chunk (137.98 kB gzip) and 80.71 kB CSS (13.82 kB gzip). These are build artifacts, not measured page load times or the complete initial import graph.
- The existing bundle analyzer traverses static imports from Vite entries, deduplicates files, and reports deferred JavaScript separately. It now also counts initial CSS and fails when the initial asset budgets are exceeded. CI runs it after the production build.
- The budgets are project-specific regression ceilings, chosen with headroom above the observed build: JavaScript 500 kB minified / 160 kB gzip; CSS 100 kB minified / 20 kB gzip. They do not include images, fonts, HTTP overhead, API calls or dynamically loaded route code. They are not Core Web Vitals targets.
- A localized first-tab skip link is present in the landing, authentication, public request/tracking and management layouts. It moves focus to the main landmark without changing URL fragments (which may contain private credentials). The authentication header is outside the main landmark. Dark-theme control borders use a lighter existing palette color for improved contrast.
- Existing responsive table semantics, reduced-motion support and global focus-visible styles are retained. The changes do not certify WCAG 2.2 AA conformance.

## Automated verification

```bash
cd apps/web
npm run format
npm run lint
npm test
npm run build
npm run analyze:bundle
```

Record the actual initial JavaScript/CSS sizes and the result of the budget check. Four regression tests exercise skip navigation in the real layouts. Full backend and frontend quality checks are required before the release PR.

## Browser acceptance (pending)

Use the local production preview, with the local API running and the existing Vite proxy. Do not expose the preview to the public internet. Use synthetic data and separate browser profiles for different roles. No extra browser installation is required; Chrome DevTools is sufficient for this local review.

```bash
cd apps/web
npm run preview
```

In Chrome DevTools Lighthouse, run mobile Performance and Accessibility for the landing page and login page, then for a signed-in workspace overview using navigation mode if the session is retained. Use the same browser and throttling settings; record the URL path without private tokens, scores, LCP, CLS, and any actionable failures. Repeat if results are noisy. Do not treat Lighthouse scores or local lab measurements as production field data. Production measurement remains a deployment task.

| Check | Expected | Result |
| --- | --- | --- |
| Keyboard | First Tab reveals skip link; Enter focuses main content. Continue through controls using Tab/Shift+Tab; no trap. | Pending |
| Compact menu | Enter opens; Escape closes and restores focus; navigation is reachable. | Pending |
| Credential links | Skip navigation leaves the tracking, invitation and password reset fragment intact. | Pending |
| Forms | Labels, required/invalid states and error messages are understandable with keyboard and assistive technology. | Pending |
| Responsive | 320, 390, 768, 1024 and desktop widths; 125%, 150%, 200% zoom; no clipped actions or page overflow. | Pending |
| Language and theme | German/English, light/dark/system; readable text, controls and visible focus. | Pending |
| Reduced motion | Enable reduced motion in DevTools; animations are reduced and controls remain usable. | Pending |
| Tables/calendar | Narrow card layout retains all data and actions; verify header/cell association with the accessibility tree or a screen reader. | Pending |
| Lighthouse | Record local lab metrics and review individual audit findings; fix or explicitly defer release-blocking issues. | Pending |

The full browser workflow in `workflow-review.md` remains a separate release gate. Screen-reader testing and production performance measurements are not replaced by automated unit tests or Lighthouse.
