import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Eye, EyeOff, Loader2, GraduationCap, Briefcase } from 'lucide-react';
import type { UserRole } from '@/types';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(email, password, fullName, role);
      if (role === 'TRAINER') {
        navigate('/trainer/dashboard');
      } else {
        navigate('/student/dashboard');
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e?.response?.data?.detail || e?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 antialiased transition-colors">
      <div className="w-full max-w-sm space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center justify-center w-10 h-10 bg-primary text-primary-foreground rounded-lg font-bold text-base shadow-sm mb-1">
            CF
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            CAREERFORGE
          </h1>
          <p className="text-xs text-foreground-secondary">
            Create your placement workspace account
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 sm:p-7 shadow-card space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Register Account</h2>
            <p className="text-xs text-foreground-secondary mt-0.5">Select your role and enter profile details</p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive-soft border border-destructive/30 text-destructive text-xs leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-medium mb-1 text-foreground">Account Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRole('STUDENT')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-md border text-xs font-medium transition-colors ${
                    role === 'STUDENT'
                      ? 'bg-accent-soft border-primary text-primary font-semibold'
                      : 'bg-background border-border text-foreground-secondary hover:text-foreground hover:bg-secondary'
                  }`}
                >
                  <GraduationCap size={14} />
                  Candidate
                </button>
                <button
                  type="button"
                  onClick={() => setRole('TRAINER')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-md border text-xs font-medium transition-colors ${
                    role === 'TRAINER'
                      ? 'bg-accent-soft border-primary text-primary font-semibold'
                      : 'bg-background border-border text-foreground-secondary hover:text-foreground hover:bg-secondary'
                  }`}
                >
                  <Briefcase size={14} />
                  Trainer
                </button>
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1 text-foreground">Full Name</label>
              <input
                id="register-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-background border border-border rounded-md text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                placeholder="Candidate Full Name"
              />
            </div>

            <div>
              <label className="block font-medium mb-1 text-foreground">Email Address</label>
              <input
                id="register-email"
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
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-3 py-2 pr-9 bg-background border border-border rounded-md text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
                  placeholder="At least 6 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-foreground-secondary hover:text-foreground"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              id="register-submit"
              type="submit"
              disabled={loading}
              className="w-full py-2 bg-primary hover:bg-primary-hover text-primary-foreground font-medium rounded-md text-xs transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-sm mt-1"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : null}
              {loading ? 'Creating Account…' : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-xs text-foreground-secondary pt-2 border-t border-border">
            Already registered?{' '}
            <Link to="/login" className="text-primary hover:underline font-medium transition-colors">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
