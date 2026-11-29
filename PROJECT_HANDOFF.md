# CareerForge AI — Master Technical Project Handoff Document

> **Document Type:** AI-to-AI / Lead Engineer Master Handoff Specification  
> **Repository:** `Career Forge AI`  
> **Audience:** Incoming AI Agents, Technical Leads, and Full-Stack Engineers  
> **Last Updated:** November 29, 2026  
> **Branch:** `main` (Latest Commit: `d39b870`)

---

## Table of Contents
1. [Executive Overview & Purpose](#1-executive-overview--purpose)
2. [System Architecture & The Three Intelligence Layers](#2-system-architecture--the-three-intelligence-layers)
3. [Complete Technology Stack & Dependencies](#3-complete-technology-stack--dependencies)
4. [Environment Variables & Configuration](#4-environment-variables--configuration)
5. [Complete Repository Structure & File Map](#5-complete-repository-structure--file-map)
6. [Exhaustive Database Schema & Model Catalog](#6-exhaustive-database-schema--model-catalog)
7. [API Routes & Endpoint Specification](#7-api-routes--endpoint-specification)
8. [Comprehensive Feature Inventory (What is Built)](#8-comprehensive-feature-inventory-what-is-built)
9. [Recent Changes & Current Working State](#9-recent-changes--current-working-state)
10. [Planned Features & Incomplete Roadmap (What Needs to be Built)](#10-planned-features--incomplete-roadmap-what-needs-to-be-built)
11. [Operational Runbook & Developer Commands](#11-operational-runbook--developer-commands)

---

## 1. Executive Overview & Purpose

### What is CareerForge AI?
**CareerForge AI** is an integrated, production-oriented placement readiness and assessment platform. It unifies four pillars of placement preparation for engineering students:
1. **Adaptive Aptitude Learning**: Dynamic question generation using Item Response Theory (1PL Rasch) and continuous Elo ratings per student per topic.
2. **Proctored Coding & Aptitude Assessments**: Anti-malpractice proctoring (tab-switch, blur, fullscreen exit, clipboard blocking), server-enforced timers, and multi-language code execution.
3. **Machine Learning Intelligence**: 10-feature XGBoost placement readiness scoring, K-Means student cohort clustering, Isolation Forest anomaly detection for speedrunning/malpractice, and structural code plagiarism analysis.
4. **Local AI Placement Coach & Trainer Assistant**: Powered by a locally served Gemma 12B model (`gemma4:12b-mlx` via Ollama) with parameter-validated, SQL-free backend tools and a sub-second zero-LLM regex intent classifier.

### Key Roles Supported
- **Student**: Accesses learning lessons, takes adaptive practice sessions with real-time skill delta calculations, takes proctored mock assessments, solves coding problems in Monaco editor, views detailed analytics, and chats with their personal AI Placement Coach.
- **Trainer**: Manages student batches, publishes tests, monitors malpractice/telemetry logs, views cohort K-Means clusters and XGBoost readiness scores, and queries cohort performance via the Trainer AI Assistant.
- **Admin**: System-wide configuration and administrative health checks (currently redirected to Trainer views).

---

## 2. System Architecture & The Three Intelligence Layers

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                       React 18 + Vite + TypeScript Frontend                     │
│                                                                                 │
│   ├── Student Portal: Learning, Adaptive Practice, Proctored Tests, Coach Chat  │
│   ├── Coding Arena: Monaco Editor, Sample/Hidden Test Runners, Submissions      │
│   ├── Anti-Malpractice Engine: Fullscreen Enforcer, Tab Blur, Clipboard Guard   │
│   └── Trainer Hub: Batch Management, Analytics, ML Clusters, AI Assistant       │
└────────────────────────────────────────┬────────────────────────────────────────┘
                                         │ REST API + JWT Bearer Auth (RBAC)
                                         ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           FastAPI Backend Application                           │
│                                                                                 │
│  ┌───────────────────────────────────────────────────────────────────────────┐  │
│  │ Layer 1: Adaptive Aptitude Engine (Psychometric / IRT + Elo)              │  │
│  │  - Continuous student skill tracking: Elo θ updates per topic             │  │
│  │  - 1PL Rasch IRT Scaling: Questions dynamically match ability (ZPD)       │  │
│  │  - Anti-repetition question exposure tracking & exploration distribution │  │
│  └───────────────────────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────────────────────┐  │
│  │ Layer 2: Machine Learning Intelligence Layer                              │  │
│  │  - XGBoost Placement Readiness Model (10 performance features)            │  │
│  │  - K-Means Student Grouping (High Performer, Developing, Needs Attention) │  │
│  │  - Isolation Forest Behavioral Anomaly & Velocity Outlier Detection       │  │
│  │  - Structural Code Plagiarism Detection (AST / Tokenization / 4-grams)    │  │
│  │  - Bayesian Laplace-Smoothed IRT Question Difficulty Recalibration        │  │
│  └───────────────────────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────────────────────┐  │
│  │ Layer 3: AI Assistant & Placement Coach (Local Ollama / Gemma 12B)        │  │
│  │  - Zero-LLM Fast Regex Intent Routing for sub-second responses           │  │
│  │  - Parameter-validated backend tools (no direct SQL access)              │  │
│  │  - Strict Trainer Cohort Data Isolation (RBAC)                            │  │
│  │  - Safe prompt injection and test solution leak defense                   │  │
│  └───────────────────────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────────────────────┐  │
│  │ Code Execution Service: Judge0 Client with Local Subprocess Fallback      │  │
│  └───────────────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────┬────────────────────────────────────────┘
                                         │ AsyncPG / SQLAlchemy 2.0
                                         ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                    PostgreSQL 18 Database (Port 5433 / 5432)                    │
│   (Users, Batches, Curriculum, 2600+ Questions, Coding Problems, Attempts)      │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Complete Technology Stack & Dependencies

### Backend Stack
- **Runtime:** Python `3.14.7`
- **Framework:** FastAPI `0.115.6`, Uvicorn standard `0.34.0`, Starlette
- **Settings & Validation:** Pydantic `2.10.4`, Pydantic Settings `2.7.0`
- **Database & ORM:** PostgreSQL 18, SQLAlchemy `2.0.36` (asyncio), AsyncPG `0.30.0`, Psycopg2-binary `2.9.10`, Alembic `1.14.0`
- **Security & Authentication:** Python-Jose (cryptography) `3.3.0`, Passlib (bcrypt) `1.7.4`, Python-Multipart `0.0.20`
- **Machine Learning & Math:** XGBoost `2.1.3`, Scikit-Learn `1.6.1`, NumPy `2.2.1`, Pandas `2.2.3`, Copydetect `0.4.0`
- **HTTP Client:** HTTPX `0.28.1`
- **Logging & Rate Limiting:** Structlog `24.4.0`, SlowAPI `0.1.9`
- **Testing:** Pytest `8.3.4`, Pytest-Asyncio `0.25.0`

### Frontend Stack
- **Framework:** React `18.3.1`, React DOM `18.3.1`
- **Build System:** Vite `6.0.5`, TypeScript `5.6.2`
- **Routing:** React Router DOM `7.1.0`
- **Styling:** Tailwind CSS `3.4.17`, PostCSS `8.5.1`, Autoprefixer `10.4.20`, Tailwindcss-animate `1.0.7`, Lucide React `0.468.0`
- **Component Primitives (Radix UI):** Alert Dialog, Avatar, Dialog, Dropdown Menu, Label, Progress, Select, Separator, Slot, Tabs, Toast, Tooltip
- **Code Editor:** Monaco Editor (`@monaco-editor/react` `4.7.0`)
- **Data Visualization:** Recharts `2.15.0`
- **HTTP Client:** Axios `1.7.9`
- **Utilities:** clsx `2.1.1`, tailwind-merge `2.6.0`, class-variance-authority `0.7.1`
- **Linting:** ESLint `9.17.0`, `typescript-eslint` `8.x`, `eslint-plugin-react-hooks` `5.x`

### System Daemons & Services
- **Database:** PostgreSQL 18 cluster installed at `/Library/PostgreSQL/18/`, data directory at `backend/postgres_data`, default port `5433`.
- **LLM Engine:** Ollama running locally on `http://localhost:11434` serving model `gemma4:12b-mlx`.
- **Code Execution:** Remote Judge0 API configured with automatic fallback to isolated local subprocess execution.

---

## 4. Environment Variables & Configuration

Configured via `backend/.env` (see `backend/.env.example`):

```bash
# Application
APP_NAME="CareerForge AI"
APP_ENV=development          # development | production | test
DEBUG=true
SECRET_KEY=change_this_to_a_long_random_secret_key_in_production
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=7

# Database (PostgreSQL port 5433)
DATABASE_URL=postgresql+asyncpg://careerforge:password@localhost:5433/careerforge_db
DATABASE_URL_SYNC=postgresql://careerforge:password@localhost:5433/careerforge_db

# CORS Configuration
CORS_ORIGINS=http://localhost:5173,http://localhost:3000

# Judge0 Code Execution
JUDGE0_BASE_URL=https://judge0-ce.p.rapidapi.com
JUDGE0_API_KEY=your_judge0_api_key_here
JUDGE0_HOST=judge0-ce.p.rapidapi.com

# AI / LLM (Ollama with Gemma 12B)
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=gemma4:12b-mlx
AI_MAX_TOKENS=2048
AI_TEMPERATURE=0.2

# Logging & Rate Limiting
LOG_LEVEL=INFO
RATE_LIMIT_PER_MINUTE=60
```

### Demo Accounts & Default Credentials
| Role | Email | Password | Purpose |
|---|---|---|---|
| **Student** | `student@careerforge.ai` | `Student@1234` | Primary student testing profile |
| **Student** | `alice@example.com` | `Student@1234` | Secondary student profile for cohort tests |
| **Student** | `bob@example.com` | `Student@1234` | Additional student account |
| **Trainer** | `trainer@careerforge.ai` | `Trainer@1234` | Primary trainer cohort manager |
| **Admin** | `admin@careerforge.ai` | `Admin@1234` | Administrative platform manager |

---

## 5. Complete Repository Structure & File Map

```
Career Forge AI/
├── README.md                           # Main project readme & quickstart
├── PROJECT_HANDOFF.md                  # THIS MASTER HANDOFF SPECIFICATION
├── CareerForge_AI_Codebase_Review.pdf  # Generated executive review PDF report
│
├── backend/
│   ├── alembic/                        # Database migration environment
│   │   ├── env.py                      # Alembic migration configuration
│   │   ├── script.py.mako              # Migration file template
│   │   └── versions/                   # Migration versions directory
│   ├── alembic.ini                     # Alembic connection ini
│   ├── postgres_data/                  # Local PostgreSQL 18 cluster data directory
│   ├── postgres.log                    # PostgreSQL execution log
│   ├── requirements.txt                # Python backend dependencies
│   ├── seed.py                         # Master database seeding script
│   ├── scripts/
│   │   ├── start_postgres.sh           # Shell script to start Postgres on port 5433
│   │   └── stop_postgres.sh            # Shell script to stop Postgres cluster
│   │
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                     # FastAPI application root & lifespan
│   │   │
│   │   ├── core/
│   │   │   ├── config.py               # Pydantic BaseSettings & env parsing
│   │   │   ├── logging.py              # Structlog & standard logging setup
│   │   │   └── security.py             # Password hashing (bcrypt) & JWT issuance/decoding
│   │   │
│   │   ├── db/
│   │   │   └── database.py             # SQLAlchemy AsyncEngine, sessionmaker, get_db, init_db
│   │   │
│   │   ├── models/                     # SQLAlchemy Declarative Models
│   │   │   ├── analytics.py            # AnalyticsRecord, PlacementReadiness models
│   │   │   ├── chat.py                 # AIChatSession, AIChatMessage, StudentAIChatSession, StudentAIChatMessage
│   │   │   ├── coding.py               # CodingQuestion, TestCase, CodeSubmission models
│   │   │   ├── content.py              # Subject, Topic, Lesson, LessonCompletion, Question, QuestionOption, PracticeAttempt, StudentQuestionHistory, TopicProgress
│   │   │   ├── test.py                 # Test, TestQuestion, TestAttempt, TestAnswer, ProctoringEvent models
│   │   │   └── user.py                 # User, StudentProfile, TrainerProfile, Batch, BatchMembership models
│   │   │
│   │   ├── schemas/                    # Pydantic Request/Response Schemas
│   │   │   ├── auth.py                 # Token, LoginRequest, UserCreate, UserOut
│   │   │   ├── coding.py               # CodingQuestionSummary, CodeRunResponse, CodeSubmissionOut
│   │   │   ├── content.py              # SubjectOut, TopicOut, LessonOut, QuestionOut, PracticeSubmit
│   │   │   └── test.py                 # TestOut, TestStartResponse, TestAttemptResult, ProctoringEventOut
│   │   │
│   │   ├── api/
│   │   │   ├── __init__.py             # Aggregate API router mounting `/api`
│   │   │   ├── deps.py                 # Security dependencies (get_current_user, require_student, etc.)
│   │   │   └── routes/
│   │   │       ├── auth.py             # Login, register, token refresh, current user profile
│   │   │       ├── student.py          # Dashboard, subjects, topics, practice sessions, test taking
│   │   │       ├── student_ai.py       # Student AI coach sessions, message history, chat inference
│   │   │       ├── trainer.py          # Trainer dashboard, batches, analytics, ML clustering, Trainer AI
│   │   │       ├── coding.py           # Coding catalog, problem details, run code, submit code, assessments
│   │   │       └── proctoring.py       # Event ingestion (fullscreen exit, tab blur, clipboard) & summaries
│   │   │
│   │   ├── services/
│   │   │   ├── adaptive_engine.py      # Elo ratings, 1PL Rasch IRT selection, ZPD adaptation
│   │   │   ├── judge0.py               # Judge0 API client + local subprocess execution fallback
│   │   │   ├── scoring.py              # Dynamic student mastery formulas (never freezes at 100%)
│   │   │   └── ai/
│   │   │       ├── assistant.py        # Trainer AI Assistant orchestrator
│   │   │       ├── intent_classifier.py# Trainer query intent classifier
│   │   │       ├── provider.py         # LLMProvider interface, OllamaProvider, MockProvider
│   │   │       ├── student_assistant.py# Student AI Coach orchestrator
│   │   │       ├── student_intent.py   # Zero-LLM regex student intent classifier (sub-second)
│   │   │       ├── student_tools.py    # Grounded student tools (weak topics, readiness, practice, etc.)
│   │   │       └── tools.py            # Grounded trainer tools (cohort metrics, at-risk students, etc.)
│   │   │
│   │   ├── ml/
│   │   │   ├── anomaly.py              # Isolation Forest telemetry outlier detection
│   │   │   ├── clustering.py           # K-Means student performance clustering
│   │   │   ├── feature_engineering.py  # 10-feature tabular performance vector extraction
│   │   │   ├── irt_calibration.py      # Bayesian Laplace-smoothed difficulty recalibration
│   │   │   ├── plagiarism.py           # Structural code similarity (tokenization & 4-gram Jaccard)
│   │   │   ├── readiness_model.py      # XGBoost placement readiness classification
│   │   │   ├── training.py             # Offline / on-demand readiness model retraining pipeline
│   │   │   └── artifacts/
│   │   │       └── xgboost_readiness.json # Pre-trained serialized XGBoost readiness artifact
│   │   │
│   │   └── data/                       # Curriculum data & Question bank builders
│   │       ├── curriculum.py           # Master subjects and lessons definitions
│   │       ├── coding_questions.py     # Base coding problems with test cases
│   │       ├── quant_questions.py      # Quantitative aptitude question definitions
│   │       ├── logical_verbal_questions.py # Logical and Verbal question definitions
│   │       ├── cs_programming_questions.py # CS Core (OS, CN, DBMS) question definitions
│   │       └── bank/                   # Generated JSON question banks & generator scripts
│   │           ├── quant_bank.json, logical_bank.json, verbal_bank.json, cs_bank.json, dsa_bank.json
│   │           └── build_quant.py, build_logical.py, build_verbal.py, build_cs.py, build_dsa.py
│   │
│   └── tests/                          # 81 Passing Automated Test Suites
│       ├── conftest.py                 # Pytest test environment setup
│       ├── test_adaptive_engine.py     # Adaptive IRT, Elo update, and ZPD tests
│       ├── test_content_and_history.py # Question exposure, non-repetition, and bank scaling tests
│       ├── test_focus_areas.py         # Dynamic focus areas and score responsiveness tests
│       ├── test_step1.py               # Auth, student learning, scoring, and test timer tests
│       ├── test_step2_coding.py        # Judge0 sandbox, test case protection, runtime error tests
│       ├── test_step3_ai_ml.py         # ML feature extraction, XGBoost, and trainer AI tests
│       ├── test_student_ai_coach.py    # Student AI coach, intent routing, and tool grounding tests
│       └── test_trainer_ai_student_intelligence.py # Trainer cohort intelligence & RBAC tests
│
└── frontend/
    ├── package.json                    # Frontend dependencies & build scripts
    ├── package-lock.json               # Locked dependency tree
    ├── tsconfig.json                   # TypeScript compiler options
    ├── vite.config.ts                  # Vite bundler configuration & `@/` path alias
    ├── tailwind.config.js              # Tailwind custom colors, animations, and typography
    ├── postcss.config.js               # PostCSS plugins
    ├── eslint.config.js                # ESLint 9 flat configuration (TS + React Hooks)
    ├── index.html                      # HTML root template
    │
    └── src/
        ├── main.tsx                    # React DOM entry point
        ├── App.tsx                     # Main router, ProtectedRoute, and lazy route split
        ├── index.css                   # Tailwind directives & global styling
        │
        ├── contexts/
        │   └── AuthContext.tsx         # User authentication state, token storage, and login/logout
        │
        ├── hooks/
        │   └── useFullscreen.ts        # Browser Fullscreen API lock & violation tracking
        │
        ├── lib/
        │   └── utils.ts                # `cn()` className merging helper
        │
        ├── services/
        │   └── api.ts                  # Axios API client wrapper with JWT bearer interceptors
        │
        ├── types/
        │   └── index.ts                # TypeScript interface definitions for all models & API payloads
        │
        ├── components/
        │   ├── layout/
        │   │   ├── AppLayout.tsx       # Standard dashboard shell (Sidebar + Topbar + Content)
        │   │   ├── Sidebar.tsx         # Navigation sidebar with role-aware route links
        │   │   └── Topbar.tsx          # User profile avatar, current role badge, and logout
        │   ├── proctoring/
        │   │   └── FullscreenBlocker.tsx # Fullscreen lock overlay during proctored exams
        │   └── shared/
        │       └── index.tsx           # Reusable UI components (Badge, LoadingSpinner, ToastContainer, etc.)
        │
        └── pages/
            ├── auth/
            │   ├── LoginPage.tsx       # Student / Trainer / Admin login with demo quick-fill
            │   └── RegisterPage.tsx    # Candidate registration form
            │
            ├── student/
            │   ├── StudentDashboardPage.tsx   # Student home: metrics, focus areas, recent activity
            │   ├── LearnPage.tsx              # Curriculum browser by subject (Quant, Logic, CS)
            │   ├── TopicDetailPage.tsx        # Topic lessons, theoretical notes, practice launcher
            │   ├── PracticePage.tsx           # Adaptive aptitude practice session runner
            │   ├── TestsListPage.tsx          # Available proctored mock assessments list
            │   ├── TestSessionPage.tsx        # Proctored aptitude exam runner with timer & telemetry
            │   ├── TestResultPage.tsx         # Assessment score report, answer review & explanations
            │   ├── CodingPracticePage.tsx     # Algorithm catalog with difficulty & category filters
            │   ├── CodingProblemPage.tsx      # Monaco editor problem solver (Lazy Loaded)
            │   ├── CodingSubmissionsPage.tsx  # Student submission history & verdict breakdown
            │   ├── CodingAssessmentPage.tsx   # Proctored multi-problem coding exam (Lazy Loaded)
            │   └── StudentAICoachPage.tsx     # Personal AI Coach chat interface with quick action prompts
            │
            ├── trainer/
            │   ├── TrainerDashboardPage.tsx   # Trainer cohort summary & test creation
            │   ├── BatchesPage.tsx            # Student batch creation & roster management
            │   ├── TrainerAnalyticsPage.tsx   # ML Hub: XGBoost readiness, K-Means, Plagiarism (Lazy Loaded)
            │   ├── TrainerStudentProfilePage.tsx # Individual student deep dive profile
            │   └── TrainerAIAssistantPage.tsx # Grounded Gemma 12B Trainer assistant chat
            │
            └── admin/                         # PLANNED: System-wide admin views (currently empty)
```

---

## 6. Exhaustive Database Schema & Model Catalog

The database contains **28 tables** mapped via SQLAlchemy in `backend/app/models/`.

### 1. User & Identity Management (`app/models/user.py`)
- **`users`**:
  - `id` (PK, Serial), `email` (Unique), `hashed_password`, `full_name`, `role` (`STUDENT`, `TRAINER`, `ADMIN`), `is_active`, `created_at`, `updated_at`.
- **`student_profiles`**:
  - `id` (PK), `user_id` (FK -> `users.id` CASCADE, Unique), `college`, `department`, `graduation_year`, `phone`, `bio`, `avatar_url`, `total_score`, `aptitude_score`, `coding_score`, `streak_days`, `last_active`, `created_at`.
- **`trainer_profiles`**:
  - `id` (PK), `user_id` (FK -> `users.id` CASCADE, Unique), `department`, `designation`, `phone`, `created_at`.
- **`batches`**:
  - `id` (PK), `name`, `description`, `trainer_id` (FK -> `users.id`), `is_active`, `created_at`.
- **`batch_memberships`**:
  - `id` (PK), `batch_id` (FK -> `batches.id` CASCADE), `student_id` (FK -> `student_profiles.id` CASCADE), `joined_at`.

### 2. Curriculum, Adaptive Engine & Question Bank (`app/models/content.py`)
- **`subjects`**:
  - `id` (PK), `name`, `code`, `description`, `category` (`QUANTITATIVE`, `LOGICAL`, `VERBAL`, `PROGRAMMING`, `CS_CORE`), `display_order`, `is_active`.
- **`topics`**:
  - `id` (PK), `subject_id` (FK -> `subjects.id` CASCADE), `name`, `description`, `display_order`, `difficulty_tier`, `is_practice_enabled`.
- **`lessons`**:
  - `id` (PK), `topic_id` (FK -> `topics.id` CASCADE), `title`, `content` (Markdown/text), `key_takeaways` (JSON), `display_order`.
- **`lesson_completions`**:
  - `id` (PK), `student_id` (FK -> `student_profiles.id` CASCADE), `lesson_id` (FK -> `lessons.id` CASCADE), `completed_at`.
- **`questions`**:
  - `id` (PK), `topic_id` (FK -> `topics.id` CASCADE), `question_text`, `question_type` (`MCQ_SINGLE`), `difficulty` (`EASY`, `MEDIUM`, `HARD`), `irt_difficulty` (float, -3.0 to +3.0), `marks`, `explanation`, `is_active`, `created_at`.
- **`question_options`**:
  - `id` (PK), `question_id` (FK -> `questions.id` CASCADE), `option_text`, `is_correct` (bool), `display_order`.
- **`practice_attempts`**:
  - `id` (PK), `student_id` (FK -> `student_profiles.id` CASCADE), `question_id` (FK -> `questions.id`), `selected_option_id`, `is_correct`, `time_spent_seconds`, `attempted_at`.
- **`student_question_history`**:
  - `id` (PK), `student_id` (FK -> `student_profiles.id` CASCADE), `question_id` (FK -> `questions.id` CASCADE), `last_seen_at`, `times_seen`, `times_correct`.
- **`topic_progress`**:
  - `id` (PK), `student_id` (FK -> `student_profiles.id` CASCADE), `topic_id` (FK -> `topics.id` CASCADE), `skill_rating` (float Elo, default 1000.0), `irt_theta` (float ability, default 0.0), `total_questions_attempted`, `correct_answers_count`, `mastery_percentage`, `last_practiced_at`.

### 3. Proctored Assessments & Proctoring Telemetry (`app/models/test.py`)
- **`tests`**:
  - `id` (PK), `title`, `description`, `test_type` (`APTITUDE`, `CODING`, `FULL_MOCK`), `status` (`DRAFT`, `PUBLISHED`, `ARCHIVED`), `duration_minutes`, `total_marks`, `passing_marks`, `trainer_id` (FK -> `users.id`), `created_at`.
- **`test_questions`**:
  - `id` (PK), `test_id` (FK -> `tests.id` CASCADE), `question_id` (FK -> `questions.id` CASCADE), `marks`, `display_order`.
- **`test_attempts`**:
  - `id` (PK), `test_id` (FK -> `tests.id` CASCADE), `student_id` (FK -> `student_profiles.id` CASCADE), `status` (`IN_PROGRESS`, `SUBMITTED`, `GRADED`, `EXPIRED`), `started_at`, `submitted_at`, `score`, `max_score`, `percentage`, `tab_switch_count`, `fullscreen_exit_count`, `is_flagged_for_malpractice`.
- **`test_answers`**:
  - `id` (PK), `attempt_id` (FK -> `test_attempts.id` CASCADE), `question_id` (FK -> `questions.id`), `selected_option_id`, `is_correct`, `marks_obtained`, `time_spent_seconds`.
- **`proctoring_events`**:
  - `id` (PK), `attempt_id` (FK -> `test_attempts.id` CASCADE), `event_type` (`TAB_SWITCH`, `FULLSCREEN_EXIT`, `CLIPBOARD_COPY`, `CLIPBOARD_PASTE`, `WINDOW_BLUR`), `severity` (`LOW`, `MEDIUM`, `HIGH`), `metadata_json` (JSON), `created_at`.

### 4. Coding Arena & Execution Engine (`app/models/coding.py`)
- **`coding_questions`**:
  - `id` (PK), `title`, `slug` (Unique), `description` (Markdown), `difficulty` (`EASY`, `MEDIUM`, `HARD`), `category`, `time_limit_ms`, `memory_limit_kb`, `starter_code` (JSON by language), `solution_template`, `is_active`.
- **`test_cases`**:
  - `id` (PK), `question_id` (FK -> `coding_questions.id` CASCADE), `input_data`, `expected_output`, `is_sample` (bool: sample vs protected hidden), `display_order`.
- **`code_submissions`**:
  - `id` (PK), `question_id` (FK -> `coding_questions.id` CASCADE), `student_id` (FK -> `student_profiles.id` CASCADE), `source_code`, `language`, `verdict` (`ACCEPTED`, `WRONG_ANSWER`, `TIME_LIMIT_EXCEEDED`, `COMPILATION_ERROR`, `RUNTIME_ERROR`), `execution_time_ms`, `memory_kb`, `passed_test_cases`, `total_test_cases`, `score`, `submitted_at`.

### 5. AI Assistant & Student Coach (`app/models/chat.py`)
- **`ai_chat_sessions`**: Trainer AI session (`id`, `trainer_id`, `title`, `created_at`, `updated_at`).
- **`ai_chat_messages`**: Trainer AI messages (`id`, `session_id`, `role`, `content`, `tool_name`, `tool_result_metadata`, `created_at`).
- **`student_ai_chat_sessions`**: Student coach session (`id`, `student_id`, `title`, `created_at`, `updated_at`).
- **`student_ai_chat_messages`**: Student coach messages (`id`, `session_id`, `role`, `content`, `tool_name`, `tool_result_metadata`, `created_at`).

### 6. Analytics & Machine Learning Records (`app/models/analytics.py`)
- **`analytics_records`**: Snapshot records of periodic cohort performance.
- **`placement_readiness`**:
  - `id` (PK), `student_id` (FK -> `student_profiles.id` CASCADE), `readiness_score` (0.0 to 1.0), `category` (`NEEDS_IMPROVEMENT`, `DEVELOPING`, `PLACEMENT_READY`, `INSUFFICIENT_DATA`), `positive_factors` (JSON), `areas_to_improve` (JSON), `model_version`, `calculated_at`.

---

## 7. API Routes & Endpoint Specification

Mounted under prefix `/api`:

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Create candidate account & student profile.
- `POST /api/auth/login` — Authenticate and issue JWT access token (60 min expiry).
- `GET /api/auth/me` — Return current authenticated user profile & role.

### Student Learning & Assessment (`/api/students`)
- `GET /api/students/dashboard` — Aggregated student dashboard metrics, scores, focus areas, recent attempts.
- `GET /api/students/profile` — Full candidate profile.
- `GET /api/students/subjects` — Active curriculum subjects.
- `GET /api/students/subjects/{id}/topics` — Topics for a subject with student progress.
- `GET /api/students/topics/{id}/lessons` — Lessons for a topic.
- `POST /api/students/lessons/{id}/complete` — Mark lesson completed.
- `GET /api/students/adaptive/insights` — Dynamic ZPD recommendations & weak areas.
- `POST /api/students/practice/session` — Generate 5-10 adaptive questions matching student ability.
- `POST /api/students/practice/submit` — Submit single question answer; updates Elo & IRT parameters.
- `GET /api/students/tests` — Available tests with completion status.
- `POST /api/students/tests/{id}/start` — Start proctored assessment attempt; initiates server timer.
- `POST /api/students/tests/submit` — Submit complete assessment; executes server-side grading.
- `GET /api/students/tests/attempts/{id}` — Full review report with question explanations.

### Student AI Placement Coach (`/api/students/coach`)
- `GET /api/students/coach/status` — Checks Ollama provider availability and active model.
- `GET /api/students/coach/sessions` — List user's coaching conversation history.
- `POST /api/students/coach/sessions` — Create a new coaching session.
- `GET /api/students/coach/sessions/{id}` — Retrieve conversation messages for a session.
- `PATCH /api/students/coach/sessions/{id}` — Rename session title.
- `DELETE /api/students/coach/sessions/{id}` — Delete a coaching conversation.
- `POST /api/students/coach/chat` — Send query to coach. Executes zero-LLM regex classifier, calls student tools, and generates grounded guidance.

### Trainer Management & Analytics (`/api/trainers`)
- `GET /api/trainers/dashboard` — Cohort summary cards, batch counts, average scores.
- `GET /api/trainers/batches` / `POST /api/trainers/batches` — List and create batches.
- `POST /api/trainers/batches/{b_id}/students/{s_id}` — Enroll student in batch.
- `GET /api/trainers/batches/{b_id}/students` — Roster of enrolled students.
- `GET /api/trainers/tests` / `POST /api/trainers/tests` — List and author new assessments.
- `POST /api/trainers/tests/{id}/publish` — Publish assessment to students.
- `GET /api/trainers/tests/{id}/results` — Candidate attempt scores & rank list.
- `GET /api/trainers/tests/{id}/attempts/{att_id}/proctoring` — Proctoring violation event logs.
- `GET /api/trainers/analytics/overview` — High-level cohort analytics breakdown.
- `GET /api/trainers/analytics/students/{id}` — Deep dive into single student metrics.
- `GET /api/trainers/analytics/readiness` — Cohort XGBoost readiness classification distribution.
- `GET /api/trainers/analytics/clustering` — Dynamic K-Means 3-tier student clusters.
- `GET /api/trainers/analytics/plagiarism` — Code similarity matrix for submissions.
- `GET /api/trainers/analytics/anomalies/{test_id}` — Isolation Forest outlier detection for velocity & malpractice.
- `POST /api/trainers/assistant/chat` — Grounded Trainer AI Assistant query execution.

### Coding Arena (`/api/coding`)
- `GET /api/coding/questions` — Problem catalog with difficulty, tags, and acceptance rates.
- `GET /api/coding/questions/{id_or_slug}` — Problem details with sample test cases (hidden cases excluded).
- `POST /api/coding/questions/{id}/run` — Run user code against public sample test cases.
- `POST /api/coding/questions/{id}/submit` — Evaluate code against hidden test cases; save submission record.
- `GET /api/coding/submissions` — List past submissions with verdicts.
- `POST /api/coding/assessments/{test_id}/start` — Start proctored multi-problem coding exam.
- `POST /api/coding/assessments/{test_id}/finalize` — Finalize and grade proctored coding assessment.

### Proctoring Telemetry (`/api/proctoring`)
- `POST /api/proctoring/event` — Ingest realtime telemetry event (`fullscreen_exit`, `tab_switch`, `clipboard`).
- `GET /api/proctoring/attempts/{id}/summary` — Incident count and severity summary.

---

## 8. Comprehensive Feature Inventory (What is Built)

### 1. Adaptive Aptitude Engine (Psychometric / IRT + Elo)
- **Elo Dynamic Updates:** Updates continuous rating θ for students per topic. Correct answer on hard question awards high delta; incorrect on easy question incurs penalty.
- **Zone of Proximal Development (ZPD):** Surfaces questions slightly above student ability to foster growth without causing frustration.
- **Exhaustion & Rotation Handling:** Prevents repeat questions until the entire pool for that difficulty tier is exhausted, then falls back to least-recently-seen items.
- **Diagnostic Mode:** New students without attempt data receive an exploration distribution across topics.

### 2. Machine Learning Analytics Engine
- **XGBoost Placement Readiness:** 10 tabular features:
  1. `aptitude_accuracy`
  2. `topic_mastery`
  3. `coding_score`
  4. `assessment_score`
  5. `coding_problem_solving_rate`
  6. `improvement_trend`
  7. `test_completion_rate`
  8. `avg_response_time`
  9. `practice_frequency`
  10. `difficulty_performance`
  Outputs `PLACEMENT_READY`, `DEVELOPING`, or `NEEDS_IMPROVEMENT` with positive factors and improvement targets. Returns safe `INSUFFICIENT_DATA` if attempts < threshold.
- **K-Means Cohort Discovery:** Dynamically orders clusters into High Performers, Developing, and Needs Attention.
- **Isolation Forest Behavioral Outliers:** Flags candidates who finish tests abnormally fast or exhibit high rates of proctoring violations.
- **Plagiarism Engine:** AST parsing, variable anonymization (`$V1`, `$V2`), comment stripping, and 4-gram Jaccard similarity.

### 3. Online Coding Arena & Sandbox
- Multi-language support: Python 3, Java 17, C++ 17, JavaScript (Node.js).
- Protected test cases: Hidden test cases are evaluated entirely on the server/sandbox and are never exposed to the client bundle or response payloads.
- Execution metrics: Tracks execution time in milliseconds and memory in kilobytes.
- Fallback runner: If Judge0 API is unreachable, automatically executes code via safe, isolated local subprocess execution.

### 4. Dual Grounded AI Assistants
- **Student AI Placement Coach:**
  - Fast zero-LLM regex intent classifier (~1-2ms) skips heavy LLM calls for greetings and pure conceptual questions.
  - Student tools retrieve real performance, weak topics, and 7-day study plans.
  - Active exam defense: Blocks solutions or hints during active proctored tests.
- **Trainer AI Assistant:**
  - Evaluates batch readiness, at-risk students, and malpractice summaries.
  - Strict cohort RBAC: Denies access to students outside the trainer's assigned batch.
  - Zero SQL injection risk: LLM interacts via typed, parameter-validated Python tool calls.

---

## 9. Recent Changes & Current Working State

1. **System Health Verification**:
   - **PostgreSQL 18**: Verified running on port `5433` using `start_postgres.sh`.
   - **Automated Tests**: All **81 backend pytest tests passed (100%)** across 8 test modules.
   - **Linter**: Configured `frontend/eslint.config.js` with `typescript-eslint` and `eslint-plugin-react-hooks`. `npm run lint` passes with **0 errors**.
   - **Code Splitting**: Implemented `React.lazy()` and `<Suspense>` in `App.tsx` for `CodingAssessmentPage`, `CodingProblemPage`, and `TrainerAnalyticsPage`. The main bundle decreased from 526 kB to 452 kB (under Vite's 500 kB limit).
2. **Database State**:
   - Question banks (2,664 aptitude questions, 111 coding questions) and curriculum are preserved.
   - User accounts (13 users) are preserved.
   - Practice attempts, test attempts, code submissions, proctoring events, and chat sessions have been cleared to provide a pristine testing environment.
3. **Local LLM State**:
   - Ollama and `gemma4:12b-mlx` were verified working.
   - Ollama processes were terminated upon request to cool system thermals. The platform is designed to operate normally even when Ollama is offline (returning clean diagnostic data and fast intent responses).

---

## 10. Planned Features & Incomplete Roadmap (What Needs to be Built)

### 1. Dedicated Admin Portal (`frontend/src/pages/admin/`)
- **Current State:** The folder `frontend/src/pages/admin/` exists but is completely empty. `App.tsx` currently redirects `ADMIN` users to `/trainer/dashboard`.
- **Planned Work:**
  - Build `AdminDashboardPage.tsx` with platform-wide health metrics.
  - Build `UserManagementPage.tsx` to create, deactivate, and assign roles to users.
  - Build `InstitutionConfigPage.tsx` for college/department setup.
  - Build `GlobalQuestionBankPage.tsx` for question bank authoring and batch CSV import.

### 2. Alembic Migration Script Baseline
- **Current State:** `backend/alembic/versions/` is empty. Database schema is created via `Base.metadata.create_all`.
- **Planned Work:**
  - Run `alembic revision --autogenerate -m "Initial baseline"` to generate the initial migration file for CI/CD production pipelines.

### 3. Remote Judge0 Production Sandbox
- **Current State:** `backend/.env` has `your_judge0_api_key_here`. It currently uses the safe local subprocess execution fallback.
- **Planned Work:**
  - Configure self-hosted Docker Judge0 or valid RapidAPI key for isolated untrusted student code execution in production.

### 4. LLM Performance & Cloud Fallback
- **Current State:** `gemma4:12b-mlx` via local Ollama uses thinking tokens which can take 20-25s on full educational prompts.
- **Planned Work:**
  - Add an optional cloud LLM provider (e.g. Gemini API / Anthropic) in `backend/app/services/ai/provider.py` so users without high-end Apple Silicon or GPUs can toggle cloud inference.

---

## 11. Operational Runbook & Developer Commands

### 1. Start Database
```bash
# Start PostgreSQL cluster on port 5433
bash backend/scripts/start_postgres.sh

# Check Postgres status
/Library/PostgreSQL/18/bin/pg_isready -p 5433

# Connect via psql CLI
PGPASSWORD=password /Library/PostgreSQL/18/bin/psql -h localhost -p 5433 -U careerforge -d careerforge_db
```

### 2. Start Backend Server
```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --port 8000 --host 127.0.0.1 --reload
```
- Swagger API Docs: `http://127.0.0.1:8000/docs`
- Health Endpoint: `http://127.0.0.1:8000/health`

### 3. Start Frontend Development Server
```bash
cd frontend
npm install
npm run dev
```
- Local URL: `http://localhost:5173`

### 4. Run Automated Test Suite
```bash
cd backend
source venv/bin/activate
# Run all 81 tests
pytest
# Run specific module
pytest tests/test_step1.py -v
```

### 5. Run Frontend Linter & Build Verification
```bash
cd frontend
# Lint check
npm run lint
# Production build & TypeScript check
npm run build
```

### 6. Reset Database & Reseed Demo Data
```bash
cd backend
source venv/bin/activate
python seed.py
```
