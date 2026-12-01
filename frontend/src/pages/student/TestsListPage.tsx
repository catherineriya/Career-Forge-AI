import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import type { Test, TestHistoryItem } from '@/types';
import { PageHeader, LoadingSpinner, ErrorState, Badge } from '@/components/shared';
import {
  FileText,
  Clock,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';

export default function TestsListPage() {
  const navigate = useNavigate();
  const [tests, setTests] = useState<Test[]>([]);
  const [history, setHistory] = useState<TestHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchTestsAndHistory();
  }, []);

  const fetchTestsAndHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const [testsData, historyData] = await Promise.all([
        api.getAvailableTests(),
        api.getTestHistory(),
      ]);
      setTests(testsData);
      setHistory(historyData);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Failed to load test catalog');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner size="lg" className="h-[60vh]" />;
  if (error) return <ErrorState message={error} onRetry={fetchTestsAndHistory} />;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Placement Assessment Tests"
        subtitle="Timed aptitude and coding evaluation tests with proctoring enforcement and detailed scorecards."
      />

      {/* Available Tests Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <h2 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
            <FileText size={16} className="text-accent" />
            Scheduled Assessments ({tests.length})
          </h2>
          <span className="text-xs text-secondary-text">Official Evaluation</span>
        </div>

        {tests.length === 0 ? (
          <div className="text-center py-12 bg-card border border-dashed border-border rounded-xl">
            <AlertCircle size={32} className="text-muted-text mx-auto mb-2" />
            <p className="text-xs font-medium text-secondary-text">No assessments scheduled at this time.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tests.map((test) => (
              <div
                key={test.id}
                className="bg-card border border-border rounded-xl p-5 hover:border-accent/50 transition-colors flex flex-col justify-between shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <Badge variant={test.test_type === 'APTITUDE' ? 'info' : 'success'}>
                      {test.test_type}
                    </Badge>
                    <span className="text-xs font-semibold text-secondary-text flex items-center gap-1.5">
                      <Clock size={13} /> {test.duration_minutes} Mins
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-primary">{test.title}</h3>
                  <p className="text-xs text-secondary-text mt-1 line-clamp-2 leading-relaxed">
                    {test.description || 'Standard placement evaluation covering quantitative, logical, or programming skill sets.'}
                  </p>

                  <div className="grid grid-cols-3 gap-2 mt-4 p-3 rounded-lg bg-secondary border border-border text-center">
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-text">Questions</div>
                      <div className="text-xs font-bold text-primary mt-0.5">{test.question_count || 0}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-text">Total Marks</div>
                      <div className="text-xs font-bold text-primary mt-0.5">{test.total_marks}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-muted-text">Passing</div>
                      <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{test.passing_marks}</div>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3.5 border-t border-border flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                    <ShieldAlert size={13} /> Proctoring Monitored
                  </div>

                  <button
                    onClick={() => {
                      if (test.test_type === 'CODING') {
                        navigate(`/student/coding/assessments/${test.id}`);
                      } else {
                        navigate(`/student/tests/session/${test.id}`);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-accent hover:bg-accent/90 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    <PlayCircle size={14} />
                    Start Assessment
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completed History Section */}
      <div className="space-y-4 pt-4 border-t border-border">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <h2 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
            Completed Assessment History ({history.length})
          </h2>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-8 text-xs text-secondary-text">
            No completed tests yet. Completed scorecards will be archived here.
          </div>
        ) : (
          <div className="space-y-2.5">
            {history.map((h) => {
              const pct = Math.round(h.percentage || 0);
              const isPass = pct >= 60;
              return (
                <div
                  key={h.attempt_id}
                  className="p-4 rounded-xl bg-card border border-border flex items-center justify-between gap-4 shadow-sm"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 border ${
                        isPass
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                          : 'bg-red-50 dark:bg-red-950/40 border-red-500/30 text-red-700 dark:text-red-400'
                      }`}
                    >
                      {pct}%
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-xs text-primary truncate">{h.test_title}</div>
                      <div className="text-[11px] text-secondary-text mt-0.5 flex items-center gap-2">
                        <span>Score: {h.score} pts</span>
                        <span>•</span>
                        <span>{h.submitted_at ? new Date(h.submitted_at).toLocaleDateString() : 'Recent'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={isPass ? 'success' : 'error'}>
                      {isPass ? 'PASSED' : 'FAILED'}
                    </Badge>
                    <button
                      onClick={() => navigate(`/student/tests/results/${h.attempt_id}`)}
                      className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 text-primary border border-border text-xs font-medium transition-colors"
                    >
                      View Scorecard
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
