# PressW-Assessment

## Setup

### Prerequisites
- Python 3.13+
- Node.js 22+
- An `ANTHROPIC_API_KEY` and `TAVILY_API_KEY` (for web search)

### Local Dev Setup

**Backend:**
```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Create .env with your API keys
cp .env.example .env  # or create manually
# ANTHROPIC_API_KEY=sk-...
# TAVILY_API_KEY=tvly-...

uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend:**
```bash
cd frontend
npm install

# Create .env.local (optional, defaults to http://localhost:8000)
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

npm run dev
```

The frontend runs on `http://localhost:3000` and the backend on `http://localhost:8000`.

### Docker Setup

The easiest way to run the full stack:

```bash
# Make sure backend/.env exists with your API keys
docker compose up --build
```

This starts both services — the frontend on port 3000 and the backend on port 8000. The frontend waits for the backend health check to pass before starting.

To stop:
```bash
docker compose down
```

### Usage Examples (curl)

**Health check:**
```bash
curl http://localhost:8000/api/health
```

**List available cookware:**
```bash
curl http://localhost:8000/api/cookware
```

**Ask a cooking question (SSE stream):**
```bash
curl -N -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "How do I make a simple pasta aglio e olio?"}'
```

**With web search enabled:**
```bash
curl -N -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What is the best way to make sourdough bread?", "search_enabled": true}'
```

**With conversation history:**
```bash
curl -N -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Can I use a dutch oven instead?",
    "conversation_history": [
      {"role": "user", "content": "How do I make a simple pasta aglio e olio?"},
      {"role": "assistant", "content": "Here is how to make pasta aglio e olio..."}
    ]
  }'
```

## Deployment

#### Compute
I would use ECS Fargate because it would allow keeping the current docker setup, and it would make scaling a lot simpler. It's better than EC2 because there's much less manual setup involved, and while EKS would be better for more complex infrastructure, Fargate is best in this case because we don't need that much complexity. 

#### Secret Management
I'd use AWS Secrets Manager to hold the sensitive API keys (the anthropic and tavily key), because that's the best way to ensure the keys stay safe and get injected into the container at runtime.

#### Observability
I'd use CloudWatch for all the logs, metrics, and alerts related to the container. I'd use OpenTelemetry to add better and more fine grained logging to the LangGraph app, and then optionally export that data into a Grafana dashboard for better visualization. The Grafana dashboard wouldn't be strictly necessary, but it would be nice to have.

#### Scaling and Networking
I'd have a private subnet set up for my backend so that it's not reachable from the outside world, and then a public one for my frontend so that it is. Then I would have an auto load balancer that would forward API requests (/api/*) to the backend service, and then all other requests to the frontend service.

## Auth and Security
I would use OAuth2 to authenticate the user, and then use JWT access tokens on API calls since no sensitive information is being sent in the API call. I'd use FastAPI to validate the JWT. I'd explicitly allow the backend to only accept requests from the frontend, and have rate limits in place using Redis to control how many requests a specific user can send. I'd use AWS Secrets Manager, and not the .env file, to have the API keys injected into the container without being compromised, and I'd never expose any keys to the frontend.


## What's Missing / Not Completed

### Requirements Not Fully Met
- **Unit tests** — No tests were written. Given more time, I'd add tests for the LangGraph node logic (classification, cookware validation) and the SSE streaming endpoint using pytest and httpx's async client.
- **Logging** — Debug information is streamed to the frontend via SSE debug events rather than using Python's logging module. In a production setup I'd add structured logging (e.g. `structlog`) around tool calls and node transitions so they're visible in server logs, not just the client.
- **Prompt injection mitigation** — There's basic Pydantic type validation on inputs, but no explicit prompt injection defenses like input length limits, content sanitization, or guardrail prompts. I'd add a max message length, and a lightweight guardrail check before passing user input to the LLM.
- **CORS is wide open** — Currently `allow_origins=["*"]` for ease of development. In production this should be locked down to only the frontend's origin.

### Bonuses Not Attempted
- **CI pipeline** — No GitHub Actions workflow. I'd add a pipeline that runs linting (Ruff for Python, ESLint for TS), builds both Docker images, and runs tests on each push.
- **OpenAPI schema export / generated TS types** — FastAPI auto-generates an OpenAPI schema at `/docs`, but I didn't set up a pipeline to generate TypeScript types from it. I'd use something like `openapi-typescript` to keep frontend types in sync with the backend automatically.
- **ELT integration plan** — Not documented. At a high level, I'd log each completed recipe interaction (user query, recipe returned, cookware used) to a data warehouse via an event pipeline (e.g. Firehose → S3 → dbt → Redshift/BigQuery), then build dashboards showing popular recipes, most-used cookware, and common missing equipment.

### Edge Cases Not Addressed
- **Multi-step recipes requiring unavailable cookware** — The system flags missing cookware but doesn't suggest multi-step workarounds (e.g. "you can use a frying pan instead of a griddle for step 3").
- **Ambiguous ingredient names** — No disambiguation for things like "tomato sauce" vs "strained tomatoes" or regional ingredient name differences.
- **Non-English queries** — The system only handles English. No language detection or multilingual support.
- **Metric/imperial conversions** — No automatic unit conversion; the LLM may or may not handle this depending on the prompt.
- **Long conversations and context limits** — No memory pruning, summarization, or vector store. Very long conversations will eventually hit the context window limit and degrade.
- **Tool failures** — No retry logic or circuit breakers for web search (Tavily) outages. If the search API fails, the error propagates to the user. I'd add retries with exponential backoff and a fallback to answer without search results.
- **Rate limiting** — No rate limiting on the API. A malicious user could send unlimited requests and rack up LLM costs. I'd add Redis-based rate limiting per IP or user.

## AI tooling
I used primarily Claude Code for this project, and Codex a little bit too.

I chose to use Tavily for the search because it was easily integrated into langchain already. Sorry, I've run out of time to detail the remainder of the design decisions specifically, but many of them, like using Langgraph or Next.js, were predetermined from the assignment details anyways.