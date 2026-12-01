import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('student@careerforge.ai');
  const [password, setPassword] = useState('Student@1234');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      const stored = localStorage.getItem('user');
      const user = stored ? JSON.parse(stored) : null;
      if (user?.role === 'TRAINER' || user?.role === 'ADMIN') {
        navigate('/trainer/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const demoAccounts = [
    { label: 'Student', email: 'student@careerforge.ai', password: 'Student@1234' },
    { label: 'Trainer', email: 'trainer@careerforge.ai', password: 'Trainer@1234' },
  ];

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 antialiased transition-colors">
      <div className="w-full max-w-sm space-y-6">
        {/* Academic Brand Header */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center justify-center w-10 h-10 bg-primary text-primary-foreground rounded-lg font-bold text-base shadow-sm mb-1">
            CF
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            CAREERFORGE
          </h1>
          <p className="text-xs text-foreground-secondary">
            Placement Readiness & Learning Platform
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-card border border-border rounded-xl p-6 sm:p-7 shadow-card space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Sign In</h2>
            <p className="text-xs text-foreground-secondary mt-0.5">
              Enter your credentials to access your workspace
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive-soft border border-destructive/30 text-destructive text-xs leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-medium mb-1 text-foreground">Email Address</label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2 bg-background border border-border rounded-md text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                placeholder="candidate@university.edu"
              />
            </div>

            <div>
              <label className="block font-medium mb-1 text-foreground">Password</label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-3 py-2 pr-9 bg-background border border-border rounded-md text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-foreground-secondary hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              id="login-submit"
              type="submit"
              disabled={loading}
              className="w-full py-2 bg-primary hover:bg-primary-hover text-primary-foreground font-medium rounded-md text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-sm"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : null}
              {loading ? 'Authenticating…' : 'Sign In'}
            </button>
          </form>

          {/* Quick Demo Access */}
          <div className="pt-3 border-t border-border">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2 text-center">
              Demo Access
            </p>
            <div className="grid grid-cols-2 gap-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.label}
                  type="button"
                  onClick={() => { setEmail(acc.email); setPassword(acc.password); }}
                  className="px-2.5 py-1.5 text-xs bg-secondary hover:bg-accent-soft border border-border text-foreground rounded-md transition-colors font-medium text-center"
                >
                  Demo {acc.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-foreground-secondary pt-1">
            New candidate?{' '}
            <Link to="/register" className="text-primary hover:underline font-medium transition-colors">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
