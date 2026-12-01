import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '@/services/api';
import { LoadingSpinner, ErrorState, Badge } from '@/components/shared';
import {
  Trophy,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Award,
  Code2,
  FileCode,
  Check,
  Copy,
  AlertTriangle,
  HelpCircle,
  Sparkles,
} from 'lucide-react';

interface ReviewQuestion {
  question_id: number;
  title?: string;
  text: string;
  points: number;
  difficulty?: string;
  selected_option_id?: number | null;
  correct_option_id?: number | null;
  is_correct: boolean;
  marks_awarded: number;
  verdict?: string;
  language?: string | null;
  source_code?: string | null;
  test_cases_passed?: number;
  test_cases_total?: number;
  constraints?: string | null;
  explanation?: string | null;
  options: Array<{ id: number; text: string }>;
}

interface TestReviewData {
  attempt_id: number;
  test_id: number;
  test_title: string;
  test_type: string;
  status: string;
  score: number;
  max_score: number;
  percentage: number;
  passed: boolean | null;
  passing_marks: number | null;
  started_at: string;
  submitted_at: string;
  total_questions: number;
  correct_answers: number;
  questions: ReviewQuestion[];
}

export default function TestResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<TestReviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    if (attemptId) {
      fetchReview(parseInt(attemptId));
    }
  }, [attemptId]);

  const fetchReview = async (id: number) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getTestAttemptReview(id);
      setData(res);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Failed to load test results');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = (id: number, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (loading) return <LoadingSpinner size="lg" className="h-[70vh]" />;
  if (error) return <ErrorState message={error} onRetry={() => attemptId && fetchReview(parseInt(attemptId))} />;
  if (!data) return <ErrorState message="Scorecard not found." />;

  const isCoding = data.test_type === 'CODING';
  const pct = Math.round(data.percentage || 0);
  const isPassed = data.passed ?? (pct >= 60);

  const getVerdictBadge = (verdict?: string) => {
    switch (verdict) {
      case 'ACCEPTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 size={13} /> Accepted
          </span>
        );
      case 'WRONG_ANSWER':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-500/30">
            <XCircle size={13} /> Wrong Answer
          </span>
        );
      case 'TIME_LIMIT_EXCEEDED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-500/30">
            <Clock size={13} /> Time Limit Exceeded
          </span>
        );
      case 'COMPILATION_ERROR':
      case 'RUNTIME_ERROR':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-500/30">
            <AlertTriangle size={13} /> {verdict === 'COMPILATION_ERROR' ? 'Compilation Error' : 'Runtime Error'}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-secondary text-secondary-text border border-border">
            <HelpCircle size={13} /> Not Attempted
          </span>
        );
    }
  };

  const getDifficultyBadge = (difficulty?: string) => {
    const diff = (difficulty || 'MEDIUM').toUpperCase();
    if (diff === 'EASY') {
      return <Badge variant="success">EASY</Badge>;
    }
    if (diff === 'HARD') {
      return <Badge variant="error">HARD</Badge>;
    }
    return <Badge variant="warning">MEDIUM</Badge>;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-2">
      {/* Scorecard Hero Banner */}
      <div
        className={`p-6 sm:p-8 rounded-xl border bg-card text-center space-y-5 shadow-sm ${
          isPassed ? 'border-emerald-500/40' : 'border-border'
        }`}
      >
        <div
          className={`w-14 h-14 rounded-xl mx-auto flex items-center justify-center border ${
            isPassed
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
              : 'bg-secondary border-border text-secondary-text'
          }`}
        >
          {isPassed ? <Trophy size={28} /> : <Award size={28} />}
        </div>

        <div>
          <Badge variant={isPassed ? 'success' : 'error'}>
            {isPassed ? 'ASSESSMENT PASSED' : 'BENCHMARK NOT MET'}
          </Badge>
          <h1 className="text-xl sm:text-2xl font-bold text-primary mt-2">{data.test_title}</h1>
          <p className="text-xs text-secondary-text mt-0.5">
            Submitted on {new Date(data.submitted_at).toLocaleString()}
          </p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto">
          <div className="bg-secondary p-3.5 rounded-lg border border-border">
            <div className="text-[10px] text-muted-text uppercase font-semibold">Score</div>
            <div className="text-xl font-bold text-primary mt-0.5">
              {Number(data.score).toFixed(1)} <span className="text-xs text-secondary-text">/ {data.max_score}</span>
            </div>
          </div>

          <div className="bg-secondary p-3.5 rounded-lg border border-border">
            <div className="text-[10px] text-muted-text uppercase font-semibold">Percentage</div>
            <div className={`text-xl font-bold mt-0.5 ${isPassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {pct}%
            </div>
          </div>

          <div className="bg-secondary p-3.5 rounded-lg border border-border">
            <div className="text-[10px] text-muted-text uppercase font-semibold">Accuracy</div>
            <div className="text-xl font-bold text-accent mt-0.5">
              {data.total_questions > 0
                ? Math.round((data.correct_answers / data.total_questions) * 100)
                : 0}
              %
            </div>
          </div>

          <div className="bg-secondary p-3.5 rounded-lg border border-border">
            <div className="text-[10px] text-muted-text uppercase font-semibold">
              {isCoding ? 'Solved' : 'Correct'}
            </div>
            <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {data.correct_answers} / {data.total_questions}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            to="/student/dashboard"
            className="px-4 py-2 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-xs font-semibold text-primary transition-colors"
          >
            Back to Dashboard
          </Link>
          <Link
            to="/student/tests"
            className="px-4 py-2 rounded-lg bg-accent hover:bg-accent/90 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
          >
            Explore More Tests <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Question Detailed Review */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <h2 className="text-sm font-bold text-primary uppercase tracking-wider">
            {isCoding ? 'Coding Problem Review' : 'Question Breakdown'}
          </h2>
          <span className="text-xs text-secondary-text">
            {data.correct_answers} {isCoding ? 'solved' : 'correct'} of {data.total_questions} problems
          </span>
        </div>

        <div className="space-y-4">
          {data.questions.map((q, idx) => {
            if (isCoding) {
              return (
                <div
                  key={q.question_id}
                  className="bg-card border border-border rounded-xl p-5 space-y-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded bg-secondary border border-border flex items-center justify-center text-xs font-mono font-bold text-primary">
                        {idx + 1}
                      </span>
                      <h3 className="text-sm font-bold text-primary">
                        {q.title || `Problem ${idx + 1}`}
                      </h3>
                      {getDifficultyBadge(q.difficulty)}
                    </div>

                    <div className="flex items-center gap-2.5">
                      {getVerdictBadge(q.verdict)}
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-secondary border border-border text-primary">
                        {Number(q.marks_awarded || 0).toFixed(1)} / {Number(q.points || 5).toFixed(1)} pts
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold text-muted-text uppercase tracking-wider">
                      Problem Description
                    </div>
                    <p className="text-xs sm:text-sm text-primary whitespace-pre-wrap leading-relaxed">
                      {q.text}
                    </p>
                  </div>

                  {q.constraints && (
                    <div className="p-2.5 rounded-lg bg-secondary border border-border text-xs">
                      <div className="text-[10px] font-semibold text-muted-text uppercase">Constraints</div>
                      <p className="text-xs font-mono text-secondary-text mt-0.5">{q.constraints}</p>
                    </div>
                  )}

                  {q.verdict !== 'NOT_ATTEMPTED' && (
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-secondary border border-border text-xs">
                      <span className="text-secondary-text">
                        Test Cases Evaluation:{' '}
                        <strong className="text-primary">
                          {q.test_cases_passed || 0} / {q.test_cases_total || 0} passed
                        </strong>
                      </span>
                      <div className="w-32 h-1.5 rounded-full bg-border overflow-hidden">
                        <div
                          className={`h-full rounded-full ${q.is_correct ? 'bg-emerald-500' : 'bg-red-500'}`}
                          style={{
                            width: `${
                              q.test_cases_total
                                ? Math.min(100, Math.round(((q.test_cases_passed || 0) / q.test_cases_total) * 100))
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary-text">
                        <Code2 size={13} className="text-accent" />
                        <span>Submitted Solution</span>
                        {q.language && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-secondary text-primary font-mono border border-border">
                            {q.language}
                          </span>
                        )}
                      </div>

                      {q.source_code && (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(q.question_id, q.source_code || '')}
                          className="text-[11px] text-secondary-text hover:text-primary flex items-center gap-1 px-2 py-0.5 rounded bg-secondary border border-border transition-colors"
                        >
                          {copiedId === q.question_id ? (
                            <>
                              <Check size={12} className="text-emerald-500" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy size={12} /> Copy
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {q.source_code ? (
                      <pre className="p-3.5 rounded-lg bg-secondary/80 border border-border text-xs font-mono text-primary overflow-x-auto leading-relaxed max-h-72">
                        <code>{q.source_code}</code>
                      </pre>
                    ) : (
                      <div className="p-3 rounded-lg bg-secondary/40 border border-dashed border-border text-xs text-muted-text flex items-center gap-2">
                        <FileCode size={15} />
                        No code was submitted for this problem.
                      </div>
                    )}
                  </div>

                  {q.explanation && (
                    <div className="p-3 rounded-lg bg-secondary/60 border border-border text-xs space-y-1">
                      <div className="font-semibold text-accent flex items-center gap-1">
                        <Sparkles size={13} /> Explanation
                      </div>
                      <p className="text-primary leading-relaxed">{q.explanation}</p>
                    </div>
                  )}
                </div>
              );
            }

            // Aptitude MCQ Review
            return (
              <div
                key={q.question_id}
                className="bg-card border border-border rounded-xl p-5 space-y-3.5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-secondary border border-border flex items-center justify-center text-xs font-mono font-bold text-secondary-text">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-medium text-secondary-text">
                      Worth {q.points} {q.points === 1 ? 'mark' : 'marks'}
                    </span>
                  </div>

                  <div>
                    {q.is_correct ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 size={14} /> Correct (+{q.marks_awarded})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                        <XCircle size={14} /> Incorrect (0)
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm font-semibold text-primary leading-relaxed">{q.text}</p>

                <div className="space-y-1.5 pt-1">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = q.selected_option_id === opt.id;
                    const isCorrect = q.correct_option_id === opt.id;
                    const letter = String.fromCharCode(65 + optIdx);

                    let style = 'bg-secondary/40 border-border text-secondary-text';
                    if (isCorrect) {
                      style = 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/80 text-emerald-900 dark:text-emerald-200 font-semibold ring-1 ring-emerald-500/30';
                    } else if (isSelected && !q.is_correct) {
                      style = 'bg-red-50 dark:bg-red-950/40 border-red-500/80 text-red-900 dark:text-red-200 font-semibold ring-1 ring-red-500/30';
                    }

                    return (
                      <div
                        key={opt.id}
                        className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2.5 ${style}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-5 h-5 rounded flex items-center justify-center font-mono font-bold text-[10px] bg-secondary text-primary border border-border">
                            {letter}
                          </span>
                          <span>{opt.text}</span>
                        </div>

                        {isCorrect && (
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 size={12} /> Correct
                          </span>
                        )}
                        {isSelected && !isCorrect && (
                          <span className="text-[11px] font-semibold text-red-600 dark:text-red-400 flex items-center gap-1">
                            <XCircle size={12} /> Your Choice
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="p-3 rounded-lg bg-secondary/60 border border-border text-xs text-secondary-text leading-relaxed">
                    <strong className="text-primary">Explanation: </strong>
                    {q.explanation}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <button
                    onClick={() =>
                      navigate(
                        `/student/coach?questionId=${q.question_id}&attemptId=${data.attempt_id}&prompt=${encodeURIComponent(
                          q.is_correct
                            ? `Can you explain the key concepts and edge cases behind this question?`
                            : `Why was my answer wrong on this question? Please explain the mistake and correct logic.`
                        )}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent-soft hover:bg-accent/20 text-accent border border-accent/30 text-xs font-medium transition-colors"
                  >
                    <Sparkles size={13} className="text-accent" />
                    <span>
                      {q.is_correct
                        ? 'Deepen Concept with AI Coach'
                        : 'Ask AI Coach: Why is my answer wrong?'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
