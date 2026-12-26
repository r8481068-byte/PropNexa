# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.


## Phase 6.2 – Natural Language AI Search UI

Implemented as a reusable frontend component (`src/components/buyer/AISearchBar.jsx`) integrated cleanly on the `/properties` page above the existing Phase 5 keyword search bar.

### Features
- Accessible natural-language query textarea (`Enter` submits, `Shift+Enter` inserts newline).
- Live character counter (`300` max length), inline empty/short-query validation (`role="alert"`), and Clear/Reset control.
- Four clickable suggested search prompts that populate the input without making API requests.
- Complete UI interaction states: initial/empty, filled, loading (duplicate-submit prevention), error, submitted confirmation, and reset.
- Future-ready `onSubmit(query)` callback interface prepared for Phase 6.3 backend AI query parsing.

### Security & Scope
- Zero direct Gemini calls from React and no `GEMINI_API_KEY` / `VITE_GEMINI_*` variables in the frontend.
- Existing Phase 5 search, filters, sorting, pagination, and URL synchronization remain unchanged.
