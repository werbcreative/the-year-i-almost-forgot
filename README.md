# The Year I Almost Forgot

A 2026 year in review in short illustrated chapters. Watch a sample without an account, or answer two to five questions to make your own film. Edit the words, print a keepsake, or create a link.

## Run

Use Node 24 and pnpm. Run `pnpm install --frozen-lockfile`, `pnpm test` and `pnpm build`. Run `pnpm dev` for the UI and sample. For full functionality use Netlify Dev with a linked, credit-based project and the database migration applied.

## Data flow

- The client holds answers in memory. On creation, a Netlify Function sends answered questions through Netlify AI Gateway to gpt-4.1-mini with storage disabled. The app does not log or persist the questionnaire.
- Playback uses local artwork, optional Web Audio and an accessible text player. The film is a web experience. Save keepsake uses the browser print dialog.
- Creating a link explicitly saves the finished text in Netlify Database under a random UUID. Anyone with the link can read it. Shared snapshots persist independently of edits. No account, tracking or public index is required.
- Publish from the linked project with Netlify CLI. Keep production unchanged during judging.
