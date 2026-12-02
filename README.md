# Summarize

Personal, no-auth prototype that takes a URL (web page, YouTube video or tweet), extracts its text, streams a structured summary, and lets you ask follow-up questions about the source. Extracted text is stored as local `.txt` files under `data/`.

## Run

```bash
npm install
cp .env.example .env.local   # then set LLM_BASE_URL, LLM_API_KEY, LLM_MODEL
npm run dev
```

Open http://localhost:3000.

## Folder map

- `src/app/(app)/` pages inside the app shell: `/` (Summarize), `/raw`, `/settings`. `/chats/[id]` comes later.
- `src/app/api/` route handlers: sources, summarize, chat, settings, models, raw (added by feature work).
- `src/components/shell/` app shell (sidebar, topbar, nav).
- `src/components/ui/` shadcn/ui components (vendored, do not hand-edit).
- `src/lib/extract/` URL detection and content extraction (web, YouTube, Twitter/X).
- `src/lib/store/` file-based storage for sources, chats and settings.
- `src/lib/llm.ts` OpenAI-compatible provider factory.
- `data/` runtime data, gitignored.
