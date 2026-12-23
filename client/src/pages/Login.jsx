import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { getTheme } from '../utils/theme';

const validateField = (name, value) => {
  if (name === 'email') {
    if (!value) return 'Enter your email.';
    return /\S+@\S+\.\S+/.test(value) ? '' : 'Enter a valid email address.';
  }
  if (name === 'password') return value ? '' : 'Enter your password.';
  return '';
};

const Login = ({ darkMode, login }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const location = useLocation();
  const t = getTheme(darkMode);

  // Set by the reservation flow and by registration when they redirect here
  const reservationPending = location.state?.reservationPending || false;
  const registrationMessage = location.state?.message || '';

  // Session timeout redirects arrive with ?expired=1 or a localStorage flag
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const expired = params.get('expired');

    if (expired === '1' || localStorage.getItem('sessionExpired') === 'true') {
      toast.warning('Your session expired. Please sign in again.', { position: 'top-center', autoClose: 5000 });
      localStorage.removeItem('sessionExpired');
      // Drop the parameter so a refresh doesn't show the message again
      if (expired === '1') {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, [location]);

  const errors = {
    email: validateField('email', email),
    password: validateField('password', password),
  };
  const visibleError = (field) => (touched[field] || submitted) ? errors[field] : '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);

    const firstInvalid = ['email', 'password'].find(field => errors[field]);
    if (firstInvalid) {
      document.getElementById(`login-${firstInvalid}`)?.focus();
      return;
    }

    setIsLoading(true);
    setLoginError('');

    try {
      const redirectPath = location.state?.from || '/dashboard';
      // login() returns true on success, otherwise the server's error message (or false)
      const result = await login(email, password, redirectPath, reservationPending, rememberMe);
      if (result !== true) {
        setLoginError(typeof result === 'string' ? result : 'Sign in failed. Please try again.');
      }
    } catch (error) {
      console.error('Login error:', error);
      setLoginError('Sign in failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass = (field) => `${t.input} ${visibleError(field) ? 'border-red-500' : ''}`;

  return (
    <div className={`min-h-screen ${t.page}`}>
      <ToastContainer />
      <div className="max-w-md mx-auto px-4 sm:px-6 py-12 md:py-16">
        <h1 className={`text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Sign in</h1>
        <p className={`mt-1 ${t.body}`}>Use the email and password for your ParkWise account.</p>

        {reservationPending && (
          <div className={`mt-6 rounded-md border border-l-4 border-l-sbu px-4 py-3 text-sm ${t.border} ${t.surface}`} role="status">
            <p className={`font-medium ${t.heading}`}>Sign in to finish your reservation</p>
            <p className={t.body}>We’ve kept the lot and times you picked.</p>
          </div>
        )}
        {registrationMessage && (
          <div className={`mt-6 rounded-md border border-l-4 border-l-sbu px-4 py-3 text-sm ${t.border} ${t.surface}`} role="status">
            <p className={t.heading}>{registrationMessage}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className={`mt-6 rounded-md border p-5 sm:p-6 ${t.border} ${t.surface}`}>
          {loginError && (
            <p className="mb-4 rounded-md border border-red-300 px-3 py-2 text-sm text-red-600" role="alert">{loginError}</p>
          )}

          <div>
            <label htmlFor="login-email" className={t.label}>Email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched(prev => ({ ...prev, email: true }))}
              aria-invalid={!!visibleError('email')}
              aria-describedby={visibleError('email') ? 'login-email-error' : undefined}
              className={inputClass('email')}
            />
            {visibleError('email') && <p id="login-email-error" className="mt-1 text-sm text-red-600">{visibleError('email')}</p>}
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-baseline justify-between">
              <label htmlFor="login-password" className={`text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Password</label>
              <Link to="/forgot-password" className={t.link}>Forgot password?</Link>
            </div>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setTouched(prev => ({ ...prev, password: true }))}
              aria-invalid={!!visibleError('password')}
              aria-describedby={visibleError('password') ? 'login-password-error' : undefined}
              className={inputClass('password')}
            />
            {visibleError('password') && <p id="login-password-error" className="mt-1 text-sm text-red-600">{visibleError('password')}</p>}
          </div>

          <label className={`mt-4 flex items-center gap-2 text-sm ${t.body}`}>
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="size-4 rounded accent-sbu"
            />
            Keep me signed in for 30 days
          </label>

          <button type="submit" disabled={isLoading} className={`mt-5 w-full ${t.btn.primary} py-2.5`}>
            {isLoading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className={`mt-6 text-sm ${t.body}`}>
          New to ParkWise? <Link to="/register" className={t.link}>Create an account</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
