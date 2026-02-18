# AI Resume Screener

A powerful resume screening application powered by multi-agent AI analysis using Ollama (Llama 3.2). Features a unique "AI debate" system where 5 specialized AI agents discuss and evaluate candidates.

## Features

- **Multi-Agent AI Analysis**: 5 specialized AI agents (Recruiter, Technical Evaluator, Experience Assessor, Devil's Advocate, Consensus Builder) debate each candidate
- **Intelligent Resume Parsing**: Automatically extracts structured data from PDF, DOCX files
- **Real-time Streaming**: Watch AI analysis happen in real-time with progress updates
- **Smart Ranking**: Candidates ranked by match score against job requirements
- **Interactive Dashboard**: Beautiful UI to explore candidates and analysis results
- **100% Private**: All AI processing happens locally using Ollama - no data sent to cloud

## Prerequisites

- Node.js 18+ installed
- Ollama installed with Llama 3.2 model
- 170+ resumes in `C:\BSCafe\Resumes` folder

## Installation

### 1. Ensure Ollama is Running

```bash
# Verify Ollama is installed
ollama --version

# Pull Llama 3.2 model (if not already done)
ollama pull llama3.2

# Start Ollama service (should be running in background)
# On Windows, Ollama usually auto-starts
```

### 2. Install Dependencies

The dependencies are already installed, but if you need to reinstall:

```bash
cd C:\BSCafe\resume-screener
npm install
```

### 3. Configure Environment

The `.env.local` file is already set up with:

```env
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
RESUMES_PATH=C:/BSCafe/Resumes
DB_PATH=./resumes-cache/resumes.db
```

## Running the Application

### Start the Development Server

```bash
cd C:\BSCafe\resume-screener
npm run dev
```

The app will be available at [http://localhost:3000](http://localhost:3000)

### First-Time Usage

1. **Open the app** in your browser
2. **Enter a job description** (e.g., "Senior R&D Head with 10+ years pharmaceutical experience")
3. **Click "Start Analysis"**
   - Step 1: Resumes will be parsed (first time takes ~5-10 minutes for 170 resumes)
   - Step 2: AI analyzes each resume against your job description
4. **View ranked candidates** - Top matches appear first
5. **Click on a candidate** to see detailed analysis
6. **Click "Run Deep Dive Analysis"** to watch 5 AI agents debate the candidate

### Subsequent Usage

After the first run, resumes are cached in SQLite, so parsing is instant!

## How It Works

### Phase 1: Initial Screening (Fast)

- Parses all resumes from PDF/DOCX
- Extracts structured data using Ollama AI
- Compares each resume against job description
- Returns match scores (0-100) and top candidates
- **Time**: ~5-10 minutes for 170 resumes (first run), ~2-3 minutes (subsequent)

### Phase 2: Deep Dive (Per Candidate)

When you click "Run Deep Dive Analysis" on a candidate:

1. **Recruiter Agent** 👔: Evaluates cultural fit, soft skills, career trajectory
2. **Technical Evaluator** 💻: Analyzes hard skills, tech stack relevance
3. **Experience Assessor** 📊: Reviews experience level, domain expertise
4. **Devil's Advocate** 🔍: Identifies gaps, risks, concerns
5. **Consensus Builder** ⚖️: Synthesizes all perspectives into final recommendation

**Time**: ~30-60 seconds per candidate

You can **watch the AI agents discuss in real-time** as their messages stream to the UI!

## API Endpoints

- `GET /api/health` - Check Ollama connectivity
- `POST /api/parse-resumes` - Parse all resumes (SSE stream)
- `POST /api/analyze/initial` - Initial screening (SSE stream)
- `POST /api/analyze/deep-dive` - Multi-agent deep dive (SSE stream)

## Project Structure

```
resume-screener/
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Main UI
│   │   └── api/                     # API endpoints
│   ├── components/ui/               # shadcn/ui components
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── ollama-client.ts     # Ollama integration
│   │   │   ├── agents.ts            # 5 AI agent personas
│   │   │   └── multi-agent-flow.ts  # Orchestration
│   │   ├── parsers/
│   │   │   ├── pdf-parser.ts
│   │   │   ├── docx-parser.ts
│   │   │   └── resume-extractor.ts
│   │   └── db/
│   │       ├── schema.ts            # SQLite schema
│   │       └── operations.ts        # Database ops
│   └── types/                       # TypeScript types
├── resumes-cache/                   # SQLite database
└── .env.local                       # Configuration
```

## Troubleshooting

### "Ollama is not accessible" Error

1. Check if Ollama is running:
   ```bash
   curl http://localhost:11434/api/tags
   ```

2. If not running, start Ollama (it should auto-start on Windows)

3. Verify Llama 3.2 is installed:
   ```bash
   ollama list
   ```

### Parsing Errors

- **Legacy .doc files**: Not supported - convert to .docx using Microsoft Word
- **Scanned PDFs**: May not extract text properly - OCR not implemented yet

### Slow Performance

- **First analysis**: ~10 minutes is normal for 170 resumes
- **Subsequent runs**: Should be much faster (2-3 minutes) due to caching
- **Deep dive**: Each candidate takes 30-60 seconds (5 AI agents × 10s each)

### Out of Memory

- If analyzing many resumes, you may need to increase Node.js memory:
  ```bash
  NODE_OPTIONS="--max-old-space-size=4096" npm run dev
  ```

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **UI Components**: shadcn/ui
- **AI**: Ollama (Llama 3.2)
- **Resume Parsing**: pdf-parse, mammoth
- **Database**: SQLite (better-sqlite3)
- **Streaming**: Server-Sent Events (SSE)

## Credits

Built with Claude Code (Sonnet 4.5) 🤖
