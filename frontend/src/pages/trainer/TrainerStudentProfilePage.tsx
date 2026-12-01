import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Brain, Code2, Trophy, Flame,
  CheckCircle2, AlertTriangle, FileCode, TrendingUp
} from 'lucide-react';
import { api } from '@/services/api';
import type { TrainerStudentProfile } from '@/types';
import { Badge, LoadingSpinner, StatCard } from '@/components/shared';

export default function TrainerStudentProfilePage() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<TrainerStudentProfile | null>(null);
  const [readiness, setReadiness] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (studentId) {
      loadProfile(parseInt(studentId));
    }
  }, [studentId]);

  async function loadProfile(id: number) {
    setIsLoading(true);
    try {
      const [data, rd] = await Promise.all([
        api.getTrainerStudentProfile(id),
        api.getStudentReadiness(id).catch(() => null),
      ]);
      setProfile(data);
      if (rd?.prediction) {
        setReadiness(rd.prediction);
      }
    } catch (err) {
      console.error('Failed to load student analytics profile:', err);
    } finally {
      setIsLoading(false);
    }
  }

  if (isLoading || !profile) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const { student, weak_topics, strong_topics, coding_history } = profile;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={() => navigate('/trainer/analytics')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-secondary-text hover:text-primary transition-colors"
        >
          <ArrowLeft size={16} />
          Back to Analytics
        </button>
      </div>

      {/* Candidate Card */}
      <div className="bg-card p-6 rounded-xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-lg bg-accent-soft border border-accent/40 flex items-center justify-center text-accent font-bold text-lg shadow-sm">
            {student.full_name?.charAt(0) || 'S'}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-primary">{student.full_name}</h1>
            <p className="text-xs text-secondary-text mt-0.5">{student.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-secondary text-primary font-semibold border border-border flex items-center gap-1">
                <Flame size={12} className="text-amber-500" />
                {student.streak_days} Day Streak
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-secondary-text font-semibold">Placement Readiness</div>
            <div className="text-3xl font-black text-accent font-mono">
              {Math.round(student.total_score || 0)}%
            </div>
          </div>
        </div>
      </div>

      {/* Three Pillar KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <StatCard
          label="Overall Score"
          value={`${Math.round(student.total_score || 0)}`}
          icon={<Trophy size={18} className="text-accent" />}
          trend="Combined aptitude & coding"
          trendUp={true}
        />
        <StatCard
          label="Aptitude Mastery"
          value={`${Math.round(student.aptitude_score || 0)}%`}
          icon={<Brain size={18} className="text-accent" />}
          trend="Calibrated IRT Elo"
          trendUp={true}
        />
        <StatCard
          label="Coding Score"
          value={`${Math.round(student.coding_score || 0)}%`}
          icon={<Code2 size={18} className="text-emerald-600 dark:text-emerald-400" />}
          trend="Algorithmic pass rate"
          trendUp={true}
        />
      </div>

      {/* XGBoost Placement Readiness Intelligence Card */}
      {readiness && (
        <div className="bg-card p-6 rounded-xl border border-border space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-accent" />
                <h3 className="font-bold text-sm text-primary">
                  XGBoost Placement Readiness Assessment
                </h3>
              </div>
              <p className="text-xs text-secondary-text mt-0.5">
                Multi-dimensional tabular model evaluation across aptitude, coding velocity, and assessment history.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Badge
                variant={
                  readiness.readiness_category === 'PLACEMENT_READY'
                    ? 'success'
                    : readiness.readiness_category === 'DEVELOPING'
                    ? 'warning'
                    : 'error'
                }
              >
                {readiness.readiness_category?.replace(/_/g, ' ') || 'NEEDS IMPROVEMENT'}
              </Badge>
              <div className="text-xl font-bold font-mono text-accent">
                {Math.round(readiness.readiness_score || 0)}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border text-xs">
            <div className="space-y-1.5">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 size={13} /> Contributing Strengths:
              </span>
              {readiness.contributing_factors?.strengths?.map((s: string, idx: number) => (
                <div key={idx} className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[11px]">
                  • {s}
                </div>
              )) || <div className="text-muted-text text-[11px]">—</div>}
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                <AlertTriangle size={13} /> Recommended Focus Areas:
              </span>
              {readiness.contributing_factors?.areas_for_improvement?.map((imp: string, idx: number) => (
                <div key={idx} className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-[11px]">
                  • {imp}
                </div>
              )) || <div className="text-muted-text text-[11px]">—</div>}
            </div>
          </div>
        </div>
      )}

      {/* Strengths & Weaknesses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-card p-6 rounded-xl border border-border space-y-3 shadow-sm">
          <h3 className="font-bold text-sm text-primary flex items-center gap-2">
            <AlertTriangle size={16} className="text-red-500" />
            Critical Focus Areas (Weakest Topics)
          </h3>
          {weak_topics.length > 0 ? (
            <div className="space-y-2 text-xs">
              {weak_topics.map((t) => (
                <div key={t.topic_id} className="p-3 rounded-lg bg-secondary flex justify-between items-center border border-border">
                  <div>
                    <div className="font-semibold text-primary">{t.topic_name}</div>
                    <div className="text-secondary-text text-[11px]">{t.attempted} attempts • Elo {t.skill_rating}</div>
                  </div>
                  <strong className="text-red-600 dark:text-red-400 font-mono">{t.accuracy}%</strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-secondary-text">No weak topics recorded.</p>
          )}
        </div>

        <div className="bg-card p-6 rounded-xl border border-border space-y-3 shadow-sm">
          <h3 className="font-bold text-sm text-primary flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
            Demonstrated Strengths (Mastered Topics)
          </h3>
          {strong_topics.length > 0 ? (
            <div className="space-y-2 text-xs">
              {strong_topics.map((t) => (
                <div key={t.topic_id} className="p-3 rounded-lg bg-secondary flex justify-between items-center border border-border">
                  <div>
                    <div className="font-semibold text-primary">{t.topic_name}</div>
                    <div className="text-secondary-text text-[11px]">{t.attempted} attempts • Elo {t.skill_rating}</div>
                  </div>
                  <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{t.accuracy}%</strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-secondary-text">No strong topics recorded yet.</p>
          )}
        </div>
      </div>

      {/* Recent Coding Submissions */}
      <div className="bg-card rounded-xl border border-border overflow-hidden space-y-3 shadow-sm">
        <div className="p-4 bg-secondary/80 border-b border-border font-bold text-xs text-primary flex items-center gap-2">
          <FileCode size={16} className="text-accent" />
          Recent Code Submissions
        </div>
        <div className="overflow-x-auto">
          <table className="cf-table">
            <thead>
              <tr>
                <th>Problem</th>
                <th>Language</th>
                <th>Verdict</th>
                <th>Score</th>
                <th>Tests Passed</th>
                <th>Submitted At</th>
              </tr>
            </thead>
            <tbody>
              {coding_history.map((s) => (
                <tr key={s.submission_id}>
                  <td className="font-semibold text-primary">{s.question_title}</td>
                  <td className="uppercase font-mono text-secondary-text">{s.language}</td>
                  <td>
                    <Badge variant={s.verdict === 'ACCEPTED' ? 'success' : 'error'}>
                      {s.verdict.replace(/_/g, ' ')}
                    </Badge>
                  </td>
                  <td className="font-bold text-primary">{s.score}</td>
                  <td className="text-secondary-text">
                    {s.passed_tests} / {s.total_tests}
                  </td>
                  <td className="text-secondary-text">
                    {new Date(s.submitted_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
