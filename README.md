# Ask-V
ask-V is an AI-powered college information assistant built using Retrieval-Augmented Generation (RAG). It helps students, prospective applicants, and visitors access information about Vaagdevi College of Engineering through natural language conversations.

## Structure

```text
backend/
  app/
    api/routes/
    chains/
    database/
    embeddings/
    retriever/
    schemas/
  supabase/migrations/
  tests/
frontend/
  app/
  lib/
```

The workspace did not contain an existing ingestion pipeline or RAG code, so this implementation adds an initial reusable foundation. It uses Qwen3 embeddings with the existing dense Qdrant vector convention, Qdrant top-3 retrieval, weighted RRF hybrid search, Groq `openai/gpt-oss-20b`, and Supabase authentication and persistence.

## Backend

1. Create `backend/.env` from `backend/.env.example`.
2. Configure Qdrant, Tavily, Supabase, and Groq credentials.
3. Install and run:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Groq uses `GROQ_API_KEY` and `LLM_MODEL=openai/gpt-oss-20b`.

## Supabase

Run `backend/supabase/migrations/001_college_assistant.sql` in the Supabase SQL editor. Configure email/password authentication and set the frontend's Supabase URL and anon key.

## Frontend

1. Create `frontend/.env.local` from `frontend/.env.example`.
2. Install and run:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

## Docker

Install Docker Desktop (or Docker Engine with the Compose plugin), then configure:

1. Copy `backend/.env.example` to `backend/.env` and add your service credentials.
2. Copy `frontend/.env.example` to `frontend/.env.local` and set your Supabase URL and anon key.
3. From the project root, build and start both services:

```powershell
docker compose --env-file frontend/.env.local up --build
```

The example files contain placeholders only. If credentials were previously stored in them, rotate those credentials before deploying.

Open `http://localhost:3000`. The API is available at `http://localhost:8000`.
The frontend proxies API requests to the backend using `BACKEND_URL`. For Docker Compose, this is set to `http://backend:8000`; for local frontend development, set it to `http://localhost:8000` in `frontend/.env.local`.

To run the backend image by itself:

```powershell
docker build -t college-rag-backend -f backend/Dockerfile backend
docker run --env-file backend/.env -p 8000:8000 college-rag-backend
```

The images run on Docker-compatible hosts, but the application still needs valid credentials and network access to its external Qdrant, Tavily, Groq, and Supabase services. The embedding model is downloaded when the backend starts.

## Vercel

The root `vercel.json` deploys the Next.js frontend as a Vercel service. The FastAPI backend uses PyTorch and exceeds Vercel's serverless function bundle limit, so deploy it separately on a Docker-capable host. The frontend proxies `/api/*` requests to the backend; set `BACKEND_URL` in the Vercel project's runtime environment to the backend's public origin (for example, `https://your-backend.example.com`). Configure the Supabase public URL/key in the frontend environment and the backend's required service credentials on the backend host. No Vercel service binding is used because the backend is external to this Vercel project.

## Tests

```powershell
cd backend
pytest
```

Unit tests mock external services and do not require paid API calls.
