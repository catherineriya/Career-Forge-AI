import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/services/api';
import type { StudentDashboard, AdaptiveInsights } from '@/types';
import {
  StatCard,
  LoadingSpinner,
  ErrorState,
  Badge,
} from '@/components/shared';
import {
  Trophy,
  Flame,
  Brain,
  Code2,
  BookOpen,
  ArrowRight,
  AlertCircle,
  PlayCircle,
  CheckCircle2,
  Compass,
  FileCode,
  Target,
  Sparkles,
} from 'lucide-react';

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<StudentDashboard | null>(null);
  const [insights, setInsights] = useState<AdaptiveInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, insRes] = await Promise.all([
        api.getStudentDashboard(),
        api.getAdaptiveInsights().catch(() => null),
      ]);
      setData(dashRes);
      setInsights(insRes);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  if (loading) return <LoadingSpinner size="lg" className="h-[60vh]" />;
  if (error) return <ErrorState message={error} onRetry={fetchDashboard} />;

  const student = data?.student;
  const recentTests = data?.recent_tests || [];
  const weakTopics = (data?.weak_topics && data.weak_topics.length > 0)
    ? data.weak_topics
    : (insights?.weak_topics || []);

  const readinessScore = Math.min(100, Math.round(student?.total_score || 0));

  return (
    <div className="space-y-6">
      {/* 1. Header Command Area */}
      <div className="bg-card border border-border rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-card transition-colors">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-secondary border border-border text-foreground-secondary text-xs font-medium mb-2.5">
            <Flame size={13} className="text-warning fill-warning" />
            <span>{student?.streak_days || 1} Day Streak</span>
            <span className="text-muted-foreground/60">•</span>
            <span className="text-primary font-medium">Academic Session Active</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            {getGreeting()}, {user?.full_name?.split(' ')[0] || 'Candidate'}
          </h1>
          <p className="text-foreground-secondary mt-1 text-xs sm:text-sm max-w-xl leading-relaxed">
            Monitor your placement readiness indicators, strengthen weak topics with adaptive practice, and benchmark your scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/student/coach"
            className="btn-secondary flex items-center gap-1.5"
          >
            <Sparkles size={14} className="text-primary" />
            <span>AI Coach</span>
          </Link>
          <Link
            to="/student/learn"
            className="btn-secondary flex items-center gap-1.5"
          >
            <BookOpen size={14} />
            <span>Learning Hub</span>
          </Link>
          <Link
            to="/student/practice"
            className="btn-primary flex items-center gap-1.5"
          >
            <Brain size={14} />
            <span>Start Practice</span>
          </Link>
          <Link
            to="/student/tests"
            className="btn-secondary flex items-center gap-1.5"
          >
            <PlayCircle size={14} />
            <span>Assessments</span>
          </Link>
        </div>
      </div>

      {/* 2. Core Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        <StatCard
          label="Placement Readiness"
          value={`${readinessScore}%`}
          icon={<Target size={16} />}
          trend="Calibrated projection"
          trendUp={readinessScore >= 60}
        />
        <StatCard
          label="Aptitude Mastery"
          value={`${Math.round(student?.aptitude_score || 0)}%`}
          icon={<Brain size={16} />}
          trend="Quant & Logical"
          trendUp={true}
        />
        <StatCard
          label="Verbal Mastery"
          value={`${Math.round(student?.verbal_score || 0)}%`}
          icon={<BookOpen size={16} />}
          trend="8 Verbal Sections"
          trendUp={true}
        />
        <StatCard
          label="Coding Score"
          value={`${Math.round(student?.coding_score || 0)}%`}
          icon={<Code2 size={16} />}
          trend="Algorithms & DS"
          trendUp={true}
        />
        <StatCard
          label="Practice Sets"
          value={data?.practice_count || 0}
          icon={<Trophy size={16} />}
          trend={`${data?.tests_taken || 0} Assessed Tests`}
          trendUp={true}
        />
      </div>

      {/* 3. Recommended Next Steps */}
      <div className="bg-card border border-border rounded-xl p-5 sm:p-6 shadow-card transition-colors">
        <div className="flex items-center justify-between pb-3.5 border-b border-border mb-4">
          <div className="flex items-center gap-2">
            <Compass size={16} className="text-primary" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Recommended Next Steps
            </h2>
          </div>
          <span className="text-[11px] text-foreground-secondary hidden sm:inline font-normal">
            Prioritized actions based on recent performance
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Priority 1: Weak Topic Drill */}
          <div className="p-4 rounded-lg bg-background-secondary border border-border flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <Badge variant="warning">Priority Focus</Badge>
                <span className="text-[11px] text-foreground-secondary">Aptitude</span>
              </div>
              <h3 className="text-xs font-semibold text-foreground">
                {weakTopics.length > 0 ? weakTopics[0].topic_name : 'Quantitative Foundations'}
              </h3>
              <p className="text-xs text-foreground-secondary mt-1 leading-relaxed">
                {weakTopics.length > 0
                  ? `Accuracy at ${weakTopics[0].accuracy ?? 0}%. Complete an adaptive 10-question set to improve rating.`
                  : 'Maintain your current skill rating with a focused practice set.'}
              </p>
            </div>
            <div className="mt-3.5 pt-3 border-t border-border">
              <button
                onClick={() => navigate(weakTopics.length > 0 ? `/student/practice?topic_id=${weakTopics[0].topic_id}` : '/student/practice')}
                className="btn-primary w-full justify-center"
              >
                <span>Practice Topic</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Priority 2: Coding Practice */}
          <div className="p-4 rounded-lg bg-background-secondary border border-border flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <Badge variant="success">Algorithm Drill</Badge>
                <span className="text-[11px] text-foreground-secondary">Technical</span>
              </div>
              <h3 className="text-xs font-semibold text-foreground">Data Structures & Logic</h3>
              <p className="text-xs text-foreground-secondary mt-1 leading-relaxed">
                Solve algorithmic interview challenges in Python, Java, or C++ with automated test cases.
              </p>
            </div>
            <div className="mt-3.5 pt-3 border-t border-border">
              <Link
                to="/student/coding"
                className="btn-secondary w-full justify-center"
              >
                <FileCode size={13} />
                <span>Open Coding Arena</span>
              </Link>
            </div>
          </div>

          {/* Priority 3: Timed Mock Assessment */}
          <div className="p-4 rounded-lg bg-background-secondary border border-border flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <Badge variant="primary">Assessment</Badge>
                <span className="text-[11px] text-foreground-secondary">Evaluation</span>
              </div>
              <h3 className="text-xs font-semibold text-foreground">Timed Mock Exam</h3>
              <p className="text-xs text-foreground-secondary mt-1 leading-relaxed">
                Simulated examination with server-side scoring, section timers, and telemetry integrity.
              </p>
            </div>
            <div className="mt-3.5 pt-3 border-t border-border">
              <Link
                to="/student/tests"
                className="btn-secondary w-full justify-center"
              >
                <PlayCircle size={13} />
                <span>View Mock Tests</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Two-Column Layout: Focus Areas & Recent Tests */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        {/* Left Column: Focus Areas */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-card border border-border rounded-xl p-5 shadow-card transition-colors">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-3.5">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                  <AlertCircle size={14} className="text-warning" />
                  <span>Focus Areas</span>
                </h2>
                <p className="text-[11px] text-foreground-secondary mt-0.5">Topics requiring targeted review</p>
              </div>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-secondary text-foreground-secondary border border-border">
                &lt; 50% Acc
              </span>
            </div>

            {weakTopics.length === 0 ? (
              <div className="text-center py-6">
                <CheckCircle2 size={28} className="text-success mx-auto mb-2" />
                <p className="text-xs font-medium text-foreground">No Critical Weak Areas</p>
                <p className="text-[11px] text-foreground-secondary mt-0.5">All practiced topics meet current benchmark standards.</p>
                <Link
                  to="/student/learn"
                  className="mt-2.5 inline-flex items-center gap-1 text-xs text-primary hover:underline font-medium"
                >
                  Explore curriculum <ArrowRight size={12} />
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {weakTopics.slice(0, 4).map((topic) => {
                  const acc = topic.accuracy ?? 0;
                  const isSevere = acc < 35;
                  return (
                    <div
                      key={topic.topic_id}
                      className="p-3 rounded-lg bg-background-secondary border border-border"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-foreground truncate">{topic.topic_name}</span>
                            {topic.category_label && (
                              <span className="text-[9px] font-medium px-1 py-0.2 rounded bg-card text-foreground-secondary border border-border">
                                {topic.category_label}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-foreground-secondary mt-1">
                            <span className={isSevere ? 'text-destructive font-medium' : 'text-warning font-medium'}>
                              {acc}% accuracy
                            </span>
                            {topic.questions_attempted !== undefined && topic.questions_attempted > 0 && (
                              <>
                                <span>•</span>
                                <span>{topic.questions_correct ?? 0}/{topic.questions_attempted} correct</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => navigate(`/student/coach?prompt=How can I improve my performance in ${encodeURIComponent(topic.topic_name)}?`)}
                            className="btn-outline px-2 py-0.5 text-[10px] flex items-center gap-1"
                            title="Ask AI Coach how to improve in this topic"
                          >
                            <Sparkles size={10} className="text-primary" />
                            <span>Ask Coach</span>
                          </button>
                          <button
                            onClick={() => navigate(`/student/practice?topic_id=${topic.topic_id}`)}
                            className="btn-secondary px-2 py-0.5 text-[10px]"
                          >
                            Practice
                          </button>
                        </div>
                      </div>

                      {/* Accuracy bar */}
                      <div className="w-full bg-border rounded-full h-1 mt-2.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isSevere ? 'bg-destructive' : 'bg-warning'}`}
                          style={{ width: `${Math.min(100, Math.max(8, acc))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Adaptive Study Tips */}
          {insights && insights.tips && insights.tips.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-4 shadow-card transition-colors">
              <div className="flex items-center justify-between pb-2.5 border-b border-border mb-2.5">
                <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={13} className="text-primary" />
                  <span>Adaptive Study Guidance</span>
                </h3>
                <span className="text-[10px] text-muted-foreground">IRT Model</span>
              </div>
              <div className="space-y-2">
                {insights.tips.slice(0, 3).map((tip, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-background-secondary border border-border text-xs">
                    <div className="font-medium text-foreground flex items-center gap-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full ${tip.type === 'WARNING' ? 'bg-warning' : 'bg-primary'}`} />
                      <span>{tip.title}</span>
                    </div>
                    <div className="text-foreground-secondary text-[11px] mt-0.5 pl-3 leading-relaxed">{tip.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Recent Assessments */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-card border border-border rounded-xl p-5 sm:p-6 shadow-card transition-colors">
            <div className="flex items-center justify-between pb-3.5 border-b border-border mb-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Recent Assessments
                </h2>
                <p className="text-xs text-foreground-secondary mt-0.5">Scored performance logs and benchmark reports</p>
              </div>
              <Link
                to="/student/tests"
                className="text-xs text-primary hover:underline font-medium flex items-center gap-1"
              >
                <span>All Tests</span>
                <ArrowRight size={12} />
              </Link>
            </div>

            {recentTests.length === 0 ? (
              <div className="text-center py-10 border border-dashed border-border rounded-lg">
                <PlayCircle size={32} className="text-muted-foreground/60 mx-auto mb-2" />
                <h3 className="text-xs font-semibold text-foreground">No Assessment History</h3>
                <p className="text-xs text-foreground-secondary mt-0.5 max-w-sm mx-auto">
                  Take a proctored mock assessment to benchmark your placement readiness score.
                </p>
                <Link
                  to="/student/tests"
                  className="btn-primary mt-3 inline-flex items-center gap-1.5"
                >
                  Start Assessment
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {recentTests.map((t) => {
                  const pct = Math.round(t.percentage || 0);
                  const isPass = pct >= 60;
                  return (
                    <div
                      key={t.attempt_id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-md flex items-center justify-center font-bold text-xs shrink-0 border ${
                            isPass
                              ? 'bg-success-soft border-success/40 text-success'
                              : 'bg-destructive-soft border-destructive/40 text-destructive'
                          }`}
                        >
                          {pct}%
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-xs text-foreground truncate">{t.test_title}</div>
                          <div className="text-[11px] text-foreground-secondary mt-0.5 flex items-center gap-2">
                            <span>Score: {t.score} pts</span>
                            <span>•</span>
                            <span>{t.submitted_at ? new Date(t.submitted_at).toLocaleDateString() : 'Recent'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={isPass ? 'success' : 'error'}>
                          {isPass ? 'PASSED' : 'RETRY'}
                        </Badge>
                        <Link
                          to={`/student/tests/results/${t.attempt_id}`}
                          className="btn-outline px-2.5 py-1 text-xs"
                        >
                          Scorecard
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
