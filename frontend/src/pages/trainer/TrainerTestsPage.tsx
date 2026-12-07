/**
 * TrainerTestsPage.tsx — Complete Trainer Assessment Management Module.
 * Supports creating, editing, deleting, scheduling, assigning to batches,
 * selecting MCQ/Coding questions from the bank, publishing, and viewing results.
 */
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import type { Test, Batch, Subject } from '@/types';
import { PageHeader, Badge, LoadingSpinner, ErrorState, useToast } from '@/components/shared';
import {
  Plus,
  ClipboardList,
  Edit3,
  Trash2,
  Send,
  BarChart2,
  ShieldCheck,
  Search,
  Check,
  X,
  Clock,
  Users,
} from 'lucide-react';

interface QuestionBankItem {
  id: number;
  text: string;
  topic_id?: number;
  topic_name?: string;
  subject_name?: string;
  difficulty: string;
  points: number;
}

interface CodingBankItem {
  id: number;
  title: string;
  slug: string;
  difficulty: string;
}

interface TestResultRow {
  attempt_id: number;
  student_id: number;
  roll_number?: string | null;
  student_name: string;
  student_email?: string;
  assessment_title?: string;
  score: number | null;
  max_score: number | null;
  percentage: number | null;
  status: string;
  started_at?: string | null;
  submitted_at?: string | null;
  time_taken_seconds?: number | null;
  violation_count: number;
  proctoring_session_id?: number | null;
  proctoring_status?: string;
  risk_level?: string;
  risk_score?: number;
  review_status?: string;
}

interface TestOverviewStats {
  test_id: number;
  title: string;
  test_type: string;
  total_marks: number;
  passing_marks: number;
  total_assigned: number;
  students_started: number;
  students_submitted: number;
  students_not_started: number;
  average_score: number;
  highest_score: number;
  lowest_score: number;
  completion_percentage: number;
  sessions_requiring_review: number;
}

interface AttemptDetailData {
  attempt_id: number;
  status: string;
  started_at?: string | null;
  submitted_at?: string | null;
  time_taken_seconds?: number | null;
  score: number | null;
  max_score: number | null;
  percentage: number | null;
  accuracy_percentage: number;
  student: { student_id: number; full_name: string; email: string; roll_number?: string | null };
  assessment: { id: number; title: string; test_type: string; total_marks: number; passing_marks: number };
  mcq_answers: Array<{
    question_id: number;
    question_text: string;
    selected_option?: string | null;
    correct_option?: string | null;
    is_correct: boolean;
    marks_awarded: number;
    max_marks: number;
    time_taken_seconds: number;
  }>;
  coding_submissions: Array<{
    id: number;
    coding_question_id: number;
    question_title: string;
    language: string;
    verdict: string;
    passed_test_cases: number;
    total_test_cases: number;
    score: number;
    submitted_at: string;
  }>;
  proctoring_session?: {
    session_id: number;
    status: string;
    camera_status: string;
    mic_status: string;
    face_status: string;
    calibration_status: string;
    risk_score: number;
    risk_level: string;
  } | null;
  proctoring_events: Array<{
    id: number;
    event_type: string;
    category: string;
    severity: string;
    duration_seconds: number;
    confidence: number;
    description?: string | null;
    occurred_at: string;
    review_status: string;
    review_notes?: string | null;
  }>;
}

export default function TrainerTestsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [tests, setTests] = useState<Test[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTestId, setEditingTestId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [testType, setTestType] = useState<'APTITUDE' | 'CODING' | 'MIXED'>('APTITUDE');
  const [batchId, setBatchId] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [totalMarks, setTotalMarks] = useState(30);
  const [passingMarks, setPassingMarks] = useState(12);
  const [instructions, setInstructions] = useState('');
  const [randomizeQuestions, setRandomizeQuestions] = useState(true);
  const [showResultsImmediately, setShowResultsImmediately] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');

  // Question Bank state
  const [mcqBank, setMcqBank] = useState<QuestionBankItem[]>([]);
  const [codingBank, setCodingBank] = useState<CodingBankItem[]>([]);
  const [selectedMcqIds, setSelectedMcqIds] = useState<number[]>([]);
  const [selectedCodingIds, setSelectedCodingIds] = useState<number[]>([]);
  const [filterSubjectId, setFilterSubjectId] = useState<string>('');
  const [filterDifficulty, setFilterDifficulty] = useState<string>('');
  const [questionSearch, setQuestionSearch] = useState('');
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  // Results Drawer state
  const [resultsTest, setResultsTest] = useState<Test | null>(null);
  const [resultsOverview, setResultsOverview] = useState<TestOverviewStats | null>(null);
  const [resultsRows, setResultsRows] = useState<TestResultRow[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [resultsError, setResultsError] = useState('');
  const [resultsSearch, setResultsSearch] = useState('');
  const [resultsStatusFilter, setResultsStatusFilter] = useState('ALL');
  const [resultsSortBy, setResultsSortBy] = useState<'submitted_at' | 'score' | 'student_name'>('submitted_at');
  const [resultsPage, setResultsPage] = useState(1);
  const [selectedAttemptDetail, setSelectedAttemptDetail] = useState<AttemptDetailData | null>(null);
  const [loadingAttemptDetail, setLoadingAttemptDetail] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tList, bList, sList] = await Promise.all([
        api.getTrainerTests(),
        api.getTrainerBatches(),
        api.getSubjects(),
      ]);
      setTests(tList);
      setBatches(bList);
      setSubjects(sList);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Failed to load assessments');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadQuestionBank = useCallback(async () => {
    setLoadingQuestions(true);
    try {
      const [mcqs, codings] = await Promise.all([
        api.getQuestions({
          subject_id: filterSubjectId ? parseInt(filterSubjectId) : undefined,
          difficulty: filterDifficulty || undefined,
          search: questionSearch.trim() || undefined,
          limit: 100,
        }),
        api.getTrainerCodingQuestions({
          difficulty: filterDifficulty || undefined,
          search: questionSearch.trim() || undefined,
        }),
      ]);
      setMcqBank(mcqs);
      setCodingBank(codings);
    } catch (err) {
      console.error('Failed to load question bank:', err);
    } finally {
      setLoadingQuestions(false);
    }
  }, [filterSubjectId, filterDifficulty, questionSearch]);

  useEffect(() => {
    if (modalOpen) {
      loadQuestionBank();
    }
  }, [modalOpen, loadQuestionBank]);

  const openCreateModal = () => {
    setEditingTestId(null);
    setTitle('');
    setDescription('');
    setTestType('APTITUDE');
    setBatchId('');
    setDurationMinutes(45);
    setTotalMarks(30);
    setPassingMarks(12);
    setInstructions('');
    setRandomizeQuestions(true);
    setShowResultsImmediately(false);
    setScheduledAt('');
    setSelectedMcqIds([]);
    setSelectedCodingIds([]);
    setModalOpen(true);
  };

  const openEditModal = async (t: Test) => {
    try {
      const detail = await api.getTrainerTestDetail(t.id);
      setEditingTestId(t.id);
      setTitle(detail.title || '');
      setDescription(detail.description || '');
      setTestType(detail.test_type || 'APTITUDE');
      setBatchId(detail.batch_id ? String(detail.batch_id) : '');
      setDurationMinutes(detail.duration_minutes || 45);
      setTotalMarks(detail.total_marks || 30);
      setPassingMarks(detail.passing_marks || 12);
      setInstructions(detail.instructions || '');
      setRandomizeQuestions(Boolean(detail.randomize_questions));
      setShowResultsImmediately(Boolean(detail.show_results_immediately));
      setScheduledAt(detail.scheduled_at ? new Date(detail.scheduled_at).toISOString().slice(0, 16) : '');
      setSelectedMcqIds((detail.questions || []).map((q: { id: number }) => q.id));
      setSelectedCodingIds((detail.coding_questions || []).map((c: { id: number }) => c.id));
      setModalOpen(true);
    } catch {
      toast('error', 'Could not load assessment details.');
    }
  };

  const handleSaveAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast('error', 'Assessment title is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        test_type: testType,
        batch_id: batchId ? parseInt(batchId) : editingTestId ? 0 : undefined,
        duration_minutes: durationMinutes,
        total_marks: totalMarks,
        passing_marks: passingMarks,
        instructions: instructions.trim() || undefined,
        randomize_questions: randomizeQuestions,
        show_results_immediately: showResultsImmediately,
        scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        question_ids: selectedMcqIds,
        coding_question_ids: selectedCodingIds,
      };

      if (editingTestId) {
        await api.updateTest(editingTestId, payload);
        toast('success', 'Assessment updated.');
      } else {
        await api.createTest(payload);
        toast('success', 'Assessment created as draft.');
      }
      setModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { detail?: string } } };
      toast('error', ex?.response?.data?.detail || 'Failed to save assessment.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (t: Test) => {
    try {
      await api.publishTest(t.id);
      toast('success', `"${t.title}" is now published for students.`);
      await loadAll();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { detail?: string } } };
      toast('error', ex?.response?.data?.detail || 'Could not publish assessment.');
    }
  };

  const handleDelete = async (t: Test) => {
    if (!confirm(`Delete assessment "${t.title}"? This will remove associated attempts.`)) return;
    try {
      await api.deleteTest(t.id);
      toast('success', 'Assessment deleted.');
      await loadAll();
    } catch {
      toast('error', 'Failed to delete assessment.');
    }
  };

  const handleViewResults = async (t: Test) => {
    setResultsTest(t);
    setResultsOverview(null);
    setSelectedAttemptDetail(null);
    setResultsError('');
    setResultsSearch('');
    setResultsStatusFilter('ALL');
    setResultsPage(1);
    setLoadingResults(true);
    try {
      const [ov, rows] = await Promise.all([
        api.getTrainerTestOverview(t.id),
        api.getTestResults(t.id),
      ]);
      setResultsOverview(ov);
      setResultsRows(rows);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      const msg = e?.response?.data?.detail || e?.message || 'Failed to load assessment results.';
      setResultsError(msg);
      toast('error', msg);
    } finally {
      setLoadingResults(false);
    }
  };

  const handleOpenAttemptDetail = async (testId: number, attemptId: number) => {
    setLoadingAttemptDetail(true);
    try {
      const detail = await api.getTrainerAttemptDetail(testId, attemptId);
      setSelectedAttemptDetail(detail);
    } catch {
      toast('error', 'Failed to load individual submission details.');
    } finally {
      setLoadingAttemptDetail(false);
    }
  };

  const formatDuration = (secs?: number | null) => {
    if (secs === null || secs === undefined) return '—';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
  };

  const toggleMcq = (id: number) => {
    setSelectedMcqIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleCoding = (id: number) => {
    setSelectedCodingIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  if (loading) return <LoadingSpinner size="lg" className="h-[60vh]" />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Assessments Management"
          subtitle="Create, configure, schedule, publish, and review aptitude and coding assessments."
        />
        <button
          onClick={openCreateModal}
          className="px-4 py-2 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm shrink-0"
        >
          <Plus size={15} />
          <span>Create Assessment</span>
        </button>
      </div>

      {/* Assessments List */}
      {tests.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-xl p-12 text-center space-y-3">
          <ClipboardList size={36} className="mx-auto text-muted-text" />
          <p className="text-sm font-semibold text-primary">No assessments created yet</p>
          <p className="text-xs text-secondary-text">
            Create your first assessment, assign questions from the bank, and publish it to a batch.
          </p>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 rounded-lg bg-accent text-white text-xs font-semibold"
          >
            Create Assessment
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tests.map((t) => {
            const batchName = batches.find((b) => b.id === t.batch_id)?.name || 'All Batches (Open)';
            return (
              <div
                key={t.id}
                className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={t.status === 'PUBLISHED' ? 'success' : 'warning'}>
                          {t.status}
                        </Badge>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-secondary border border-border text-secondary-text">
                          {t.test_type}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-primary">{t.title}</h3>
                    </div>
                  </div>

                  {t.description && (
                    <p className="text-xs text-secondary-text line-clamp-2">{t.description}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-secondary-text pt-1">
                    <span className="flex items-center gap-1">
                      <Clock size={12} className="text-accent" />
                      {t.duration_minutes} mins
                    </span>
                    <span>
                      Marks: <strong className="text-primary">{t.total_marks}</strong> (Pass: {t.passing_marks})
                    </span>
                    <span>
                      Questions: <strong className="text-primary">{t.question_count ?? 0}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <Users size={12} className="text-accent" />
                      {batchName}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openEditModal(t)}
                      className="px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-[11px] font-medium text-primary flex items-center gap-1"
                    >
                      <Edit3 size={12} />
                      Edit
                    </button>
                    <button
                      onClick={() => handleViewResults(t)}
                      className="px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-[11px] font-medium text-primary flex items-center gap-1"
                    >
                      <BarChart2 size={12} />
                      Results
                    </button>
                    <button
                      onClick={() => navigate(`/trainer/proctoring/${t.id}`)}
                      className="px-2.5 py-1.5 rounded-md bg-secondary hover:bg-secondary/80 border border-border text-[11px] font-medium text-primary flex items-center gap-1"
                    >
                      <ShieldCheck size={12} />
                      Proctoring
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {t.status === 'DRAFT' && (
                      <button
                        onClick={() => handlePublish(t)}
                        className="px-3 py-1.5 rounded-md bg-accent hover:bg-accent/90 text-white text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Send size={11} />
                        Publish
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(t)}
                      title="Delete Assessment"
                      className="p-1.5 rounded-md bg-secondary hover:bg-red-500/15 border border-border text-secondary-text hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Assessment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-4xl w-full bg-card border border-border rounded-xl shadow-lg overflow-hidden my-8">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-secondary/40">
              <h2 className="text-base font-bold text-primary">
                {editingTestId ? 'Edit Assessment' : 'Create New Assessment'}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-secondary-text hover:text-primary">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveAssessment} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Basic Configuration */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-primary">Assessment Title *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Placement Mock Test — Aptitude & Verbal"
                    className="w-full px-3 py-2 rounded-lg bg-secondary/40 border border-border text-xs text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-primary">Description</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief overview of topics covered..."
                    className="w-full px-3 py-2 rounded-lg bg-secondary/40 border border-border text-xs text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-primary">Assessment Type</label>
                  <select
                    value={testType}
                    onChange={(e) => setTestType(e.target.value as 'APTITUDE' | 'CODING' | 'MIXED')}
                    className="w-full px-3 py-2 rounded-lg bg-secondary/40 border border-border text-xs text-primary"
                  >
                    <option value="APTITUDE">APTITUDE (MCQ / Verbal / Quant / Logical)</option>
                    <option value="CODING">CODING (Programming Challenges)</option>
                    <option value="MIXED">MIXED (MCQ + Coding)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-primary">Assign to Batch</label>
                  <select
                    value={batchId}
                    onChange={(e) => setBatchId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-secondary/40 border border-border text-xs text-primary"
                  >
                    <option value="">Open to All Students</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-primary">Duration (m)</label>
                    <input
                      type="number"
                      min={5}
                      max={360}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg bg-secondary/40 border border-border text-xs text-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-primary">Total Marks</label>
                    <input
                      type="number"
                      min={1}
                      value={totalMarks}
                      onChange={(e) => setTotalMarks(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg bg-secondary/40 border border-border text-xs text-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-primary">Pass Marks</label>
                    <input
                      type="number"
                      min={0}
                      value={passingMarks}
                      onChange={(e) => setPassingMarks(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg bg-secondary/40 border border-border text-xs text-primary"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-primary">Scheduled Start (Optional)</label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-secondary/40 border border-border text-xs text-primary"
                  />
                </div>

                <div className="md:col-span-2 flex flex-wrap items-center gap-6 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={randomizeQuestions}
                      onChange={(e) => setRandomizeQuestions(e.target.checked)}
                      className="rounded border-border text-accent"
                    />
                    <span>Randomize question order</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showResultsImmediately}
                      onChange={(e) => setShowResultsImmediately(e.target.checked)}
                      className="rounded border-border text-accent"
                    />
                    <span>Show results immediately after submission</span>
                  </label>
                </div>
              </div>

              {/* Question Bank Picker */}
              <div className="border-t border-border pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                      Select Questions from Question Bank
                    </h3>
                    <p className="text-[11px] text-secondary-text">
                      Selected: <strong>{selectedMcqIds.length}</strong> MCQ(s) &bull;{' '}
                      <strong>{selectedCodingIds.length}</strong> Coding Problem(s)
                      {testType === 'APTITUDE' && selectedMcqIds.length === 0 && (
                        <span> (Leave 0 selected to auto-generate 30 balanced Aptitude questions)</span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search size={12} className="absolute left-2.5 top-2.5 text-muted-text" />
                      <input
                        value={questionSearch}
                        onChange={(e) => setQuestionSearch(e.target.value)}
                        placeholder="Search questions..."
                        className="pl-7 pr-2.5 py-1.5 rounded-md bg-secondary border border-border text-xs text-primary w-44"
                      />
                    </div>
                    <select
                      value={filterSubjectId}
                      onChange={(e) => setFilterSubjectId(e.target.value)}
                      className="px-2 py-1.5 rounded-md bg-secondary border border-border text-xs text-primary"
                    >
                      <option value="">All Subjects</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={filterDifficulty}
                      onChange={(e) => setFilterDifficulty(e.target.value)}
                      className="px-2 py-1.5 rounded-md bg-secondary border border-border text-xs text-primary"
                    >
                      <option value="">All Difficulties</option>
                      <option value="EASY">EASY</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HARD">HARD</option>
                    </select>
                  </div>
                </div>

                {loadingQuestions ? (
                  <LoadingSpinner size="sm" className="py-6" />
                ) : (
                  <div className="space-y-3">
                    {testType !== 'CODING' && (
                      <div className="max-h-52 overflow-y-auto border border-border rounded-lg divide-y divide-border">
                        {mcqBank.length === 0 ? (
                          <div className="p-4 text-center text-xs text-secondary-text">
                            No MCQ questions match your filters.
                          </div>
                        ) : (
                          mcqBank.map((q) => {
                            const selected = selectedMcqIds.includes(q.id);
                            return (
                              <div
                                key={q.id}
                                onClick={() => toggleMcq(q.id)}
                                className={`p-2.5 flex items-start justify-between gap-3 cursor-pointer text-xs transition-colors ${
                                  selected ? 'bg-accent-soft/60' : 'hover:bg-secondary/40'
                                }`}
                              >
                                <div className="space-y-0.5 min-w-0">
                                  <div className="font-medium text-primary line-clamp-2">{q.text}</div>
                                  <div className="text-[10px] text-secondary-text">
                                    {q.subject_name || 'Aptitude'} &bull; {q.topic_name || 'General'} &bull; {q.difficulty}
                                  </div>
                                </div>
                                <div
                                  className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                                    selected
                                      ? 'bg-accent border-accent text-white'
                                      : 'border-border bg-secondary'
                                  }`}
                                >
                                  {selected && <Check size={12} />}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    {(testType === 'CODING' || testType === 'MIXED') && (
                      <div className="max-h-44 overflow-y-auto border border-border rounded-lg divide-y divide-border">
                        {codingBank.map((c) => {
                          const selected = selectedCodingIds.includes(c.id);
                          return (
                            <div
                              key={c.id}
                              onClick={() => toggleCoding(c.id)}
                              className={`p-2.5 flex items-center justify-between gap-3 cursor-pointer text-xs ${
                                selected ? 'bg-accent-soft/60' : 'hover:bg-secondary/40'
                              }`}
                            >
                              <div>
                                <div className="font-semibold text-primary">{c.title}</div>
                                <div className="text-[10px] text-secondary-text">Coding &bull; {c.difficulty}</div>
                              </div>
                              <div
                                className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                                  selected ? 'bg-accent border-accent text-white' : 'border-border bg-secondary'
                                }`}
                              >
                                {selected && <Check size={12} />}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary border border-border text-xs font-medium text-secondary-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingTestId ? 'Save Changes' : 'Save Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Results & Proctoring Inspector Modal */}
      {resultsTest && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-6xl w-full bg-card border border-border rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-secondary/40 shrink-0">
              <div>
                <h2 className="text-sm font-bold text-primary">
                  {selectedAttemptDetail
                    ? `Student Submission: ${selectedAttemptDetail.student.full_name} — ${resultsTest.title}`
                    : `Submissions & Proctoring Results: ${resultsTest.title}`}
                </h2>
                <p className="text-[11px] text-secondary-text">
                  {selectedAttemptDetail
                    ? `Attempt #${selectedAttemptDetail.attempt_id} • ${selectedAttemptDetail.assessment.test_type}`
                    : `${resultsTest.test_type} • Real-time database submissions & proctoring status`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedAttemptDetail && (
                  <button
                    type="button"
                    onClick={() => setSelectedAttemptDetail(null)}
                    className="px-3 py-1.5 rounded-lg border border-border bg-secondary text-xs font-medium text-primary hover:bg-secondary/80"
                  >
                    &larr; All Submissions
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setResultsTest(null);
                    setSelectedAttemptDetail(null);
                  }}
                  className="text-secondary-text hover:text-primary"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {loadingResults || loadingAttemptDetail ? (
                <LoadingSpinner size="md" className="py-12" />
              ) : resultsError ? (
                <ErrorState message={resultsError} onRetry={() => handleViewResults(resultsTest)} />
              ) : selectedAttemptDetail ? (
                /* C & D. Individual Student Result + Proctoring Report */
                <div className="space-y-5">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="p-3 rounded-lg bg-secondary/40 border border-border">
                      <div className="text-[10px] uppercase text-secondary-text">Student</div>
                      <div className="text-xs font-bold text-primary mt-0.5">
                        {selectedAttemptDetail.student.full_name}
                      </div>
                      <div className="text-[10px] text-secondary-text">
                        {selectedAttemptDetail.student.roll_number || `ID #${selectedAttemptDetail.student.student_id}`}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-secondary/40 border border-border">
                      <div className="text-[10px] uppercase text-secondary-text">Score &amp; Accuracy</div>
                      <div className="text-sm font-bold text-accent mt-0.5">
                        {selectedAttemptDetail.score ?? 0} / {selectedAttemptDetail.max_score ?? resultsTest.total_marks}
                      </div>
                      <div className="text-[10px] text-secondary-text">
                        Accuracy: {selectedAttemptDetail.accuracy_percentage}%
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-secondary/40 border border-border">
                      <div className="text-[10px] uppercase text-secondary-text">Duration &amp; Status</div>
                      <div className="text-xs font-bold text-primary mt-0.5">
                        {formatDuration(selectedAttemptDetail.time_taken_seconds)} &bull; {selectedAttemptDetail.status}
                      </div>
                      <div className="text-[10px] text-secondary-text">
                        {selectedAttemptDetail.submitted_at
                          ? new Date(selectedAttemptDetail.submitted_at).toLocaleString()
                          : 'In progress'}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-secondary/40 border border-border">
                      <div className="text-[10px] uppercase text-secondary-text">Proctoring Session</div>
                      <div className="text-xs font-bold text-primary mt-0.5">
                        {selectedAttemptDetail.proctoring_session
                          ? `${selectedAttemptDetail.proctoring_session.status} • ${selectedAttemptDetail.proctoring_session.risk_level}`
                          : 'No Session'}
                      </div>
                      <div className="text-[10px] text-secondary-text">
                        {selectedAttemptDetail.proctoring_session
                          ? `Cam: ${selectedAttemptDetail.proctoring_session.camera_status} | Mic: ${selectedAttemptDetail.proctoring_session.mic_status}`
                          : 'Not started'}
                      </div>
                    </div>
                  </div>

                  {/* Submitted Answers (MCQ) */}
                  {selectedAttemptDetail.mcq_answers.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-secondary-text">
                        Submitted MCQ Answers ({selectedAttemptDetail.mcq_answers.length})
                      </h3>
                      <div className="border border-border rounded-lg divide-y divide-border">
                        {selectedAttemptDetail.mcq_answers.map((ans, idx) => (
                          <div key={ans.question_id} className="p-3 text-xs space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-primary">
                                Q{idx + 1}. {ans.question_text}
                              </span>
                              <Badge variant={ans.is_correct ? 'success' : 'error'}>
                                {ans.marks_awarded}/{ans.max_marks}
                              </Badge>
                            </div>
                            <div className="text-[11px] text-secondary-text">
                              Selected: <span className="font-medium text-primary">{ans.selected_option || 'Unanswered'}</span>
                              {ans.correct_option && (
                                <span className="ml-3">
                                  Correct: <span className="font-medium text-emerald-600">{ans.correct_option}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Coding Submissions */}
                  {selectedAttemptDetail.coding_submissions.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-secondary-text">
                        Coding Submissions ({selectedAttemptDetail.coding_submissions.length})
                      </h3>
                      <div className="border border-border rounded-lg divide-y divide-border">
                        {selectedAttemptDetail.coding_submissions.map((cs) => (
                          <div key={cs.id} className="p-3 text-xs flex items-center justify-between gap-3">
                            <div>
                              <div className="font-semibold text-primary">{cs.question_title}</div>
                              <div className="text-[11px] text-secondary-text">
                                {cs.language} &bull; {cs.passed_test_cases}/{cs.total_test_cases} test cases
                              </div>
                            </div>
                            <div className="text-right">
                              <Badge variant={cs.verdict === 'ACCEPTED' ? 'success' : 'warning'}>{cs.verdict}</Badge>
                              <div className="text-[10px] font-mono text-secondary-text mt-0.5">Score: {cs.score}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Chronological Proctoring Timeline */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-secondary-text">
                        Proctoring Event Timeline ({selectedAttemptDetail.proctoring_events.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => navigate(`/trainer/proctoring/${resultsTest.id}`)}
                        className="text-xs font-semibold text-accent hover:underline"
                      >
                        Open Full Proctoring Review &rarr;
                      </button>
                    </div>
                    {selectedAttemptDetail.proctoring_events.length === 0 ? (
                      <div className="p-4 rounded-lg border border-border text-xs text-secondary-text text-center">
                        No proctoring events recorded for this attempt.
                      </div>
                    ) : (
                      <div className="border border-border rounded-lg divide-y divide-border max-h-60 overflow-y-auto">
                        {selectedAttemptDetail.proctoring_events.map((ev) => (
                          <div key={ev.id} className="p-2.5 text-xs flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-semibold text-primary">
                                [{ev.category}] {ev.event_type}
                              </div>
                              <div className="text-[11px] text-secondary-text truncate">
                                {ev.description || 'Signal detected'} &bull; Confidence {Math.round((ev.confidence ?? 1) * 100)}%
                                {ev.duration_seconds > 0 ? ` • ${ev.duration_seconds}s` : ''}
                              </div>
                            </div>
                            <div className="text-right shrink-0 space-y-0.5">
                              <Badge variant={ev.severity === 'HIGH' ? 'error' : ev.severity === 'MEDIUM' ? 'warning' : 'info'}>
                                {ev.severity} • {ev.review_status}
                              </Badge>
                              <div className="text-[10px] text-muted-text">
                                {new Date(ev.occurred_at).toLocaleTimeString()}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* A. Assessment Overview KPIs */}
                  {resultsOverview && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                      <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                        <div className="text-[10px] text-secondary-text">Assigned</div>
                        <div className="text-base font-bold text-primary">{resultsOverview.total_assigned}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                        <div className="text-[10px] text-secondary-text">Started</div>
                        <div className="text-base font-bold text-primary">{resultsOverview.students_started}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                        <div className="text-[10px] text-secondary-text">Submitted</div>
                        <div className="text-base font-bold text-emerald-600">{resultsOverview.students_submitted}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                        <div className="text-[10px] text-secondary-text">Not Started</div>
                        <div className="text-base font-bold text-secondary-text">{resultsOverview.students_not_started}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                        <div className="text-[10px] text-secondary-text">Avg / High / Low</div>
                        <div className="text-xs font-bold text-primary mt-1">
                          {resultsOverview.average_score} / {resultsOverview.highest_score} / {resultsOverview.lowest_score}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                        <div className="text-[10px] text-secondary-text">Completion</div>
                        <div className="text-base font-bold text-accent">{resultsOverview.completion_percentage}%</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                        <div className="text-[10px] text-secondary-text">Needs Review</div>
                        <div className="text-base font-bold text-amber-600">{resultsOverview.sessions_requiring_review}</div>
                      </div>
                    </div>
                  )}

                  {/* Filter / Search / Sort Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={resultsSearch}
                        onChange={(e) => {
                          setResultsSearch(e.target.value);
                          setResultsPage(1);
                        }}
                        placeholder="Search student name or ID..."
                        className="px-3 py-1.5 rounded-lg bg-secondary border border-border text-xs text-primary"
                      />
                      <select
                        value={resultsStatusFilter}
                        onChange={(e) => {
                          setResultsStatusFilter(e.target.value);
                          setResultsPage(1);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-secondary border border-border text-xs text-primary"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="GRADED">Graded</option>
                        <option value="SUBMITTED">Submitted</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="TIMED_OUT">Timed Out</option>
                      </select>
                      <select
                        value={resultsSortBy}
                        onChange={(e) => setResultsSortBy(e.target.value as 'submitted_at' | 'score' | 'student_name')}
                        className="px-2.5 py-1.5 rounded-lg bg-secondary border border-border text-xs text-primary"
                      >
                        <option value="submitted_at">Sort: Latest Submitted</option>
                        <option value="score">Sort: Highest Score</option>
                        <option value="student_name">Sort: Student Name</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/trainer/proctoring/${resultsTest.id}`)}
                      className="px-3 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90"
                    >
                      Proctoring Console &rarr;
                    </button>
                  </div>

                  {/* B. Student Submission Table */}
                  {(() => {
                    const filtered = resultsRows
                      .filter((r) => {
                        if (resultsStatusFilter !== 'ALL' && r.status !== resultsStatusFilter) return false;
                        if (resultsSearch.trim()) {
                          const q = resultsSearch.toLowerCase();
                          return (
                            r.student_name.toLowerCase().includes(q) ||
                            (r.roll_number || '').toLowerCase().includes(q) ||
                            String(r.student_id).includes(q)
                          );
                        }
                        return true;
                      })
                      .sort((a, b) => {
                        if (resultsSortBy === 'score') return (b.score ?? -1) - (a.score ?? -1);
                        if (resultsSortBy === 'student_name') return a.student_name.localeCompare(b.student_name);
                        return new Date(b.submitted_at || b.started_at || 0).getTime() - new Date(a.submitted_at || a.started_at || 0).getTime();
                      });

                    const pageSize = 8;
                    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
                    const paged = filtered.slice((resultsPage - 1) * pageSize, resultsPage * pageSize);

                    if (filtered.length === 0) {
                      return (
                        <div className="text-center py-10 text-xs text-secondary-text">
                          No student submissions match the current filter.
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-3">
                        <div className="overflow-x-auto border border-border rounded-lg">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="border-b border-border bg-secondary/40 text-[10px] uppercase text-secondary-text">
                                <th className="py-2.5 px-3">Student</th>
                                <th className="py-2.5 px-3">Status</th>
                                <th className="py-2.5 px-3">Score</th>
                                <th className="py-2.5 px-3">Time Taken</th>
                                <th className="py-2.5 px-3">Submitted At</th>
                                <th className="py-2.5 px-3">Proctoring</th>
                                <th className="py-2.5 px-3">Review</th>
                                <th className="py-2.5 px-3"></th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {paged.map((r) => (
                                <tr
                                  key={r.attempt_id}
                                  onClick={() => handleOpenAttemptDetail(resultsTest.id, r.attempt_id)}
                                  className="hover:bg-secondary/40 cursor-pointer transition-colors"
                                >
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-primary">{r.student_name}</div>
                                    <div className="text-[10px] text-secondary-text">
                                      {r.roll_number || `ID #${r.student_id}`}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <Badge variant={r.status === 'GRADED' || r.status === 'SUBMITTED' ? 'success' : 'warning'}>
                                      {r.status}
                                    </Badge>
                                  </td>
                                  <td className="py-2.5 px-3 font-mono">
                                    <span className="font-bold text-primary">{r.score ?? 0}</span> / {r.max_score ?? resultsTest.total_marks}
                                    <span className="text-[10px] text-accent ml-1">
                                      ({r.percentage !== null ? `${Math.round(r.percentage)}%` : '—'})
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-secondary-text">
                                    {formatDuration(r.time_taken_seconds)}
                                  </td>
                                  <td className="py-2.5 px-3 text-[11px] text-secondary-text">
                                    {r.submitted_at ? new Date(r.submitted_at).toLocaleString() : '—'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className="font-medium text-primary">{r.proctoring_status || 'N/A'}</span>
                                    <span className={`ml-1.5 text-[10px] ${r.violation_count > 0 ? 'text-amber-600 font-semibold' : 'text-secondary-text'}`}>
                                      ({r.violation_count} flags)
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <Badge variant={r.review_status === 'PENDING' ? 'warning' : 'info'}>
                                      {r.review_status || 'CLEAR'}
                                    </Badge>
                                  </td>
                                  <td className="py-2.5 px-3 text-right text-accent font-semibold">
                                    Inspect &rarr;
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {totalPages > 1 && (
                          <div className="flex items-center justify-between text-xs text-secondary-text">
                            <span>
                              Page {resultsPage} of {totalPages} ({filtered.length} total)
                            </span>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={resultsPage <= 1}
                                onClick={() => setResultsPage((p) => p - 1)}
                                className="px-2.5 py-1 rounded border border-border bg-secondary disabled:opacity-40"
                              >
                                Prev
                              </button>
                              <button
                                type="button"
                                disabled={resultsPage >= totalPages}
                                onClick={() => setResultsPage((p) => p + 1)}
                                className="px-2.5 py-1 rounded border border-border bg-secondary disabled:opacity-40"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
