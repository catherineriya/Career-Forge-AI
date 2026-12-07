/**
 * TrainerProctoringPage.tsx — Real-Time Multimodal Proctoring & Review Dashboard.
 * Academic, calm, structured examination management interface.
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import type {
  ProctoringAssessmentSummary,
  ProctoringAssessmentOverview,
  LiveProctoredStudent,
  ProctoringEventDetail,
  ProctoringRiskAssessment,
  ProctoringReviewItem,
} from '@/types';
import { PageHeader, StatCard, Badge, LoadingSpinner, ErrorState, useToast } from '@/components/shared';
import { GAZE_ZONES } from '@/services/proctoring/gazeGridTracker';
import {
  ShieldCheck,
  Users,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Camera,
  Mic,
  Eye,
  Clock,
  Filter,
  MessageSquare,
  Wifi,
  WifiOff,
  ChevronRight,
  Info,
} from 'lucide-react';

export default function TrainerProctoringPage() {
  const { assessmentId: paramAssessmentId } = useParams<{ assessmentId?: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [assessments, setAssessments] = useState<ProctoringAssessmentSummary[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<number | null>(
    paramAssessmentId ? parseInt(paramAssessmentId) : null
  );
  const [overview, setOverview] = useState<ProctoringAssessmentOverview | null>(null);
  const [students, setStudents] = useState<LiveProctoredStudent[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<LiveProctoredStudent | null>(null);

  // Individual student details
  const [sessionEvents, setSessionEvents] = useState<ProctoringEventDetail[]>([]);
  const [sessionRisk, setSessionRisk] = useState<ProctoringRiskAssessment | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Timeline filters
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [filterReview, setFilterReview] = useState<string>('ALL');

  // Review modal/panel state
  const [reviewingEventId, setReviewingEventId] = useState<number | null>(null);
  const [reviewStatusInput, setReviewStatusInput] = useState<string>('REVIEWED');
  const [reviewNotesInput, setReviewNotesInput] = useState<string>('');
  const [reviewHistory, setReviewHistory] = useState<ProctoringReviewItem[]>([]);
  const [submittingReview, setSubmittingReview] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const loadAssessments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list: ProctoringAssessmentSummary[] = await api.getProctoredAssessments();
      setAssessments(list);
      if (!selectedAssessmentId && list.length > 0) {
        // Prefer an assessment that has proctored sessions, or the first one
        const withSessions = list.find((a) => a.proctored_sessions > 0) || list[0];
        setSelectedAssessmentId(withSessions.id);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Failed to load proctored assessments');
    } finally {
      setLoading(false);
    }
  }, [selectedAssessmentId]);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  const loadAssessmentData = useCallback(async (aId: number) => {
    try {
      const [ov, live] = await Promise.all([
        api.getProctoringOverview(aId),
        api.getProctoringLiveStudents(aId),
      ]);
      setOverview(ov);
      setStudents(live.students || []);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      toast('error', e?.response?.data?.detail || e?.message || 'Failed to load assessment monitoring data.');
    }
  }, [toast]);

  const loadStudentSessionDetail = useCallback(
    async (sessionId: number) => {
      setLoadingDetail(true);
      try {
        const [evList, risk] = await Promise.all([
          api.getProctoringSessionEvents(sessionId, {
            category: filterCategory !== 'ALL' ? filterCategory : undefined,
            severity: filterSeverity !== 'ALL' ? filterSeverity : undefined,
            review_status: filterReview !== 'ALL' ? filterReview : undefined,
          }),
          api.getProctoringSessionRisk(sessionId),
        ]);
        setSessionEvents(evList);
        setSessionRisk(risk);
      } catch (err) {
        console.error('Failed to load session detail:', err);
      } finally {
        setLoadingDetail(false);
      }
    },
    [filterCategory, filterSeverity, filterReview]
  );

  // Load overview & live students + connect authenticated WebSocket when selectedAssessmentId changes
  useEffect(() => {
    if (!selectedAssessmentId) return;
    loadAssessmentData(selectedAssessmentId);
    setSelectedStudent(null);

    const token = localStorage.getItem('access_token');
    if (!token) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsHost = window.location.host;
    const wsUrl = `${protocol}//${wsHost}/api/proctoring/ws/trainer/${selectedAssessmentId}?token=${encodeURIComponent(token)}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
    };

    ws.onmessage = (msg) => {
      try {
        const data = JSON.parse(msg.data);
        if (['SESSION_STARTED', 'EVENT_INGESTED', 'HEARTBEAT', 'SESSION_ENDED'].includes(data.type)) {
          loadAssessmentData(selectedAssessmentId);
          if (selectedStudent && data.session?.session_id === selectedStudent.session_id) {
            loadStudentSessionDetail(selectedStudent.session_id);
          }
        }
      } catch {
        // ignore non-JSON messages (e.g. pong)
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
    };

    ws.onerror = () => {
      setWsConnected(false);
    };

    const pingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send('ping');
      }
    }, 25000);

    return () => {
      clearInterval(pingTimer);
      ws.close();
      wsRef.current = null;
      setWsConnected(false);
    };
  }, [selectedAssessmentId, loadAssessmentData]);

  // Reload session events when filters or selectedStudent change
  useEffect(() => {
    if (selectedStudent) {
      loadStudentSessionDetail(selectedStudent.session_id);
    }
  }, [selectedStudent, loadStudentSessionDetail]);

  const handleOpenReview = async (eventId: number, currentStatus: string) => {
    setReviewingEventId(eventId);
    setReviewStatusInput(currentStatus === 'PENDING' ? 'REVIEWED' : currentStatus);
    setReviewNotesInput('');
    try {
      const hist = await api.getEventReviewHistory(eventId);
      setReviewHistory(hist);
    } catch {
      setReviewHistory([]);
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewingEventId) return;
    setSubmittingReview(true);
    try {
      await api.reviewProctoringEvent(reviewingEventId, reviewStatusInput, reviewNotesInput || undefined);
      toast('success', 'Proctoring event review saved.');
      setReviewingEventId(null);
      if (selectedStudent) {
        await loadStudentSessionDetail(selectedStudent.session_id);
      }
      if (selectedAssessmentId) {
        await loadAssessmentData(selectedAssessmentId);
      }
    } catch {
      toast('error', 'Failed to save event review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const riskBadgeVariant = (level: string): 'success' | 'warning' | 'error' => {
    if (level === 'HIGH') return 'error';
    if (level === 'MEDIUM') return 'warning';
    return 'success';
  };

  if (loading) return <LoadingSpinner size="lg" className="h-[60vh]" />;
  if (error) return <ErrorState message={error} onRetry={loadAssessments} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <PageHeader
          title="Proctoring & Assessment Integrity"
          subtitle="Real-time multimodal monitoring, explainable review priority scoring, and trainer audit trail."
        />

        <div className="flex items-center gap-3">
          {/* WebSocket Live Indicator */}
          <div
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
              wsConnected
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-secondary border-border text-secondary-text'
            }`}
          >
            {wsConnected ? <Wifi size={13} /> : <WifiOff size={13} />}
            <span>{wsConnected ? 'Live Stream Active' : 'Polling / Reconnecting'}</span>
          </div>

          {/* Assessment Selector */}
          <select
            value={selectedAssessmentId || ''}
            onChange={(e) => {
              const id = parseInt(e.target.value);
              setSelectedAssessmentId(id);
              navigate(`/trainer/proctoring/${id}`, { replace: true });
            }}
            className="px-3 py-2 rounded-lg bg-card border border-border text-xs font-medium text-primary focus:outline-none focus:border-accent"
          >
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({a.proctored_sessions} sessions)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Examination Overview KPIs */}
      {overview && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          <StatCard
            label="Registered Students"
            value={overview.total_registered_students}
            icon={<Users size={16} />}
            trend={overview.examination_name}
            trendUp={true}
          />
          <StatCard
            label="Active Students"
            value={overview.active_students}
            icon={<Activity size={16} />}
            trend="Currently in session"
            trendUp={true}
          />
          <StatCard
            label="Completed"
            value={overview.completed_assessments}
            icon={<CheckCircle2 size={16} />}
            trend={`${overview.proctored_sessions_count} proctored`}
            trendUp={true}
          />
          <StatCard
            label="Requiring Review"
            value={overview.students_requiring_review}
            icon={<AlertTriangle size={16} />}
            trend="Medium or High priority"
            trendUp={overview.students_requiring_review === 0}
          />
          <StatCard
            label="Flagged Events"
            value={overview.flagged_event_count}
            icon={<ShieldCheck size={16} />}
            trend="Across all modalities"
            trendUp={overview.flagged_event_count === 0}
          />
        </div>
      )}

      {/* Main Split Workspace: Live Student Table + Individual Student Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Student Monitoring Table */}
        <div className={`${selectedStudent ? 'lg:col-span-6' : 'lg:col-span-12'} bg-card border border-border rounded-xl overflow-hidden shadow-sm`}>
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-primary">Live Student Monitoring</h2>
              <p className="text-xs text-secondary-text">
                Select a candidate to inspect multimodal signals, risk breakdown, and event timeline.
              </p>
            </div>
            <span className="text-xs font-mono text-secondary-text">{students.length} Student(s)</span>
          </div>

          {students.length === 0 ? (
            <div className="p-12 text-center text-xs text-secondary-text">
              No proctored sessions recorded for this assessment yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-secondary/40 text-[10px] uppercase tracking-wider text-secondary-text font-semibold">
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Devices</th>
                    <th className="py-2.5 px-3">Face</th>
                    <th className="py-2.5 px-3">Latest Signal</th>
                    <th className="py-2.5 px-3">Review Priority</th>
                    <th className="py-2.5 px-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-xs">
                  {students.map((st) => {
                    const isSelected = selectedStudent?.session_id === st.session_id;
                    return (
                      <tr
                        key={st.session_id}
                        onClick={() => setSelectedStudent(st)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-accent-soft/60' : 'hover:bg-secondary/40'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-primary">{st.student_name}</div>
                          <div className="text-[10px] text-secondary-text">
                            ID #{st.student_id}
                            {st.accommodation_requested && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-accent-soft text-accent font-medium">
                                Accommodation
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant={st.session_status === 'ACTIVE' ? 'success' : 'info'}>
                            {st.assessment_status}
                          </Badge>
                          {st.score !== null && st.score !== undefined && (
                            <div className="text-[10px] font-mono text-secondary-text mt-0.5">
                              {st.score}/{st.max_score ?? 100} ({Math.round(st.percentage ?? 0)}%)
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span
                              title={`Camera: ${st.camera_status}`}
                              className={st.camera_status === 'ACTIVE' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}
                            >
                              <Camera size={13} />
                            </span>
                            <span
                              title={`Mic: ${st.mic_status}`}
                              className={st.mic_status === 'ACTIVE' ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}
                            >
                              <Mic size={13} />
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[11px] font-medium text-secondary-text">
                          {st.face_status}
                        </td>
                        <td className="py-3 px-3 max-w-[160px] truncate text-[11px] text-secondary-text">
                          {st.latest_event ? st.latest_event.event_type : 'No flagged events'}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <Badge variant={riskBadgeVariant(st.risk_level)}>
                              {st.risk_level} ({Math.round(st.risk_score)})
                            </Badge>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right text-muted-text">
                          <ChevronRight size={14} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Individual Student Inspection & Timeline Panel */}
        {selectedStudent && (
          <div className="lg:col-span-6 bg-card border border-border rounded-xl p-5 space-y-5 shadow-sm">
            <div className="flex items-start justify-between border-b border-border pb-3.5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-accent">
                  Candidate Proctoring Detail
                </div>
                <h3 className="text-base font-bold text-primary mt-0.5">
                  {selectedStudent.student_name}
                </h3>
                <p className="text-xs text-secondary-text">
                  Session #{selectedStudent.session_id} &bull; Last active{' '}
                  {new Date(selectedStudent.last_activity_at).toLocaleTimeString()}
                </p>
              </div>
              <button
                onClick={() => setSelectedStudent(null)}
                className="text-xs text-secondary-text hover:text-primary px-2.5 py-1 rounded border border-border bg-secondary"
              >
                Close
              </button>
            </div>

            {selectedStudent.accommodation_requested && (
              <div className="p-3 rounded-lg bg-accent-soft border border-accent/25 text-xs text-primary space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <Info size={13} className="text-accent" />
                  <span>Accessibility / Environment Note</span>
                </div>
                <p className="text-secondary-text">
                  {selectedStudent.accommodation_notes || 'Student requested accommodation review.'}
                </p>
              </div>
            )}

            {/* Explainable Risk Breakdown */}
            {sessionRisk && (
              <div className="p-4 rounded-lg bg-secondary/40 border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-primary">
                      {sessionRisk.review_priority_label}
                    </div>
                    <div className="text-[11px] text-secondary-text">
                      Advisory indicator for human review &mdash; never an automated verdict
                    </div>
                  </div>
                  <Badge variant={riskBadgeVariant(sessionRisk.risk_level)}>
                    Score: {sessionRisk.risk_score} / 100
                  </Badge>
                </div>

                {/* Signal Category Grid */}
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(sessionRisk.signal_breakdown).map(([cat, info]) => (
                    <div key={cat} className="p-2 rounded bg-card border border-border text-[11px]">
                      <div className="font-semibold text-secondary-text">{cat}</div>
                      <div className="text-xs font-bold text-primary mt-0.5">
                        {info.count} event(s)
                      </div>
                      <div className="text-[10px] text-muted-text">
                        Weight: {info.score}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Contributing Factors */}
                <div className="space-y-1 pt-1 border-t border-border">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-secondary-text">
                    Contributing Signals
                  </div>
                  <ul className="text-xs text-secondary-text list-disc pl-4 space-y-0.5">
                    {sessionRisk.contributing_factors.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* 9-Zone Gaze Distribution Heatmap */}
            {selectedStudent.gaze_heatmap && (
              <div className="p-4 rounded-lg bg-secondary/40 border border-border space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-primary">
                      Approximate Screen Gaze Distribution (9-Zone Grid)
                    </div>
                    <div className="text-[10px] text-secondary-text">
                      Valid tracking: {selectedStudent.gaze_heatmap.total_valid_tracking_seconds}s &bull;{' '}
                      Calibration: {selectedStudent.calibration_status || 'NOT_CALIBRATED'}
                      {selectedStudent.calibration_quality !== undefined && selectedStudent.calibration_quality !== null
                        ? ` (${Math.round(selectedStudent.calibration_quality * 100)}%)`
                        : ''}
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-card border border-border text-secondary-text font-mono">
                    {selectedStudent.gaze_heatmap.sustained_deviation_count} sustained dev
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {GAZE_ZONES.map((z) => {
                    const stats = selectedStudent.gaze_heatmap?.zones?.[z.id] || {
                      dwell_seconds: 0,
                      sample_count: 0,
                      percentage: 0,
                    };
                    const alpha = Math.min(0.45, Math.max(0.05, (stats.percentage / 100) * 0.65));
                    return (
                      <div
                        key={z.id}
                        style={{ backgroundColor: `rgba(82, 121, 111, ${alpha})` }}
                        className="p-2 rounded border border-border text-center"
                      >
                        <div className="text-[10px] font-medium text-secondary-text">{z.label}</div>
                        <div className="text-xs font-bold text-primary mt-0.5">{stats.percentage}%</div>
                        <div className="text-[10px] text-muted-text">{stats.dwell_seconds}s</div>
                      </div>
                    );
                  })}
                </div>

                <p className="text-[10px] text-muted-text leading-snug">
                  Note: Webcam gaze estimation is an approximate behavioral signal. Normal reading across question and code areas naturally spans multiple zones and is not proof of misconduct.
                </p>
              </div>
            )}

            {/* Event Timeline Filters */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Filter size={13} className="text-accent" />
                  <span>Chronological Event Timeline</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="px-2 py-1 rounded bg-secondary border border-border text-[11px] text-primary"
                  >
                    <option value="ALL">All Categories</option>
                    <option value="FACE">Face</option>
                    <option value="GAZE">Gaze</option>
                    <option value="HEAD_POSE">Head Pose</option>
                    <option value="AUDIO">Audio</option>
                    <option value="BROWSER">Browser</option>
                    <option value="SYSTEM">System</option>
                  </select>

                  <select
                    value={filterSeverity}
                    onChange={(e) => setFilterSeverity(e.target.value)}
                    className="px-2 py-1 rounded bg-secondary border border-border text-[11px] text-primary"
                  >
                    <option value="ALL">All Severities</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>

                  <select
                    value={filterReview}
                    onChange={(e) => setFilterReview(e.target.value)}
                    className="px-2 py-1 rounded bg-secondary border border-border text-[11px] text-primary"
                  >
                    <option value="ALL">All Review States</option>
                    <option value="PENDING">Pending</option>
                    <option value="REVIEWED">Reviewed</option>
                    <option value="INVESTIGATING">Investigating</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="DISMISSED">Dismissed</option>
                  </select>
                </div>
              </div>

              {loadingDetail ? (
                <LoadingSpinner size="sm" className="py-8" />
              ) : sessionEvents.length === 0 ? (
                <div className="p-6 text-center rounded-lg border border-dashed border-border text-xs text-secondary-text">
                  No proctoring events match the selected filters.
                </div>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {sessionEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 rounded-lg bg-secondary/30 border border-border space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant={riskBadgeVariant(ev.severity)}>{ev.severity}</Badge>
                          <span className="font-semibold text-primary">{ev.event_type}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-text border border-border">
                            {ev.category}
                          </span>
                        </div>
                        <span className="text-[10px] font-medium text-secondary-text">
                          {ev.review_status}
                        </span>
                      </div>

                      {ev.description && (
                        <p className="text-[11px] text-secondary-text">{ev.description}</p>
                      )}

                      <div className="flex items-center justify-between text-[10px] text-muted-text pt-1">
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1">
                            <Clock size={11} />
                            {new Date(ev.occurred_at).toLocaleTimeString()}
                          </span>
                          {ev.duration_seconds > 0 && (
                            <span>Duration: {ev.duration_seconds}s</span>
                          )}
                          {ev.confidence !== undefined && ev.confidence !== null && (
                            <span className="flex items-center gap-1">
                              <Eye size={11} />
                              Conf: {Math.round(ev.confidence * 100)}%
                            </span>
                          )}
                        </div>

                        <button
                          onClick={() => handleOpenReview(ev.id, ev.review_status)}
                          className="text-accent hover:underline font-semibold flex items-center gap-1"
                        >
                          <MessageSquare size={11} />
                          Review / Note
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Trainer Review Modal */}
      {reviewingEventId !== null && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-card border border-border rounded-xl p-5 space-y-4 shadow-lg">
            <h3 className="text-sm font-bold text-primary">
              Review Proctoring Event #{reviewingEventId}
            </h3>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-secondary-text">
                Review Decision
              </label>
              <select
                value={reviewStatusInput}
                onChange={(e) => setReviewStatusInput(e.target.value)}
                className="w-full rounded-lg bg-secondary border border-border px-3 py-2 text-xs text-primary"
              >
                <option value="REVIEWED">Reviewed (Acknowledged)</option>
                <option value="INVESTIGATING">Mark for Further Investigation</option>
                <option value="RESOLVED">Resolved</option>
                <option value="DISMISSED">Dismissed (False Positive / Benign)</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-secondary-text">
                Trainer Notes (Audit Trail)
              </label>
              <textarea
                value={reviewNotesInput}
                onChange={(e) => setReviewNotesInput(e.target.value)}
                rows={3}
                placeholder="Document context, student explanation, or resolution notes..."
                className="w-full rounded-lg bg-secondary border border-border px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
              />
            </div>

            {reviewHistory.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-border max-h-32 overflow-y-auto">
                <div className="text-[10px] font-bold uppercase tracking-wider text-secondary-text">
                  Previous Review History
                </div>
                {reviewHistory.map((rh) => (
                  <div key={rh.id} className="text-[11px] bg-secondary/40 p-2 rounded border border-border">
                    <div className="font-semibold text-primary">
                      {rh.status} &bull; {rh.reviewer_name || 'Trainer'}
                    </div>
                    {rh.notes && <div className="text-secondary-text">{rh.notes}</div>}
                    <div className="text-[10px] text-muted-text">
                      {new Date(rh.reviewed_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                onClick={() => setReviewingEventId(null)}
                className="px-3.5 py-1.5 rounded-lg bg-secondary border border-border text-xs font-medium text-secondary-text"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmitReview}
                disabled={submittingReview}
                className="px-4 py-1.5 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-semibold disabled:opacity-50"
              >
                {submittingReview ? 'Saving...' : 'Save Review'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
