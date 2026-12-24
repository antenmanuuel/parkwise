// NOTE: format taken from Login.jsx
// TP: this .jsx file's code was manipulated, optimized, and contributed to by ChatGPT (after the initial was written by Student) to provide clarity on bugs, modularize, and optimize/provide better solutions during the coding process. 
// It was prompted to take the initial iteration/changes and modify/optimize it to adapt for more concise techniques to achieve the desired functionalities.
// It was also prompted to explain all changes in detail (completely studied/understood by the student) before the AI's changes were added to the code file. 
// Additionally, ChatGPT (with project and code context) modified the initial/previous iteration of code to be maximized for code readability as well as descriptive comments (for Instructor understanding). 
// It can be credited that AI played a crucial role in heavily contributing/modifying/optimizing this entire file's code (after the initial changes were written by Student). 
// Commits and pushes are executed after the final version have been made for the specific implementation changes during that coding session. 
// Thus, We can properly credit ChatGPT with the final version for this code file. 

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthService } from '../utils/api';
import { EMAIL_ENABLED } from '../utils/features';
import { getTheme } from '../utils/theme';

// Same message whether or not the email exists, so the form can't be used to find accounts
const SENT_MESSAGE = EMAIL_ENABLED
  ? 'If an account uses that email, we’ve sent a link to reset your password. It expires in 1 hour.'
  : 'If an account uses that email, its reset link is printed in the server’s terminal. It expires in 1 hour.';

const validateEmail = (value) => {
  if (!value) return 'Enter your email.';
  return /\S+@\S+\.\S+/.test(value) ? '' : 'Enter a valid email address.';
};

const ForgotPassword = ({ darkMode }) => {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const t = getTheme(darkMode);

  const error = validateEmail(email);
  const visibleError = (touched || submitted) ? error : '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (error) {
      document.getElementById('forgot-email')?.focus();
      return;
    }

    setIsLoading(true);
    try {
      await AuthService.requestPasswordReset(email);
    } catch (requestError) {
      console.error('Password reset request error:', requestError);
    } finally {
      // Show the same confirmation on success or failure
      setSent(true);
      setIsLoading(false);
    }
  };

  return (
    <div className={`min-h-screen ${t.page}`}>
      <div className="max-w-md mx-auto px-4 sm:px-6 py-12 md:py-16">
        <Link to="/login" className={`text-sm hover:underline ${t.muted}`}>← Sign in</Link>
        <h1 className={`mt-3 text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Reset your password</h1>
        <p className={`mt-1 ${t.body}`}>{EMAIL_ENABLED
          ? 'Enter the email on your account and we’ll send you a reset link.'
          : 'Email is turned off for now, so the reset link is printed in the server’s terminal.'}</p>

        {sent ? (
          <div className={`mt-6 rounded-md border border-l-4 border-l-sbu px-4 py-3 text-sm ${t.border} ${t.surface}`} role="status">
            <p className={`font-medium ${t.heading}`}>{EMAIL_ENABLED ? 'Check your email' : 'Check the server’s terminal'}</p>
            <p className={`mt-1 ${t.body}`}>{SENT_MESSAGE}</p>
            <div className="mt-3 flex gap-4">
              <Link to="/login" className={t.link}>Back to sign in</Link>
              <button type="button" onClick={() => setSent(false)} className={t.action}>Use a different email</button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className={`mt-6 rounded-md border p-5 sm:p-6 ${t.border} ${t.surface}`}>
            <label htmlFor="forgot-email" className={t.label}>Email</label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={!!visibleError}
              aria-describedby={visibleError ? 'forgot-email-error' : undefined}
              className={`${t.input} ${visibleError ? 'border-red-500' : ''}`}
            />
            {visibleError && <p id="forgot-email-error" className="mt-1 text-sm text-red-600">{visibleError}</p>}

            <button type="submit" disabled={isLoading} className={`mt-5 w-full ${t.btn.primary} py-2.5`}>
              {isLoading ? 'Sending…' : EMAIL_ENABLED ? 'Send reset link' : 'Get reset link'}
            </button>
          </form>
        )}

        <p className={`mt-6 text-sm ${t.body}`}>
          Remembered it? <Link to="/login" className={t.link}>Sign in</Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
