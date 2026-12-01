import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import type { Lesson } from '@/types';
import { LoadingSpinner, ErrorState } from '@/components/shared';
import {
  BookOpen,
  CheckCircle2,
  ArrowLeft,
  Target,
  Clock,
  ChevronRight,
} from 'lucide-react';

export default function TopicDetailPage() {
  const { topicId } = useParams<{ topicId: string }>();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [completedLessonIds, setCompletedLessonIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (topicId) {
      fetchLessons(parseInt(topicId));
    }
  }, [topicId]);

  const fetchLessons = async (tId: number) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getLessons(tId);
      setLessons(data);
      if (data.length > 0) {
        setSelectedLesson(data[0]);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Failed to load lessons');
    } finally {
      setLoading(false);
    }
  };

  const handleComplete = async (lessonId: number) => {
    setCompleting(true);
    try {
      await api.completeLesson(lessonId, 120);
      setCompletedLessonIds((prev) => [...prev, lessonId]);
    } catch (err) {
      console.error(err);
    } finally {
      setCompleting(false);
    }
  };

  if (loading) return <LoadingSpinner size="lg" className="h-[60vh]" />;
  if (error) return <ErrorState message={error} onRetry={() => topicId && fetchLessons(parseInt(topicId))} />;

  return (
    <div className="space-y-6">
      {/* Top Header & Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <button
          onClick={() => navigate('/student/learn')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary-text hover:text-primary transition-colors"
        >
          <ArrowLeft size={15} /> Back to Learning Hub
        </button>

        <button
          onClick={() => navigate(`/student/practice?topic_id=${topicId}`)}
          className="px-3.5 py-1.5 rounded-lg bg-accent hover:bg-accent/90 text-white font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
        >
          <Target size={14} />
          Practice Questions
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Lesson Directory */}
        <div className="lg:col-span-4 space-y-3">
          <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-secondary-text mb-3 flex items-center gap-2">
              <BookOpen size={14} className="text-accent" />
              Topic Lessons ({lessons.length})
            </h2>

            <div className="space-y-1.5">
              {lessons.map((lesson, idx) => {
                const isSelected = selectedLesson?.id === lesson.id;
                const isCompleted = completedLessonIds.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    onClick={() => setSelectedLesson(lesson)}
                    className={`w-full text-left p-3 rounded-lg border text-xs transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-accent-soft border-accent/60 text-primary font-semibold shadow-sm'
                        : 'bg-secondary/60 border-border text-secondary-text hover:text-primary hover:bg-secondary'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded bg-secondary border border-border flex items-center justify-center text-[10px] font-mono font-bold text-secondary-text shrink-0">
                        {idx + 1}
                      </span>
                      <span className="truncate">{lesson.title}</span>
                    </div>

                    {isCompleted ? (
                      <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <ChevronRight size={13} className="text-muted-text shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Selected Lesson Content */}
        <div className="lg:col-span-8">
          {selectedLesson ? (
            <div className="bg-card border border-border rounded-xl p-6 sm:p-7 space-y-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border">
                <div>
                  <div className="text-[10px] font-bold text-accent uppercase tracking-wider mb-1">
                    Lesson Content
                  </div>
                  <h1 className="text-xl sm:text-2xl font-bold text-primary">
                    {selectedLesson.title}
                  </h1>
                </div>

                <button
                  onClick={() => handleComplete(selectedLesson.id)}
                  disabled={completing || completedLessonIds.includes(selectedLesson.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    completedLessonIds.includes(selectedLesson.id)
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 cursor-default'
                      : 'bg-secondary hover:bg-secondary/80 text-primary border border-border'
                  }`}
                >
                  <CheckCircle2 size={14} />
                  {completedLessonIds.includes(selectedLesson.id) ? 'Completed' : 'Mark as Completed'}
                </button>
              </div>

              {/* Lesson Text Container - Document Style */}
              <div className="bg-secondary/40 rounded-lg p-5 border border-border text-primary text-xs sm:text-sm whitespace-pre-wrap leading-relaxed font-sans">
                {selectedLesson.content}
              </div>

              {/* Action footer */}
              <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-secondary-text flex items-center gap-1.5">
                  <Clock size={13} /> Estimated study time: ~5 mins
                </div>

                <button
                  onClick={() => navigate(`/student/practice?topic_id=${topicId}`)}
                  className="px-4 py-2 rounded-lg bg-accent hover:bg-accent/90 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Target size={14} />
                  Practice Topic Questions
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-card border border-dashed border-border rounded-xl p-12 text-center">
              <BookOpen size={36} className="text-muted-text mx-auto mb-2" />
              <p className="text-xs font-medium text-secondary-text">Select a lesson from the outline</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
