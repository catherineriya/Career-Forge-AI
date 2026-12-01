import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import type { Subject, Topic } from '@/types';
import { PageHeader, LoadingSpinner, ErrorState } from '@/components/shared';
import { BookOpen, Brain, Layers, Target } from 'lucide-react';

export default function LearnPage() {
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<number | null>(null);
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSubjects();
  }, []);

  const fetchSubjects = async () => {
    setLoadingSubjects(true);
    setError('');
    try {
      const data = await api.getSubjects();
      setSubjects(data);
      if (data.length > 0) {
        setSelectedSubjectId(data[0].id);
        fetchTopics(data[0].id);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Failed to load learning subjects');
    } finally {
      setLoadingSubjects(false);
    }
  };

  const fetchTopics = async (subjectId: number) => {
    setLoadingTopics(true);
    try {
      const data = await api.getTopics(subjectId);
      setTopics(data);
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoadingTopics(false);
    }
  };

  const handleSelectSubject = (id: number) => {
    setSelectedSubjectId(id);
    setSelectedSection('ALL');
    fetchTopics(id);
  };

  if (loadingSubjects) return <LoadingSpinner size="lg" className="h-[60vh]" />;
  if (error) return <ErrorState message={error} onRetry={fetchSubjects} />;

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);

  // Compute sections if topics have section fields (e.g., Verbal Ability's 8 sections)
  const sectionsList = Array.from(
    new Set(topics.map((t) => t.section).filter((s): s is string => Boolean(s)))
  );

  const visibleTopics =
    selectedSection === 'ALL' || sectionsList.length === 0
      ? topics
      : topics.filter((t) => t.section === selectedSection);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Hub"
        subtitle="Explore the structured placement curriculum across aptitude, programming, and technical problem solving."
      />

      {/* Subject Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-border">
        {subjects.map((sub) => {
          const isActive = sub.id === selectedSubjectId;
          return (
            <button
              key={sub.id}
              onClick={() => handleSelectSubject(sub.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex items-center gap-2 border ${
                isActive
                  ? 'bg-accent text-white border-accent shadow-sm'
                  : 'bg-secondary text-secondary-text hover:text-primary hover:bg-card border-border'
              }`}
            >
              <Layers size={14} className={isActive ? 'text-white' : 'text-muted-text'} />
              <span>{sub.name}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Subject Banner */}
      {activeSubject && (
        <div className="bg-card border border-border rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div>
            <div className="text-[10px] uppercase font-bold tracking-wider text-accent mb-1">
              Active Curriculum
            </div>
            <h2 className="text-xl font-bold text-primary">{activeSubject.name}</h2>
            <p className="text-xs text-secondary-text mt-1 max-w-2xl leading-relaxed">
              {activeSubject.description || 'Structured topic modules aligned with standard campus recruitment patterns.'}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-lg bg-secondary border border-border text-secondary-text shrink-0">
            <span className="w-2 h-2 rounded-full bg-accent" />
            <span>{topics.length} Topics Available</span>
          </div>
        </div>
      )}

      {/* Section Filter Tabs (shown when subject organizes topics into sections, e.g. Verbal Ability) */}
      {sectionsList.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            onClick={() => setSelectedSection('ALL')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              selectedSection === 'ALL'
                ? 'bg-accent-soft text-accent border-accent/40 font-semibold'
                : 'bg-card text-secondary-text border-border hover:text-primary'
            }`}
          >
            All Sections ({topics.length})
          </button>
          {sectionsList.map((sec) => {
            const count = topics.filter((t) => t.section === sec).length;
            const active = selectedSection === sec;
            return (
              <button
                key={sec}
                onClick={() => setSelectedSection(sec)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-accent-soft text-accent border-accent/40 font-semibold'
                    : 'bg-card text-secondary-text border-border hover:text-primary'
                }`}
              >
                {sec} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Topics Grid */}
      {loadingTopics ? (
        <LoadingSpinner size="md" className="py-12" />
      ) : visibleTopics.length === 0 ? (
        <div className="text-center py-16 bg-card border border-dashed border-border rounded-xl">
          <BookOpen size={36} className="text-muted-text mx-auto mb-2" />
          <p className="text-xs font-medium text-secondary-text">No topics found for this selection.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleTopics.map((t) => (
            <div
              key={t.id}
              className="bg-card border border-border hover:border-accent/50 rounded-xl p-5 transition-colors flex flex-col justify-between shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-8 h-8 rounded-lg bg-accent-soft border border-border flex items-center justify-center text-accent">
                    <Brain size={16} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {t.section && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-accent-soft text-accent font-semibold border border-accent/20">
                        {t.section}
                      </span>
                    )}
                    <span className="text-[11px] px-2 py-0.5 rounded bg-secondary border border-border text-secondary-text font-medium">
                      {t.total_questions || 0} Qs
                    </span>
                  </div>
                </div>

                <h3 className="text-sm font-bold text-primary">
                  {t.name}
                </h3>
                <p className="text-xs text-secondary-text mt-1.5 line-clamp-2 leading-relaxed">
                  {t.description || 'Master core formulas, problem archetypes, and shortcut techniques.'}
                </p>
              </div>

              <div className="mt-5 pt-3.5 border-t border-border flex items-center justify-between gap-2">
                <button
                  onClick={() => navigate(`/student/topics/${t.id}`)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg bg-secondary hover:bg-secondary/80 text-primary border border-border transition-colors flex items-center gap-1.5"
                >
                  <BookOpen size={13} />
                  Lessons ({t.total_lessons || 0})
                </button>

                <button
                  onClick={() => navigate(`/student/practice?topic_id=${t.id}`)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-accent hover:bg-accent/90 text-white transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <Target size={13} />
                  Practice Now
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
