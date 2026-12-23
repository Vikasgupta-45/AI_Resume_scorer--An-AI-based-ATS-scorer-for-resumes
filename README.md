# ATS Resume Scorer

A React and FastAPI application that scores resumes for ATS compatibility and, optionally, their match to a job description. It combines resume parsing, structured scoring, skill-evidence checks, actionable recommendations, and saved analysis history.

## What it does

1. Upload a PDF, DOC, or DOCX resume. Add a job description for an optional role-specific comparison.
2. Review the overall ATS score and category breakdown, generated strengths, critical issues, and quantified-impact metrics.
3. Check evidence snippets for skills found in project or work-history text, and review categorized skills that need stronger evidence. Skill validation uses the resume only; it does not connect to LinkedIn or GitHub.
4. Inspect the extracted ATS text and detected sections, then review severity-grouped fixes and bullet rewrite suggestions.
5. Export a PDF or TXT report, or revisit saved scans in History to track score progress and compare versions.

## Tech stack

- **Frontend:** React 19 + Vite
- **Backend:** FastAPI (Python)
- **NLP:** spaCy (`en_core_web_md`), Sentence Transformers (`all-MiniLM-L6-v2`)
- **Resume/JD parsing:** Groq API (`GROQ_MODEL`, default `openai/gpt-oss-120b`)
- **Optional local bullet rewrites:** Ollama (`llama3`), with a safe template fallback when unavailable
- **Auth + Database:** Supabase (email/password and Google OAuth)
- **PDF report export:** WeasyPrint + Jinja2

## Project structure

```
ATS_SCORER/
├── backend/              FastAPI app, NLP services, API routes
├── frontend/             React/Vite app, pages, and styles
│   └── package.json      React frontend dependencies and scripts
├── jupyter notebooks/    Research and dataset prep (not used at runtime)
├── ml model/             Exported ML artifacts
├── requirements.txt      Python backend dependencies
└── README.md             Setup and feature documentation
```

## Setup

### 1. Clone and create a virtual environment

```bash
git clone <repo-url>
cd ATS_SCORER
python -m venv venv
```

Activate the environment:

```powershell
# Windows PowerShell
.\venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux
source venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
python -m spacy download en_core_web_md
```

WeasyPrint needs system libraries on Linux:

```bash
# Fedora
sudo dnf install -y cairo pango gdk-pixbuf2 libffi

# Debian / Ubuntu
sudo apt install -y libcairo2 libpango-1.0-0 libpangoft2-1.0-0 libffi-dev
```

### 3. Configure environment variables

Create a project-root `.env` file with your backend configuration:

```dotenv
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=openai/gpt-oss-120b
SUPABASE_URL=your-supabase-project-url
SUPABASE_KEY=your-supabase-service-role-key
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_JWT_SECRET=your-supabase-jwt-secret
```

Get a **Groq** API key from [console.groq.com](https://console.groq.com). Resume parsing requires this key. Create a **Supabase** project for sign-in and saved history; use the service-role key only on the backend, never in frontend configuration. Google OAuth is optional and must also be enabled in Supabase.

The React frontend reads its public Supabase configuration from `frontend/.env`:

```dotenv
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_BACKEND_URL=http://localhost:8000
```

### 4. Run the backend

From the project root:

```bash
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

The API is available at `http://localhost:8000`.

### Optional: enable local AI bullet rewrites

Install Ollama, then download the local Llama 3 model:

```powershell
ollama pull llama3
```

Keep the Ollama service running to use local model rewrites. The backend sends rewrite requests to `http://localhost:11434` by default; configure `OLLAMA_BASE_URL` or `OLLAMA_MODEL` in the project-root `.env` to use another Ollama endpoint or model. If Ollama is unavailable, **AI Rewrite** falls back to a safe template based on an existing bullet and uses a placeholder instead of inventing a metric.

### Results and exports

The Results page shows generated strengths, high-severity issues, resume-only skill evidence, categorized unvalidated skills, a parsed-text and section-health panel, word count, quantified bullets, and repeated keywords/action verbs. Fixes are grouped by severity and include ATS impact plus example improvements. Rewrite suggestions preserve existing claims; verify all details and replace placeholders with real metrics. PDF and TXT exports include the strengths, categorized skills, and detailed fixes.

### History comparisons

History includes total, highest, average, and latest-change score cards. Its progress chart can be filtered by resume filename; compare any two analyses by overall score, category scores, normalized detected skills, and feedback issues. Search or sort saved scans and view, download, or delete an entry. Original resume text is returned only as a bounded preview during analysis and is not retained in history, so comparisons are report-level rather than line-by-line document diffs.

### 5. Run the frontend

In a new terminal:

```powershell
cd frontend
npm install
npm run dev
```

Vite prints the local frontend URL, usually `http://localhost:5173`.

## Notes for students

- **Never commit `.env` files** — they hold API keys. Keep the Supabase service-role key and JWT secret on the backend only; check `.gitignore` before pushing.
- The first run downloads the Sentence Transformer model (~80 MB). It's cached afterwards.
- A Groq API key is required for resume analysis; job descriptions are parsed when provided.
- `jupyter notebooks/` and `ml model/` are for experimentation and aren't required to run the app.
