# Implementation Plan: Cooking Q&A Application

## Context
Building an LLM-powered cooking & recipe Q&A app. Strategy: get a minimal E2E proof of concept working first (simple LangGraph agent streaming to a basic chat UI), then layer on features incrementally.

---

## Phase 1: Setup & Scaffolding

### Step 1: Backend setup
- Create `backend/requirements.txt` with all deps (fastapi, uvicorn, langchain, langchain-anthropic, langgraph, langchain-tavily, pydantic, sse-starlette, python-dotenv)
- Create Python venv, install deps
- Create `backend/.env.example` and `backend/.env` (ANTHROPIC_API_KEY, TAVILY_API_KEY)
- Create `backend/models/__init__.py`, `backend/tools/__init__.py`, `backend/graphs/__init__.py`

### Step 2: Frontend setup
- Initialize Next.js project in `frontend/` (TypeScript, Tailwind, App Router)
- Install and init shadcn/ui, add basic components (button, input, scroll-area)
- Create `frontend/.env.example` and `frontend/.env.local` (NEXT_PUBLIC_API_URL=http://localhost:8000)

---

## Phase 2: Minimal E2E Proof of Concept

Goal: User types message -> hits FastAPI -> simple LangGraph agent responds -> SSE streams tokens back to frontend chat UI.

### Step 3: Simplest possible LangGraph agent (`backend/graphs/cooking_graph.py`)
- Single-node graph: just takes user message and streams a response via ChatAnthropic
- Minimal state: `messages` only
- One node: `respond` -- calls the LLM with a basic cooking assistant system prompt
- `START -> respond -> END`

### Step 4: Minimal FastAPI endpoint (`backend/main.py`)
- `POST /api/chat` -- accepts `{"message": "...", "conversation_history": []}`, returns SSE stream
- Uses `graph.astream_events()` or manual `llm.astream()` to stream tokens
- SSE events: `token` (partial text) and `done`
- CORS middleware, health endpoint
- Test with curl

### Step 5: Minimal chat frontend
- `frontend/lib/types.ts` -- ChatMessage type
- `frontend/lib/api.ts` -- `streamChat()` using fetch + ReadableStream to parse SSE
- `frontend/components/chat-container.tsx` -- messages state, streaming accumulator, sends to backend
- `frontend/components/message-bubble.tsx` -- renders user/assistant messages
- `frontend/components/chat-input.tsx` -- text input + send button
- `frontend/app/page.tsx` -- mounts ChatContainer
- **Verify:** Open browser, send a message, see streaming response

---

## Phase 3: Add LangGraph Complexity

### Step 6: Query classification node
- Add `classify_query` node that determines if query is cooking-related
- Conditional edge: cooking -> respond, not cooking -> refusal
- Update `respond` node to use proper system prompt

### Step 7: Cookware validation node
- Add `check_cookware` node -- LLM extracts required tools, validates against hardcoded list
- Insert between classification and response generation
- Include cookware info in the response generation prompt

### Step 8: Web search tool (Tavily)
- `backend/tools/tavily_search.py` -- Tavily tool wrapper
- Add `decide_tools` node and `search_web` node
- Conditional edge: needs search -> search -> cookware -> respond, else -> cookware -> respond
- Have a frontend button to toggle being able to use search or not, and only use search if the user has allowed it from the frontend

**Final graph flow:**
```
START -> classify_query
  -> [not cooking] -> generate_response (refusal) -> END
  -> [cooking] -> decide_tools
    -> [search] -> search_web -> check_cookware -> generate_response -> END
    -> [no search] -> check_cookware -> generate_response -> END
```

---

## Phase 4: Frontend Polish

### Step 9: Improve UI
- Loading indicator during streaming
- Error state handling
- Scroll-to-bottom behavior
- Better message styling (markdown rendering for recipes)
- Show cookware warnings when relevant (from SSE events)
- Optional debug panel
- Display the user's currently available cookware and get it by calling the backend

---

## Phase 5: Docker & Documentation

### Step 10: Dockerfiles + docker-compose
- `backend/Dockerfile` (python:3.12-slim)
- `frontend/Dockerfile` (node:20-alpine, multi-stage with standalone output)
- `docker-compose.yml` wiring both services

### Step 11: README.md
- Local dev setup
- Docker setup
- Example curl requests
- Architecture overview (LangGraph flow diagram)
- AWS deployment plan
- Auth & security plan
- ELT integration (bonus)
- Edge cases & future work
- Design decisions

---

## Pydantic Models (`backend/models/schemas.py`)
```
ChatMessage(role: "user"|"assistant", content: str)
ChatRequest(message: str, conversation_history: list[ChatMessage], debug: bool = False)
```

## SSE Event Types
- `token` -- `{"token": "partial text"}`
- `tool_call` -- `{"tool": "tavily_search", "query": "..."}`
- `cookware` -- `{"available": [...], "missing": [...]}`
- `debug` -- `{"node": "...", "info": "..."}`
- `error` -- `{"error": "message"}`
- `done` -- `{}`

---

## Key Files
- `backend/graphs/cooking_graph.py` -- LangGraph flow
- `backend/main.py` -- FastAPI + SSE endpoint
- `backend/models/schemas.py` -- API contract
- `backend/tools/cookware.py` -- cookware validation
- `backend/tools/tavily_search.py` -- search tool
- `frontend/lib/api.ts` -- SSE client
- `frontend/components/chat-container.tsx` -- main chat UI

## Verification at Each Phase
- **Phase 2:** curl to `/api/chat`, see SSE tokens; open browser, chat works E2E
- **Phase 3:** test cooking vs non-cooking queries; test cookware warnings; test search
- **Phase 4:** visual check of UI polish
- **Phase 5:** `docker-compose up --build` runs everything
