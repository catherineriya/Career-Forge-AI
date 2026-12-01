import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3, Users, Brain, Code2, AlertTriangle, ShieldAlert,
  Sparkles, CheckCircle2, Eye, RefreshCw, TrendingUp
} from 'lucide-react';
import { api } from '@/services/api';
import type {
  TrainerAnalyticsOverview, StudentClusterResult, PlagiarismReport, AnomalyReport, MalpracticeReport,
  BatchReadinessReport,
} from '@/types';
import { Badge, LoadingSpinner, StatCard } from '@/components/shared';

export default function TrainerAnalyticsPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<TrainerAnalyticsOverview | null>(null);
  const [clustering, setClustering] = useState<StudentClusterResult | null>(null);
  const [codingAnalytics, setCodingAnalytics] = useState<any>(null);
  const [topicAnalytics, setTopicAnalytics] = useState<any>(null);
  const [plagiarism, setPlagiarism] = useState<PlagiarismReport | null>(null);
  const [malpractice, setMalpractice] = useState<MalpracticeReport | null>(null);
  const [anomalies, setAnomalies] = useState<AnomalyReport | null>(null);
  const [readiness, setReadiness] = useState<BatchReadinessReport | null>(null);
  const [retraining, setRetraining] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'clusters' | 'topics' | 'coding' | 'malpractice' | 'plagiarism' | 'anomalies' | 'readiness'>('clusters');

  useEffect(() => {
    loadAllAnalytics();
  }, []);

  async function loadAllAnalytics() {
    setIsLoading(true);
    try {
      const [ov, cl, cd, tp, pl, rd] = await Promise.all([
        api.getTrainerAnalyticsOverview().catch(() => null),
        api.getTrainerClustering().catch(() => null),
        api.getTrainerCodingAnalytics().catch(() => null),
        api.getTrainerTopicsAnalytics().catch(() => null),
        api.getTrainerPlagiarismReport().catch(() => null),
        api.getBatchReadiness().catch(() => null),
      ]);
      setOverview(ov);
      setClustering(cl);
      setCodingAnalytics(cd);
      setTopicAnalytics(tp);
      setPlagiarism(pl);
      setReadiness(rd);

      try {
        const tests = await api.getTrainerTests();
        if (tests && tests.length > 0) {
          const firstTestId = tests[0].id;
          const [mp, an] = await Promise.all([
            api.getTrainerMalpracticeReport(firstTestId).catch(() => null),
            api.getTrainerAnomaliesReport(firstTestId).catch(() => null),
          ]);
          setMalpractice(mp);
          setAnomalies(an);
        }
      } catch (err) {
        console.error('Failed to load test analytics:', err);
      }
    } catch (err) {
      console.error('Failed to load trainer analytics:', err);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRetrainReadiness() {
    setRetraining(true);
    try {
      await api.retrainReadinessModel();
      const updated = await api.getBatchReadiness().catch(() => null);
      setReadiness(updated);
    } catch (e) {
      console.error('Failed to retrain model:', e);
    } finally {
      setRetraining(false);
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Top Banner */}
      <div className="bg-card border border-border rounded-xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-secondary border border-border text-secondary-text text-xs font-medium mb-3">
            <Sparkles size={14} className="text-accent" />
            <span>Trainer Intelligence Hub • Machine Learning & Analytics</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
            Cohort Analytics Engine
          </h1>
          <p className="text-secondary-text mt-1.5 text-xs sm:text-sm max-w-xl leading-relaxed">
            Real-time multi-dimensional assessment metrics, K-Means student grouping, code similarity detection, and automated malpractice risk monitoring.
          </p>
        </div>

        <button
          onClick={loadAllAnalytics}
          className="px-3.5 py-2 rounded-lg bg-secondary hover:bg-secondary/80 border border-border text-primary font-medium text-xs transition-colors flex items-center gap-2 self-start md:self-auto shadow-sm"
        >
          <RefreshCw size={14} />
          Refresh Analytics
        </button>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Cohort Size"
          value={`${overview?.student_count || 0}`}
          icon={<Users size={18} className="text-accent" />}
          trend="Enrolled candidates"
          trendUp={true}
        />
        <StatCard
          label="Avg Aptitude"
          value={`${overview?.avg_aptitude_score || 0}%`}
          icon={<Brain size={18} className="text-accent" />}
          trend="Mastery index"
          trendUp={true}
        />
        <StatCard
          label="Avg Coding"
          value={`${overview?.avg_coding_score || 0}%`}
          icon={<Code2 size={18} className="text-emerald-600 dark:text-emerald-400" />}
          trend="Test case pass rate"
          trendUp={true}
        />
        <StatCard
          label="Avg Test Score"
          value={`${overview?.avg_test_score || 0}%`}
          icon={<BarChart3 size={18} className="text-amber-600 dark:text-amber-400" />}
          trend="Graded assessments"
          trendUp={true}
        />
        <StatCard
          label="At-Risk Students"
          value={`${overview?.at_risk_count || 0}`}
          icon={<AlertTriangle size={18} className="text-red-500" />}
          trend="Requires intervention"
          trendUp={false}
        />
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2 overflow-x-auto text-xs font-semibold">
        {[
          { key: 'clusters', label: 'K-Means Grouping', icon: Users },
          { key: 'readiness', label: 'Placement Readiness (XGBoost)', icon: TrendingUp },
          { key: 'topics', label: 'Topic Mastery', icon: Brain },
          { key: 'coding', label: 'Coding Analytics', icon: Code2 },
          { key: 'malpractice', label: 'Malpractice Reports', icon: ShieldAlert },
          { key: 'plagiarism', label: 'Plagiarism Review', icon: Sparkles },
          { key: 'anomalies', label: 'Behavioral Anomalies', icon: AlertTriangle },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shrink-0 border ${
                isActive
                  ? 'bg-accent text-white border-accent shadow-sm'
                  : 'bg-card text-secondary-text hover:text-primary hover:bg-secondary border-border'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT: K-Means Student Grouping */}
      {activeTab === 'clusters' && (
        <div className="space-y-6">
          {clustering?.status === 'INSUFFICIENT_DATA' ? (
            <div className="bg-card p-8 rounded-xl border border-border text-center shadow-sm">
              <Users size={36} className="text-muted-text mx-auto mb-2" />
              <h3 className="font-bold text-sm text-primary">Insufficient Data for Clustering</h3>
              <p className="text-xs text-secondary-text max-w-md mx-auto mt-1">
                {clustering.message || 'K-Means clustering requires at least 3 students with performance history.'}
              </p>
            </div>
          ) : (
            <>
              {/* Cluster Summaries */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {clustering?.clusters.map((c) => (
                  <div
                    key={c.cluster_id}
                    className="bg-card p-5 rounded-xl border border-border space-y-3 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-primary">{c.label}</span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-secondary border border-border text-secondary-text">
                        {c.student_count} Students
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-secondary-text pt-2 border-t border-border">
                      <div className="flex justify-between">
                        <span>Avg Aptitude:</span>
                        <strong className="text-primary">{c.avg_aptitude}%</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Avg Coding:</span>
                        <strong className="text-primary">{c.avg_coding}%</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Avg Assessment:</span>
                        <strong className="text-primary">{c.avg_test_score}%</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Avg Streak:</span>
                        <strong className="text-primary">{c.avg_streak} days</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Student Assignments Table */}
              <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
                <div className="p-4 bg-secondary/70 border-b border-border font-bold text-xs text-primary">
                  Individual Student Performance Groupings
                </div>
                <div className="overflow-x-auto">
                  <table className="cf-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Assigned Cluster</th>
                        <th>Aptitude Score</th>
                        <th>Coding Score</th>
                        <th>Avg Assessment</th>
                        <th className="text-right">Profile</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clustering?.students.map((st) => (
                        <tr key={st.student_id}>
                          <td className="font-semibold text-primary">
                            {st.full_name}
                            <div className="text-[11px] text-secondary-text font-normal">{st.email}</div>
                          </td>
                          <td>
                            <Badge
                              variant={
                                st.performance_group.includes('High') || st.performance_group.includes('Proficient')
                                  ? 'success'
                                  : st.performance_group.includes('Developing')
                                  ? 'info'
                                  : 'error'
                              }
                            >
                              {st.performance_group}
                            </Badge>
                          </td>
                          <td className="font-medium text-primary">{st.aptitude_score || 0}%</td>
                          <td className="font-medium text-primary">{st.coding_score || 0}%</td>
                          <td className="font-medium text-primary">{st.avg_test_score || 0}%</td>
                          <td className="text-right">
                            <button
                              onClick={() => navigate(`/trainer/analytics/students/${st.student_id}`)}
                              className="px-3 py-1 rounded-lg bg-secondary hover:bg-secondary/80 text-primary border border-border text-xs font-semibold transition-colors inline-flex items-center gap-1"
                            >
                              <Eye size={12} /> View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB CONTENT: Plagiarism Review */}
      {activeTab === 'plagiarism' && (
        <div className="bg-card rounded-xl border border-border overflow-hidden space-y-4 shadow-sm">
          <div className="p-4 bg-secondary/70 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-primary">Code Similarity & Plagiarism Review</h3>
              <p className="text-xs text-secondary-text mt-0.5">
                Submissions analyzed across token n-grams, identifier normalization, and whitespace stripping.
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-500/30">
              {plagiarism?.flagged_pairs_count || 0} Flagged Pairs
            </span>
          </div>

          {plagiarism?.flagged_pairs && plagiarism.flagged_pairs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="cf-table">
                <thead>
                  <tr>
                    <th>Student A</th>
                    <th>Student B</th>
                    <th>Language</th>
                    <th>Structural Similarity</th>
                    <th>Risk Level</th>
                  </tr>
                </thead>
                <tbody>
                  {plagiarism.flagged_pairs.map((pair, idx) => (
                    <tr key={idx}>
                      <td className="font-semibold text-primary">
                        {pair.student_a_name} (ID: {pair.student_a_id})
                      </td>
                      <td className="font-semibold text-primary">
                        {pair.student_b_name} (ID: {pair.student_b_id})
                      </td>
                      <td className="uppercase font-mono text-secondary-text">
                        {pair.language}
                      </td>
                      <td>
                        <strong className="text-red-600 dark:text-red-400 font-bold text-sm">
                          {pair.similarity_score}%
                        </strong>
                      </td>
                      <td>
                        <Badge variant={pair.risk_level === 'HIGH' ? 'error' : 'warning'}>
                          {pair.risk_level} RISK
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-secondary-text">
              <CheckCircle2 size={32} className="text-emerald-500 mx-auto mb-2 opacity-80" />
              No suspicious code similarity or copied submissions detected in current batch.
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Malpractice Reports */}
      {activeTab === 'malpractice' && (
        <div className="bg-card rounded-xl border border-border overflow-hidden space-y-4 shadow-sm">
          <div className="p-4 bg-secondary/70 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-primary">Proctoring Telemetry & Anti-Malpractice Audit</h3>
              <p className="text-xs text-secondary-text mt-0.5">
                Tracks tab switches, window blur events, clipboard copy/paste, and fullscreen exit attempts.
              </p>
            </div>
            {malpractice && (
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-semibold border border-red-500/30">
                  {malpractice.high_risk_count} High Risk
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold border border-amber-500/30">
                  {malpractice.medium_risk_count} Medium Risk
                </span>
              </div>
            )}
          </div>

          {malpractice?.student_reports && malpractice.student_reports.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="cf-table">
                <thead>
                  <tr>
                    <th>Candidate</th>
                    <th>Risk Level</th>
                    <th>Total Violations</th>
                    <th>Tab Switches</th>
                    <th>Window Blurs</th>
                    <th>Fullscreen Exits</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {malpractice.student_reports.map((rep) => (
                    <tr key={rep.attempt_id}>
                      <td className="font-semibold text-primary">
                        {rep.student_name}
                      </td>
                      <td>
                        <Badge variant={rep.risk_level === 'HIGH' ? 'error' : rep.risk_level === 'MEDIUM' ? 'warning' : 'success'}>
                          {rep.risk_level}
                        </Badge>
                      </td>
                      <td className="font-bold text-primary">
                        {rep.total_violations}
                      </td>
                      <td className="text-secondary-text">
                        {rep.breakdown?.tab_switch || 0}
                      </td>
                      <td className="text-secondary-text">
                        {rep.breakdown?.window_blur || 0}
                      </td>
                      <td className="text-secondary-text">
                        {rep.breakdown?.fullscreen_exit || 0}
                      </td>
                      <td className="font-semibold text-primary">
                        {rep.percentage !== undefined ? `${rep.percentage}%` : 'In Progress'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-secondary-text">
              No malpractice events recorded for the selected assessment.
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Behavioral Anomalies (Isolation Forest) */}
      {activeTab === 'anomalies' && (
        <div className="bg-card rounded-xl border border-border overflow-hidden space-y-4 shadow-sm">
          <div className="p-4 bg-secondary/70 border-b border-border">
            <h3 className="font-bold text-sm text-primary">Isolation Forest Behavioral Anomaly Detection</h3>
            <p className="text-xs text-secondary-text mt-0.5">
              Multivariate outlier detection combining completion velocity, score jumps, and violation spikes.
            </p>
          </div>

          {anomalies?.status === 'INSUFFICIENT_DATA' ? (
            <div className="p-8 text-center text-xs text-secondary-text">
              {anomalies.message || 'At least 4 assessment attempts required for statistically meaningful Isolation Forest evaluation.'}
            </div>
          ) : anomalies?.anomalies && anomalies.anomalies.length > 0 ? (
            <div className="p-4 space-y-3">
              {anomalies.anomalies.map((an, idx) => (
                <div key={idx} className="p-3.5 rounded-lg bg-secondary border border-red-500/30 flex items-start justify-between gap-4">
                  <div>
                    <div className="font-bold text-xs text-primary flex items-center gap-2">
                      <span>{an.student_name}</span>
                      <Badge variant={an.risk_level === 'HIGH' ? 'error' : 'warning'}>{an.risk_level} RISK</Badge>
                    </div>
                    <div className="text-[11px] text-secondary-text mt-1 flex flex-wrap gap-2">
                      {an.detected_signals.map((sig, sidx) => (
                        <span key={sidx} className="px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-500/20">
                          {sig}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="text-right text-xs">
                    <div className="font-bold text-primary">{an.score_percentage}% Score</div>
                    <div className="text-[11px] text-secondary-text">{an.duration_seconds}s duration • {an.violation_count} violations</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-secondary-text">
              <CheckCircle2 size={32} className="text-emerald-500 mx-auto mb-2 opacity-80" />
              No statistical anomalies detected by Isolation Forest.
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: Topic Mastery */}
      {activeTab === 'topics' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-card p-6 rounded-xl border border-border space-y-4 shadow-sm">
            <h3 className="font-bold text-sm text-primary flex items-center gap-2">
              <AlertTriangle size={16} className="text-red-500" />
              Weakest Topics (Needs Attention)
            </h3>
            <div className="space-y-3">
              {topicAnalytics?.weakest?.map((t: any) => (
                <div key={t.topic_id} className="p-3 rounded-lg bg-secondary border border-border flex justify-between items-center text-xs">
                  <div>
                    <div className="font-semibold text-primary">{t.topic_name}</div>
                    <div className="text-secondary-text text-[11px]">{t.total_attempted} problems attempted</div>
                  </div>
                  <strong className="text-red-600 dark:text-red-400 font-mono">{t.accuracy}%</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card p-6 rounded-xl border border-border space-y-4 shadow-sm">
            <h3 className="font-bold text-sm text-primary flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
              Strongest Topics (Mastered)
            </h3>
            <div className="space-y-3">
              {topicAnalytics?.strongest?.map((t: any) => (
                <div key={t.topic_id} className="p-3 rounded-lg bg-secondary border border-border flex justify-between items-center text-xs">
                  <div>
                    <div className="font-semibold text-primary">{t.topic_name}</div>
                    <div className="text-secondary-text text-[11px]">{t.total_attempted} problems attempted</div>
                  </div>
                  <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{t.accuracy}%</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: Coding Analytics */}
      {activeTab === 'coding' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-card p-6 rounded-xl border border-border space-y-4 shadow-sm">
            <h3 className="font-bold text-sm text-primary">Language Distribution</h3>
            <div className="space-y-2 text-xs">
              {Object.entries(codingAnalytics?.language_breakdown || {}).map(([lang, count]: any) => (
                <div key={lang} className="p-3 rounded-lg bg-secondary border border-border flex justify-between items-center">
                  <span className="uppercase font-mono font-semibold text-primary">{lang}</span>
                  <span className="font-bold text-accent">{count} submissions</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card p-6 rounded-xl border border-border space-y-4 shadow-sm">
            <h3 className="font-bold text-sm text-primary">Verdicts & Error Breakdown</h3>
            <div className="space-y-2 text-xs">
              {Object.entries(codingAnalytics?.verdict_breakdown || {}).map(([verdict, count]: any) => (
                <div key={verdict} className="p-3 rounded-lg bg-secondary border border-border flex justify-between items-center">
                  <span className="font-semibold text-primary">{verdict.replace(/_/g, ' ')}</span>
                  <span className="font-bold text-primary font-mono">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT: Placement Readiness (XGBoost Multi-Class ML) */}
      {activeTab === 'readiness' && (
        <div className="space-y-6">
          {/* Readiness Summary Bar */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-5 rounded-xl bg-card border border-border shadow-sm">
            <div>
              <h3 className="font-bold text-base text-primary flex items-center gap-2">
                <TrendingUp size={18} className="text-accent" />
                XGBoost Placement Readiness Intelligence
              </h3>
              <p className="text-xs text-secondary-text mt-0.5">
                Multi-dimensional tabular ML model evaluating aptitude accuracy, coding pass rates, and performance velocity.
              </p>
            </div>
            <button
              onClick={handleRetrainReadiness}
              disabled={retraining}
              className="px-3.5 py-2 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50 shadow-sm"
            >
              <RefreshCw size={13} className={retraining ? 'animate-spin' : ''} />
              {retraining ? 'Retraining Pipeline...' : 'Retrain Readiness Model'}
            </button>
          </div>

          {/* Three Tier KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-card p-5 border border-emerald-500/30 rounded-xl shadow-sm">
              <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Placement Ready</div>
              <div className="text-3xl font-bold font-mono mt-2 text-primary">
                {readiness?.readiness_summary?.placement_ready_count || 0}
              </div>
              <div className="text-[11px] text-secondary-text mt-1">High aptitude + strong coding pass rate</div>
            </div>

            <div className="bg-card p-5 border border-amber-500/30 rounded-xl shadow-sm">
              <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">Developing Candidates</div>
              <div className="text-3xl font-bold font-mono mt-2 text-primary">
                {readiness?.readiness_summary?.developing_count || 0}
              </div>
              <div className="text-[11px] text-secondary-text mt-1">Solid foundations, requires targeted practice</div>
            </div>

            <div className="bg-card p-5 border border-red-500/30 rounded-xl shadow-sm">
              <div className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider">Needs Attention / Improvement</div>
              <div className="text-3xl font-bold font-mono mt-2 text-primary">
                {readiness?.readiness_summary?.needs_improvement_count || 0}
              </div>
              <div className="text-[11px] text-secondary-text mt-1">Immediate intervention recommended</div>
            </div>
          </div>

          {/* Students Readiness Table */}
          <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
            <div className="p-4 bg-secondary/70 border-b border-border font-bold text-sm text-primary">
              Candidate Readiness Profiles ({readiness?.students?.length || 0})
            </div>
            {readiness?.students && readiness.students.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="cf-table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Readiness Category</th>
                      <th>Score</th>
                      <th>Key Strengths</th>
                      <th>Focus Areas</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readiness.students.map((st) => (
                      <tr key={st.student_id}>
                        <td className="font-semibold text-primary">
                          {st.full_name}
                          <div className="text-[11px] text-secondary-text font-normal">{st.email}</div>
                        </td>
                        <td>
                          <Badge
                            variant={
                              st.readiness_category === 'PLACEMENT_READY'
                                ? 'success'
                                : st.readiness_category === 'DEVELOPING'
                                ? 'warning'
                                : 'error'
                            }
                          >
                            {st.readiness_category.replace(/_/g, ' ')}
                          </Badge>
                        </td>
                        <td className="font-bold text-sm text-primary font-mono">
                          {Math.round(st.readiness_score)}%
                        </td>
                        <td>
                          <div className="space-y-1">
                            {st.contributing_factors?.strengths?.slice(0, 2).map((s: string, idx: number) => (
                              <div key={idx} className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                • {s}
                              </div>
                            )) || <span className="text-muted-text text-[11px]">—</span>}
                          </div>
                        </td>
                        <td>
                          <div className="space-y-1">
                            {st.contributing_factors?.areas_for_improvement?.slice(0, 2).map((imp: string, idx: number) => (
                              <div key={idx} className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                • {imp}
                              </div>
                            )) || <span className="text-muted-text text-[11px]">—</span>}
                          </div>
                        </td>
                        <td className="text-right">
                          <button
                            onClick={() => navigate(`/trainer/analytics/students/${st.student_id}`)}
                            className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 text-primary border border-border transition inline-flex items-center"
                            title="View Full Profile"
                          >
                            <Eye size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-secondary-text">
                No readiness records available for this cohort.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
