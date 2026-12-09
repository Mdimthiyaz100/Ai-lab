# AI Lab — Complete Project Audit Report

**Audit Date:** December 8, 2026  
**Scope:** Read-only architecture, connection, RAG pipeline, unused code, security, performance, dependency, environment variable, and Vercel deployment readiness audit.

---

## 1. Executive Summary
AI Lab is a feature-rich Next.js 16 (App Router) + TypeScript + Tailwind CSS + Vercel AI SDK 7 application with 7 pages (`/`, `/chatbot`, `/image-generator`, `/ai-analyzer`, `/voice-assistant`, `/ai-agent`, `/knowledge-base`) and 13 API routes.

- **What works locally:** UI, Chatbot streaming via FreeLLMAPI (`127.0.0.1:31415/v1`), Image Analyzer, PDF Analyzer, Voice Assistant (STT, audio upload, TTS), AI Agent (Calculator, Weather, Web Search, Webpage Reader, Knowledge Base Search), and local RAG ingestion/chat.
- **Critical blockers for Vercel production:**
  1. `FREELLMAPI_BASE_URL=http://127.0.0.1:31415/v1` is unreachable from Vercel.
  2. [`src/lib/rag/vector-store.ts`](file:///c:/Users/imthi/OneDrive/Desktop/new/ai-lab/src/lib/rag/vector-store.ts) writes to local `.data/rag-store.json` (ephemeral on Vercel) and is not yet wired to [`cloudflare-client.ts`](file:///c:/Users/imthi/OneDrive/Desktop/new/ai-lab/src/lib/rag/cloudflare-client.ts).
  3. [`cloudflare/rag-worker/wrangler.toml`](file:///c:/Users/imthi/OneDrive/Desktop/new/ai-lab/cloudflare/rag-worker/wrangler.toml) has placeholder `database_id = "REPLACE_WITH_D1_DATABASE_ID"` and has not been deployed.
  4. No user authentication exists (`DEFAULT_USER_ID = 'default-user'` is hardcoded).
  5. `CLOUDFLARE_API_TOKEN` in `.env.local` previously failed verification (`401 Invalid API Token`).

**Overall Project Readiness Score:** **62 / 100** (Strong local prototype; requires auth, Worker deployment, and production LLM/embedding credentials before Vercel production).

---

## 2. Project Architecture
- **Frontend:** Next.js 16.4.6 App Router, React 19.3.0, Tailwind CSS 4, Lucide React, `@ai-sdk/react@^4.0.191`.
- **AI & Orchestration:** Vercel AI SDK 7 (`ai@^7.0.186`), `@ai-sdk/openai@^4.0.127` (FreeLLMAPI), `@openrouter/ai-sdk-provider@^3.1.0`.
- **Document & Media:** `pdf-parse`, `mammoth`, `xlsx`, Open-Meteo (Weather), FreeLLMAPI `/v1/search`, `/v1/images/generations`, `/v1/audio/transcriptions`, `/v1/audio/speech`.
- **RAG & Cloudflare:** `src/lib/rag/*`, `cloudflare/rag-worker/*` (D1 `ai-lab-rag-db` + Vectorize `ai-lab-rag-dev`).

---

## 3. Project Structure
- **Pages:** `/`, `/chatbot`, `/image-generator`, `/ai-analyzer`, `/voice-assistant`, `/ai-agent`, `/knowledge-base`, `/image-analyzer`.
- **API Routes:** `/api/chat`, `/api/freellmapi-test`, `/api/freellmapi/models`, `/api/freellmapi/chat`, `/api/image/generate`, `/api/image-generator`, `/api/image-analyze`, `/api/ai-analyzer/pdf`, `/api/voice-assistant/transcribe`, `/api/voice-assistant/tts`, `/api/ai-agent`, `/api/ai-agent/upload`, `/api/rag/upload`, `/api/rag/documents`, `/api/rag/chat`.
- **Agent Tools (`src/lib/ai/tools/`):** `calculator.ts`, `weather.ts`, `web-search.ts`, `read-webpage.ts`, `search-knowledge-base.ts`.

---

## 4. Integration and Connection Audit
- **FreeLLMAPI:** Configured (`http://127.0.0.1:31415/v1`). Verified live (`GET /v1/models` 200, `POST /v1/chat/completions` 200, `POST /v1/images/generations` 200, `POST /v1/search` 200). **Fails on Vercel** (localhost).
- **OpenRouter:** Configured in `src/lib/ai/provider.ts` & `/api/chat`, but not used by active `/chatbot` UI.
- **Cloudflare Workers AI:** `CLOUDFLARE_API_TOKEN` in `.env.local` returned `401 Invalid API Token` during token verification.
- **Cloudflare RAG Worker (`ai-lab-rag`) & D1 (`ai-lab-rag-db`) & Vectorize (`ai-lab-rag-dev`):** Code and SQL migration (`0001_init.sql`) exist in `cloudflare/rag-worker/`, and `cloudflare-client.ts` exists in `src/lib/rag/`, **but `vector-store.ts` does not call `cloudflare-client.ts` yet**, and `wrangler.toml` has `REPLACE_WITH_D1_DATABASE_ID`.

---

## 5. RAG Pipeline Audit
- **Connected locally:** Upload → `document-loader.ts` → `text-cleaner.ts` → `text-chunker.ts` → `embeddings.ts` → `vector-store.ts` (`.data/rag-store.json`) → `retriever.ts` → `/api/rag/chat` & `searchKnowledgeBaseTool`.
- **Gaps:**
  - `rag_ingestion_jobs` table is defined in `0001_init.sql` but not yet written to by `/api/rag/upload`.
  - `vector-store.ts` is synchronous local JSON; needs async switch to `cloudflare-client.ts` when `isCloudflareRagConfigured()` is true.

---

## 6. Unused Code and Dependencies
- **Legacy/Duplicate API Routes:**
  - `src/app/api/chat/route.ts` & `src/lib/ai/provider.ts` (OpenRouter chat) — unused by `/chatbot` (which uses `/api/freellmapi/chat`).
  - `src/app/api/image/generate/route.ts` — superseded by `/api/image-generator/route.ts`.
  - `src/app/image-analyzer/page.tsx` — superseded by `/ai-analyzer/page.tsx` (though `/api/image-analyze` is still used by `/ai-analyzer`).
- **Unused Hook:** `src/hooks/useChat.ts` — unused; `ChatContainer.tsx` and `ai-agent/page.tsx` import `useChat` directly from `@ai-sdk/react`.

---

## 7. Security Audit
- **HIGH — Missing User Authentication:** `DEFAULT_USER_ID = 'default-user'` is hardcoded in `/api/rag/upload`, `/api/rag/documents`, `/api/rag/chat`, and `search-knowledge-base.ts`.
- **HIGH — `xlsx` Vulnerability:** `npm audit --omit=dev` reports 1 high-severity vulnerability in `xlsx` (Prototype Pollution & ReDoS, no fix available).
- **MEDIUM — SSRF Risk in `readWebpageTool`:** `src/lib/ai/tools/read-webpage.ts` fetches any `http`/`https` URL without blocking private/loopback IP ranges (`127.0.0.1`, `169.254.169.254`, `10.0.0.0/8`).
- **LOW — No Rate Limiting:** API routes lack per-IP/per-user rate limiting.
- **PASS — Secret Management:** No `NEXT_PUBLIC_` secrets; all API keys (`FREELLMAPI_API_KEY`, `CLOUDFLARE_API_TOKEN`, `RAG_WORKER_SECRET`) are server-only.

---

## 8. Performance Audit
- `src/lib/rag/vector-store.ts` reads/writes the entire `.data/rag-store.json` synchronously on every request (`O(N)` memory/disk). Moving to D1 + Vectorize resolves this.
- `generateText` / `streamText` routes properly set `maxDuration = 60` and `AbortSignal.timeout`.

---

## 9. Error Handling Audit
- FreeLLMAPI errors are classified cleanly via `classifyFreeLLMError()` in `src/lib/ai/freellmapi.ts`.
- Image generation and RAG upload routes return structured `{ success: false, error, code }` JSON responses.

---

## 10. Environment Variable Audit

| Variable | Used in files | Required for | Client/Server | Local status | Production status |
|---|---|---|---|---|---|
| `FREELLMAPI_BASE_URL` | `src/lib/ai/freellmapi.ts` | Chatbot, Agent, Analyzer, Voice, Image | Server | Set (`127.0.0.1:31415`) | **Fails** (localhost) |
| `FREELLMAPI_API_KEY` | `src/lib/ai/freellmapi.ts` | FreeLLMAPI auth | Server | Set | Needs prod URL/key |
| `CLOUDFLARE_ACCOUNT_ID` | `embeddings.ts`, `image-provider-manager.ts` | Embeddings & CF Images | Server | Set | Needs valid token |
| `CLOUDFLARE_API_TOKEN` | `embeddings.ts`, `image-provider-manager.ts` | Embeddings & CF Images | Server | Invalid (`401`) | Needs valid token |
| `RAG_WORKER_URL` | `src/lib/rag/cloudflare-client.ts` | D1 + Vectorize Worker | Server | Set | Needs Worker deploy |
| `RAG_WORKER_SECRET` | `src/lib/rag/cloudflare-client.ts` | Worker Bearer auth | Server | Set | Needs `API_SECRET` |

---

## 11. Deployment Readiness
**Not yet ready for Vercel production** due to:
1. Localhost `FREELLMAPI_BASE_URL`
2. Local `.data/rag-store.json` in `vector-store.ts`
3. Undeployed `cloudflare/rag-worker`
4. Invalid `CLOUDFLARE_API_TOKEN`
5. Missing user authentication

---

## 12. Confirmed Bugs
1. **High:** `vector-store.ts` is not wired to `cloudflare-client.ts` (`RAG_WORKER_URL` is unused at runtime).
2. **High:** `CLOUDFLARE_API_TOKEN` in `.env.local` returns `401 Invalid API Token`.
3. **High:** `xlsx` package has unpatched Prototype Pollution & ReDoS vulnerabilities.

---

## 13. Potential Risks & 14. Missing Implementations
- **Missing:** User authentication/session layer, Cloudflare Worker deployment (`wrangler deploy`), and production-reachable LLM endpoint.
- **Risk:** SSRF on `readWebpageTool` if an untrusted prompt supplies internal URLs.

---

## 15. Recommended Fixes & 16. Priority-Based Action Plan
1. **P0:** Replace `CLOUDFLARE_API_TOKEN` with a valid Workers AI token.
2. **P0:** Deploy `cloudflare/rag-worker` (`wrangler d1 create`, `wrangler d1 execute`, `wrangler secret put API_SECRET`, `wrangler deploy`) and wire `vector-store.ts` to `cloudflare-client.ts`.
3. **P1:** Add user authentication (e.g., NextAuth/Clerk) and replace `DEFAULT_USER_ID`.
4. **P1:** Configure a public/cloud LLM endpoint for Vercel production.
5. **P2:** Replace `xlsx` with a safer parser or restrict `.xlsx` uploads; add SSRF IP-range checks to `read-webpage.ts`.

---

## 17. Verification Results
- `npm run lint`: **Passed** (0 errors, 1 minor warning in `cloudflare/rag-worker/src/index.ts`).
- `npm audit --omit=dev`: **1 high-severity vulnerability** (`xlsx`).
