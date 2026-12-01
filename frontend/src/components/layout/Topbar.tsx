import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Menu, Sun, Moon } from 'lucide-react';

interface TopbarProps {
  onToggleMobileMenu: () => void;
}

export function Topbar({ onToggleMobileMenu }: TopbarProps) {
  const { user } = useAuth();
  const { actualTheme, toggleTheme } = useTheme();
  const location = useLocation();

  // Compute clean academic breadcrumb / section
  const getBreadcrumb = () => {
    const path = location.pathname;
    if (path.includes('/student/dashboard')) return 'Student Portal / Overview';
    if (path.includes('/student/coach')) return 'Student Portal / AI Placement Coach';
    if (path.includes('/student/learn')) return 'Curriculum / Learning Hub';
    if (path.includes('/student/topics/')) return 'Curriculum / Topic Notes';
    if (path.includes('/student/practice')) return 'Aptitude / Adaptive Practice';
    if (path.includes('/student/coding/submissions')) return 'Coding / Submission Log';
    if (path.includes('/student/coding/assessments/')) return 'Assessments / Coding Exam';
    if (path.includes('/student/coding/')) return 'Coding Arena / Problem Solver';
    if (path.includes('/student/coding')) return 'Coding Arena / Catalog';
    if (path.includes('/student/tests/results/')) return 'Assessments / Score Report';
    if (path.includes('/student/tests/session/')) return 'Assessments / Active Examination';
    if (path.includes('/student/tests')) return 'Assessments / Mock Tests';
    if (path.includes('/trainer/dashboard')) return 'Trainer Portal / Cohort Overview';
    if (path.includes('/trainer/assistant')) return 'Trainer Portal / AI Assistant';
    if (path.includes('/trainer/batches')) return 'Trainer Portal / Batch Rosters';
    if (path.includes('/trainer/analytics')) return 'Trainer Portal / Analytics & ML';
    if (path.includes('/trainer/students/')) return 'Trainer Portal / Student Profile';
    return 'CareerForge / Placement Readiness';
  };

  const isStudent = user?.role === 'STUDENT';

  return (
    <header className="h-14 bg-background/95 border-b border-border sticky top-0 z-30 px-4 md:px-6 flex items-center justify-between backdrop-blur-sm select-none transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="md:hidden p-1.5 rounded-lg text-foreground-secondary hover:text-foreground hover:bg-secondary transition-colors"
          aria-label="Toggle navigation"
        >
          <Menu size={18} />
        </button>
        <div className="text-xs font-medium text-foreground-secondary hidden sm:flex items-center gap-1.5 truncate">
          <span className="text-muted-foreground">Portal</span>
          <span className="text-muted-foreground/60">/</span>
          <span className="text-foreground font-semibold">{getBreadcrumb()}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-md bg-secondary border border-border text-[11px] text-foreground-secondary">
          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
          <span>Academic Portal Online</span>
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          title={actualTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="p-1.5 rounded-lg text-foreground-secondary hover:text-foreground hover:bg-secondary border border-border transition-colors flex items-center justify-center"
          aria-label="Toggle color theme"
        >
          {actualTheme === 'dark' ? (
            <Sun size={15} className="text-foreground-secondary hover:text-foreground" />
          ) : (
            <Moon size={15} className="text-foreground-secondary hover:text-foreground" />
          )}
        </button>

        {/* User Badge */}
        <div className="flex items-center gap-2 pl-2 border-l border-border">
          <div className="w-7 h-7 rounded-md bg-accent-soft border border-border flex items-center justify-center text-xs font-semibold text-primary">
            {user?.full_name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="hidden sm:block text-left">
            <div className="text-xs font-medium text-foreground leading-tight">
              {user?.full_name?.split(' ')[0] || 'User'}
            </div>
            <div className="text-[10px] text-foreground-secondary leading-tight">
              {isStudent ? 'Candidate' : 'Trainer'}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
