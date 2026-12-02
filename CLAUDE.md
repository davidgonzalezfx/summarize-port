# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm install
npm run dev          # next dev on http://localhost:3000
npm run build
npm run lint         # eslint (vendored src/components/ui/** is ignored)
npx tsc --noEmit     # typecheck; there is no npm script for it
npm test             # vitest run, all suites (~3s, 354 tests)
npx vitest run src/lib/store/__tests__/delete.test.ts        # one file
npx vitest run src/lib/jobs -t "returns the same retry job"  # one test by name
```

Local config: copy `.env.example` to `.env.local`. Env vars read by the code:
- `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` seed the first profile in `data/settings.json`. Later edits happen in the Settings UI, not in env.
- `JOB_CONCURRENCY` (1–16, default 2) sets how many summary jobs run at once.
- `DATA_DIR` overrides the default `./data` location, which tests use.

## Architecture

**Storage is plain files, not a database.** Everything lives under `data/` (gitignored): `settings.json` (general settings, profiles, active profile id), `sources/<id>/{raw.txt,meta.json}`, `chats/<id>.json`, `jobs/<id>.json`, and `source-index.json` (the URL cache). All writes go through `writeJsonAtomic`/`writeFileAtomic` in `src/lib/store/fs-utils.ts`. Ids must be canonical UUIDs (`isValidId`), which keeps paths inside `data/`. Settings reads and writes share one serial queue (`settings-file.ts`). Job writes are serialized per job id (`jobs/store.ts`).

**The summarize flow spans the API, a job state machine, and the UI poller:**
1. `POST /api/jobs` calls `JobService.submit` (`src/lib/jobs/service.ts`). That creates a queued job and hands it to the runner.
2. The runner (`jobs/runner.ts`) is an in-process queue with a concurrency cap and one AbortController per running job. `getJobService()` keeps one service on `globalThis`, so dev hot reloads do not start a second runner.
3. `runJob` (`jobs/run-job.ts`) is the only code that writes job state during a run. It moves through `applyJobEvent` (`jobs/state.ts`) with events start, progress, complete, fail, and interrupt. Streamed text goes to an in-memory buffer (`live-text.ts`), not the store.
4. On completion, the chat id is written onto the job before the chat file is created. If the job was cancelled during that write, `recordCompletion` deletes the new chat, so a cancelled job never leaves a chat behind.
5. The browser polls job state and live text (`components/jobs/job-list-provider.tsx`, `use-job-text.ts`, `poll-interval.ts`). Polling is once a second while anything is queued or running.

**Extraction** (`src/lib/extract/`): `extractSource` in `index.ts` parses the URL, rejects disallowed addresses (`address.ts`), then `detect.ts` routes it to `youtube.ts`, `twitter.ts`, or `web.ts`. The extracted text goes into `sources/`. `source-index.ts` caches by URL key: a successful extraction is reused for `sourceCache.reuseDays` (default 7), and a failure is replayed for `failureHours` (default 6). `Settings.sourceCache` controls both.

**LLM access is per profile.** A profile holds `baseUrl`, `apiKey`, `model`, and optional per-million-token prices (`store/types.ts`). `lib/llm.ts` builds an OpenAI-compatible model with `@ai-sdk/openai-compatible`, and the fetch it uses refuses redirects, so the Bearer key is never sent to another host. `profile-schema.ts` requires https (or http for localhost) and rejects credentials and private IPs. Cost is computed in `store/profiles.ts` (`computeCostUsd`) from the prices, and the catalog and suggestions live in `lib/pricing/`.

**Prompts:** `src/lib/prompts.ts` builds the summary and chat system prompts. Source text is wrapped by `wrapContent`, and metadata lines pass through `sanitizeMetaLine`. `jobs/summary-run.ts` streams one summary and throws on error, abort, or an empty answer. The job layer turns those failures into user-facing messages.

**Routes and pages:** handlers are in `src/app/api/*/route.ts`, with shared helpers in `app/api/_lib/` (`readJsonBody`, `jsonError`, streaming, chat history). Follow-up chat keeps only the last 20 messages (`HISTORY_LIMIT`). Pages sit under the `(app)` group, which wraps everything in `JobListProvider`, the app shell, and the completion watcher.

## Conventions

- Services take their outside dependencies as overridable fields. `createJobService(overrides)` and `runJob(job, signal, deps)` are the examples. Tests pass fakes this way rather than mocking modules, so keep new side effects behind a deps object.
- Tests live in colocated `__tests__/` folders next to the code they cover.
- `src/components/ui/` is vendored shadcn/ui. Do not hand-edit it.
- The `BEGIN:nextjs-agent-rules` block in `AGENTS.md` is written by `next dev`. Leave it in place.
