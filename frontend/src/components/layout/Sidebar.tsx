import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  LayoutDashboard, BookOpen, Target, ClipboardList,
  BarChart3, Users, LogOut, Code2, Sparkles,
  GraduationCap, Briefcase, ShieldCheck
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  icon: React.ReactNode;
  label: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const STUDENT_SECTIONS: NavSection[] = [
  {
    title: 'LEARNING',
    items: [
      { to: '/student/dashboard', icon: <LayoutDashboard size={15} />, label: 'Dashboard' },
      { to: '/student/learn', icon: <BookOpen size={15} />, label: 'Learn' },
      { to: '/student/practice', icon: <Target size={15} />, label: 'Practice' },
      { to: '/student/tests', icon: <ClipboardList size={15} />, label: 'Mock Assessments' },
    ],
  },
  {
    title: 'CODING',
    items: [
      { to: '/student/coding', icon: <Code2 size={15} />, label: 'Coding Arena' },
      { to: '/student/coding/submissions', icon: <ClipboardList size={15} />, label: 'My Submissions' },
    ],
  },
  {
    title: 'INTELLIGENCE',
    items: [
      { to: '/student/coach', icon: <Sparkles size={15} />, label: 'AI Placement Coach' },
    ],
  },
];

const TRAINER_SECTIONS: NavSection[] = [
  {
    title: 'MANAGEMENT',
    items: [
      { to: '/trainer/dashboard', icon: <LayoutDashboard size={15} />, label: 'Dashboard' },
      { to: '/trainer/batches', icon: <Users size={15} />, label: 'Batches' },
      { to: '/trainer/tests', icon: <ClipboardList size={15} />, label: 'Assessments' },
    ],
  },
  {
    title: 'ANALYTICS',
    items: [
      { to: '/trainer/analytics', icon: <BarChart3 size={15} />, label: 'Performance Analytics' },
      { to: '/trainer/proctoring', icon: <ShieldCheck size={15} />, label: 'Live Proctoring' },
      { to: '/trainer/assistant', icon: <Sparkles size={15} />, label: 'AI Trainer Assistant' },
    ],
  },
];

interface SidebarProps {
  onCloseMobile?: () => void;
}

export function Sidebar({ onCloseMobile }: SidebarProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isStudent = user?.role === 'STUDENT';
  const sections = isStudent ? STUDENT_SECTIONS : TRAINER_SECTIONS;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside className="h-full w-64 bg-card border-r border-border flex flex-col z-40 select-none transition-colors">
      {/* Brand Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs tracking-tight shadow-sm">
            CF
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-xs tracking-tight text-foreground">
              CAREERFORGE
            </div>
            <div className="text-[10px] text-foreground-secondary font-normal truncate">
              Placement Platform
            </div>
          </div>
        </div>
      </div>

      {/* Role & User Badge */}
      <div className="px-3.5 py-2.5 border-b border-border bg-secondary/40">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-card border border-border flex items-center justify-center text-[10px] font-semibold text-foreground shrink-0">
            {user?.full_name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-medium text-foreground truncate leading-snug">
              {user?.full_name || 'User'}
            </div>
            <div className="text-[9px] text-foreground-secondary flex items-center gap-1">
              {isStudent ? (
                <>
                  <GraduationCap size={10} className="text-primary" />
                  <span>Candidate</span>
                </>
              ) : (
                <>
                  <Briefcase size={10} className="text-primary" />
                  <span>Trainer</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {sections.map((sec) => (
          <div key={sec.title} className="space-y-1">
            <div className="px-2 text-[9px] font-semibold tracking-wider text-muted-foreground uppercase">
              {sec.title}
            </div>
            <nav className="space-y-0.5">
              {sec.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    cn(
                      'nav-item',
                      isActive && 'active'
                    )
                  }
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        ))}
      </div>

      {/* Footer / Sign Out */}
      <div className="p-3 border-t border-border">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[11px] font-medium text-foreground-secondary hover:text-destructive hover:bg-destructive-soft transition-colors"
        >
          <LogOut size={13} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
