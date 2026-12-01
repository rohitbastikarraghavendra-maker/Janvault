# RTI Navigator — Antigravity Engineering Rules

1. Always consult the 4 specification files in `docs/` before writing or modifying code.
2. Never bypass `src/services/api.ts` — UI components must NEVER access `localStorage` or `fetch()` directly.
3. Preserve all exact UI copy, Tailwind `primary-50..900` tokens, and dark-mode contrast rules.
4. After EVERY prompt, run ALL Mandatory Error Checks listed in the prompt.
5. NEVER execute a `git commit` if TypeScript (`tsc --noEmit`), unit tests (`vitest` / `pytest`), or production build (`npm run build`) report errors. Fix every error first and re-verify.
