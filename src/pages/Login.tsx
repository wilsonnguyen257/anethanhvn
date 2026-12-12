import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, logout, IS_FIREBASE_CONFIGURED, type User } from '../lib/firebase';
import { logAuditAction } from '../lib/audit';
import { useLanguage } from '../contexts/LanguageContext';
import logo from '../assets/logo.png';
import SEO from '../components/SEO';
import Icon from '../components/Icon';

export default function Login() {
  const { t, language } = useLanguage();
  const vi = language === 'vi';
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [resetSentTo, setResetSentTo] = useState('');
  const [resetting, setResetting] = useState(false);

  // Get the page user was trying to access, default to /admin
  const from = (location.state as { from?: string })?.from || '/admin';

  // Check if user is already logged in
  useEffect(() => {
    if (!IS_FIREBASE_CONFIGURED) {
      setCheckingAuth(false);
      return;
    }

    const unsubscribe = onAuthStateChanged((user) => {
      setCurrentUser(user);
      setCheckingAuth(false);
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      setCurrentUser(null);
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  // Sends Firebase's password reset email to the address typed above.
  const handleForgotPassword = async () => {
    setError('');
    setResetSentTo('');
    const address = email.trim();
    if (!address) {
      setError(vi ? 'Nhập email của quý vị ở trên, rồi bấm “Quên mật khẩu?” lần nữa.' : 'Type your email above, then press “Forgot password?” again.');
      document.getElementById('email')?.focus();
      return;
    }
    if (!auth) return;
    setResetting(true);
    try {
      await sendPasswordResetEmail(auth, address);
      setResetSentTo(address);
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? (err as { code: string }).code : '';
      setError(
        code === 'auth/invalid-email'
          ? (vi ? 'Địa chỉ email không đúng dạng.' : 'Invalid email address format.')
          : code === 'auth/too-many-requests'
            ? (vi ? 'Đã gửi quá nhiều lần. Vui lòng đợi một lúc rồi thử lại.' : 'Too many requests. Please try again later.')
            : (vi ? 'Không gửi được email. Vui lòng thử lại.' : 'Could not send the email. Please try again.')
      );
    } finally {
      setResetting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!IS_FIREBASE_CONFIGURED) {
      setError('Firebase is not configured. Please check your environment variables.');
      setLoading(false);
      return;
    }

    try {
      if (!auth) {
        throw new Error('Firebase auth not initialized');
      }
      
      await signInWithEmailAndPassword(auth, email, password);
      
      // Log successful login
      await logAuditAction('auth.login', {
        email,
        timestamp: new Date().toISOString()
      });

      // Redirect to the page user was trying to access
      navigate(from, { replace: true });
    } catch (err) {
      console.error('Login error:', err);
      
      let errorMessage = vi ? 'Không đăng nhập được. Vui lòng kiểm tra email và mật khẩu.' : 'Failed to sign in. Please check your credentials.';
      
      if (err && typeof err === 'object' && 'code' in err) {
        const firebaseError = err as { code: string };
        switch (firebaseError.code) {
          case 'auth/invalid-email':
            errorMessage = vi ? 'Địa chỉ email không đúng dạng.' : 'Invalid email address format.';
            break;
          case 'auth/user-disabled':
            errorMessage = vi ? 'Tài khoản này đã bị khóa.' : 'This account has been disabled.';
            break;
          case 'auth/user-not-found':
            errorMessage = vi ? 'Không có tài khoản nào với email này.' : 'No account found with this email.';
            break;
          case 'auth/wrong-password':
            errorMessage = vi ? 'Mật khẩu không đúng.' : 'Incorrect password.';
            break;
          case 'auth/invalid-credential':
            errorMessage = vi ? 'Email hoặc mật khẩu không đúng.' : 'Invalid email or password.';
            break;
          case 'auth/too-many-requests':
            errorMessage = vi ? 'Đã thử sai quá nhiều lần. Vui lòng đợi một lúc rồi thử lại.' : 'Too many failed attempts. Please try again later.';
            break;
          default:
            errorMessage = `Login failed: ${firebaseError.code}`;
        }
      }
      
      setError(errorMessage);
      setLoading(false);
    }
  };

  if (!IS_FIREBASE_CONFIGURED) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="mx-auto max-w-md rounded-2xl border border-red-100 bg-red-50 p-8 text-center">
          <h1 className="mb-2 text-xl font-semibold text-red-800">Firebase Not Configured</h1>
          <p className="text-red-700 text-sm">
            Firebase authentication is not configured. Please set up your environment variables.
          </p>
        </div>
      </div>
    );
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center text-slate-700 text-base">
        {vi ? 'Đang kiểm tra đăng nhập...' : 'Checking sign-in...'}
      </div>
    );
  }

  // If already logged in, show logged in state
  if (currentUser) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="mx-auto max-w-md w-full">
          <div className="card text-center">
            <div className="mb-6">
              <div className="mx-auto w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mb-4">
                <svg className="w-7 h-7 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h1 className="text-xl font-semibold text-slate-900 mb-2">{vi ? 'Quý vị đã đăng nhập' : 'You are signed in'}</h1>
              <p className="text-slate-700 text-base">
                {vi ? 'Đăng nhập với' : 'Signed in as'} <strong className="text-slate-900 break-all">{currentUser.email}</strong>
              </p>
            </div>

            <div className="space-y-2">
              <button onClick={() => navigate('/admin')} className="btn btn-primary w-full">
                {vi ? 'Vào trang quản trị' : 'Go to the admin area'}
              </button>
              <button onClick={handleLogout} className="btn btn-outline w-full">
                {t('admin.logout')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <SEO title={t('admin.login')} noindex />
      <div className="mx-auto max-w-md w-full">
        <div className="flex flex-col items-center gap-2 mb-8 text-center">
          <img src={logo} alt="Logo" className="h-12 w-12 rounded-full object-cover" />
          <h1 className="font-serif font-bold text-lg text-slate-900">Anê Thành</h1>
          <p className="eyebrow">{t('admin.login')}</p>
        </div>
        <div className="rule-signature mb-8" />

        <div className="card">
          {error && (
            <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-base text-red-800">
              {error}
            </div>
          )}
          {resetSentTo && (
            <div role="status" className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-base text-green-900">
              {vi
                ? <>Nếu <strong className="break-all">{resetSentTo}</strong> có tài khoản, chúng tôi đã gửi email để đặt lại mật khẩu. Xin kiểm tra hộp thư, kể cả thư rác.</>
                : <>If <strong className="break-all">{resetSentTo}</strong> has an account, we've sent it an email to reset the password. Please check the inbox, including spam.</>}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-base font-semibold text-slate-900 mb-2">
                {t('admin.email')}
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="w-full min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600"
                placeholder="email@example.com"
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-base font-semibold text-slate-900 mb-2">
                {t('admin.password')}
              </label>
              <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full min-h-12 rounded-xl border border-slate-300 bg-white pl-4 pr-24 py-2.5 text-base focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600"
                placeholder="••••••••"
                disabled={loading}
              />
              {/* Seeing what you typed saves a lot of failed attempts on a
                  phone keyboard. */}
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 min-h-10 rounded-lg px-2.5 text-[15px] font-semibold text-brand-600 hover:bg-brand-50"
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} className="w-5 h-5" />
                {showPassword ? (vi ? 'Ẩn' : 'Hide') : (vi ? 'Hiện' : 'Show')}
              </button>
              </div>
              <button
                type="button"
                onClick={() => void handleForgotPassword()}
                disabled={resetting || loading}
                className="mt-2 inline-flex items-center min-h-11 -ml-1 px-1 rounded-lg text-[15px] font-semibold text-brand-600 hover:underline underline-offset-4"
              >
                {resetting ? (vi ? 'Đang gửi...' : 'Sending...') : (vi ? 'Quên mật khẩu?' : 'Forgot password?')}
              </button>
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary w-full">
              {loading ? t('admin.signing_in') : t('admin.sign_in')}
            </button>
          </form>

          <div className="mt-6 text-center text-[15px] text-slate-700">
            <p>{t('admin.authorized_only')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
