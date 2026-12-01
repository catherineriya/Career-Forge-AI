import { ReactNode, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { AlertCircle, CheckCircle2, ChevronRight, Info, XCircle } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  breadcrumb?: string;
  className?: string;
}

export function PageHeader({ title, subtitle, action, breadcrumb, className }: PageHeaderProps) {
  return (
    <div className={cn('flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 pb-4 border-b border-border', className)}>
      <div>
        {breadcrumb && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1 font-medium">
            <span>Portal</span>
            <ChevronRight size={11} className="text-muted-foreground/60" />
            <span className="text-foreground-secondary">{breadcrumb}</span>
          </div>
        )}
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="mt-1 text-xs sm:text-sm text-foreground-secondary max-w-2xl leading-relaxed">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: ReactNode;
  trend?: string;
  trendUp?: boolean;
  color?: string;
  className?: string;
}

export function StatCard({ label, value, icon, trend, trendUp, className }: StatCardProps) {
  return (
    <div className={cn('clean-card p-4 sm:p-5 hover:border-border/90 transition-all duration-150', className)}>
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-xs font-medium text-foreground-secondary tracking-tight">{label}</span>
        {icon && (
          <div className="w-7 h-7 rounded-md bg-secondary text-primary flex items-center justify-center border border-border">
            {icon}
          </div>
        )}
      </div>
      <div className="text-2xl font-bold tracking-tight text-foreground">{value}</div>
      {trend && (
        <div className="mt-2 flex items-center gap-1 text-[11px]">
          <span className={cn('font-semibold', trendUp ? 'text-success' : 'text-warning')}>
            {trendUp ? '↑' : '↓'}
          </span>
          <span className="text-foreground-secondary truncate">{trend}</span>
        </div>
      )}
    </div>
  );
}

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

export function LoadingSpinner({ size = 'md', className, label }: LoadingSpinnerProps) {
  const sizeClass = { sm: 'w-4 h-4 border-2', md: 'w-6 h-6 border-2', lg: 'w-8 h-8 border-2' }[size];
  return (
    <div className={cn('flex flex-col items-center justify-center p-8 gap-2.5 text-foreground-secondary text-xs', className)}>
      <div className={cn(sizeClass, 'border-border border-t-primary rounded-full animate-spin')} />
      {label && <span>{label}</span>}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="clean-card p-5 space-y-3 animate-pulse">
      <div className="h-3 w-1/3 bg-secondary rounded" />
      <div className="h-6 w-1/2 bg-secondary rounded" />
      <div className="h-2.5 w-2/3 bg-secondary rounded" />
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="clean-card p-4 space-y-3 animate-pulse">
      <div className="h-4 bg-secondary rounded w-1/4 mb-4" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex gap-4 items-center">
          <div className="h-3.5 bg-secondary rounded w-1/3" />
          <div className="h-3.5 bg-secondary rounded w-1/4" />
          <div className="h-3.5 bg-secondary rounded w-1/4" />
          <div className="h-3.5 bg-secondary rounded w-16 ml-auto" />
        </div>
      ))}
    </div>
  );
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('clean-card p-8 sm:p-10 flex flex-col items-center justify-center text-center', className)}>
      {icon && <div className="text-foreground-secondary/70 mb-2.5">{icon}</div>}
      <h3 className="text-sm font-semibold text-foreground mb-1">{title}</h3>
      {description && <p className="text-xs text-foreground-secondary max-w-sm leading-relaxed mb-4">{description}</p>}
      {action && <div>{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({ message, onRetry, className }: ErrorStateProps) {
  return (
    <div className={cn('clean-card border-destructive/30 bg-destructive-soft p-6 text-center max-w-md mx-auto my-6', className)}>
      <AlertCircle className="w-7 h-7 text-destructive mx-auto mb-2" />
      <p className="text-xs font-semibold text-foreground mb-1">Unable to Load Data</p>
      <p className="text-xs text-foreground-secondary mb-4">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="btn-secondary"
        >
          Try Again
        </button>
      )}
    </div>
  );
}

interface BadgeProps {
  children: ReactNode;
  variant?: 'success' | 'warning' | 'error' | 'info' | 'purple' | 'teal' | 'neutral' | 'primary';
  className?: string;
}

export function Badge({ children, variant = 'neutral', className }: BadgeProps) {
  const variantClass = {
    success: 'badge-success',
    warning: 'badge-warning',
    error: 'badge-error',
    info: 'badge-info',
    purple: 'badge-primary',
    teal: 'badge-primary',
    primary: 'badge-primary',
    neutral: 'badge-neutral',
  }[variant] || 'badge-neutral';

  return <span className={cn(variantClass, className)}>{children}</span>;
}

interface ProgressBarProps {
  value: number;
  max?: number;
  color?: string;
  showLabel?: boolean;
  className?: string;
}

export function ProgressBar({ value, max = 100, color, showLabel = false, className }: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  return (
    <div className={cn('w-full', className)}>
      <div className="progress-track h-1.5">
        <div
          className={cn('progress-fill h-full', color)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && <div className="text-[10px] text-foreground-secondary mt-1 font-medium">{pct}%</div>}
    </div>
  );
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

let toastCallback: ((t: ToastMessage) => void) | null = null;

export function useToast() {
  const toast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    toastCallback?.({ id: Date.now().toString(), type, message });
  }, []);
  return { toast };
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  toastCallback = (t) => {
    setToasts((prev) => [...prev, t]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== t.id)), 3500);
  };

  const typeConfig = {
    success: { bg: 'bg-card border-success text-foreground', icon: <CheckCircle2 size={14} className="text-success" /> },
    error: { bg: 'bg-card border-destructive text-foreground', icon: <XCircle size={14} className="text-destructive" /> },
    info: { bg: 'bg-card border-primary text-foreground', icon: <Info size={14} className="text-primary" /> },
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 space-y-2 pointer-events-none">
      {toasts.map((t) => {
        const cfg = typeConfig[t.type];
        return (
          <div
            key={t.id}
            className={cn(
              'flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border shadow-elevated pointer-events-auto text-xs font-medium animate-fade-in',
              cfg.bg
            )}
          >
            <span>{cfg.icon}</span>
            <span>{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}
