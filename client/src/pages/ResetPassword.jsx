import { useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { AuthService } from '../utils/api';
import { getTheme } from '../utils/theme';

const PASSWORD_RULES = [
    { label: 'At least 8 characters', test: (value) => value.length >= 8 },
    { label: 'An uppercase letter', test: (value) => /[A-Z]/.test(value) },
    { label: 'A lowercase letter', test: (value) => /[a-z]/.test(value) },
    { label: 'A number', test: (value) => /[0-9]/.test(value) },
];

const ResetPassword = ({ darkMode }) => {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [touched, setTouched] = useState({});
    const [submitted, setSubmitted] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [resetDone, setResetDone] = useState(false);
    const [requestError, setRequestError] = useState('');
    const navigate = useNavigate();
    const { token } = useParams();
    const location = useLocation();
    const t = getTheme(darkMode);

    // Links look like /reset-password/:token; older ones used ?token=
    const resetToken = token || new URLSearchParams(location.search).get('token');

    const passwordError = !password
        ? 'Choose a new password.'
        : PASSWORD_RULES.every(rule => rule.test(password)) ? '' : 'Your password doesn’t meet all the requirements.';
    const confirmError = !confirmPassword
        ? 'Re-enter your new password.'
        : confirmPassword !== password ? 'Passwords don’t match.' : '';
    const errors = { password: passwordError, confirmPassword: confirmError };
    const visibleError = (field) => (touched[field] || submitted) ? errors[field] : '';

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitted(true);

        const firstInvalid = ['password', 'confirmPassword'].find(field => errors[field]);
        if (firstInvalid) {
            document.getElementById(`reset-${firstInvalid}`)?.focus();
            return;
        }

        setIsLoading(true);
        setRequestError('');

        try {
            const result = await AuthService.resetPassword(resetToken, password);
            if (result.success) {
                setResetDone(true);
                setTimeout(() => {
                    navigate('/login', { state: { message: 'Password updated. Sign in with your new password.' } });
                }, 3000);
            } else {
                setRequestError(result.error || 'This reset link is invalid or has expired.');
            }
        } catch (error) {
            console.error('Password reset error:', error);
            setRequestError('Something went wrong. Please try again or request a new link.');
        } finally {
            setIsLoading(false);
        }
    };

    const passwordField = (name, label, value, setValue, describedBy) => (
        <div>
            <label htmlFor={`reset-${name}`} className={t.label}>{label}</label>
            <input
                id={`reset-${name}`}
                type="password"
                autoComplete="new-password"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onBlur={() => setTouched(prev => ({ ...prev, [name]: true }))}
                aria-invalid={!!visibleError(name)}
                aria-describedby={[visibleError(name) && `reset-${name}-error`, describedBy].filter(Boolean).join(' ') || undefined}
                className={`${t.input} ${visibleError(name) ? 'border-red-500' : ''}`}
            />
            {visibleError(name) && <p id={`reset-${name}-error`} className="mt-1 text-sm text-red-600">{visibleError(name)}</p>}
        </div>
    );

    const renderContent = () => {
        if (!resetToken) {
            return (
                <div className="mt-6 rounded-md border border-red-300 px-4 py-3 text-sm" role="alert">
                    <p className="font-medium text-red-600">This reset link is incomplete</p>
                    <p className={`mt-1 ${t.body}`}>Open the link from your email again, or request a new one.</p>
                    <Link to="/forgot-password" className={`mt-3 inline-block ${t.link}`}>Request a new link</Link>
                </div>
            );
        }

        if (resetDone) {
            return (
                <div className={`mt-6 rounded-md border border-l-4 border-l-sbu px-4 py-3 text-sm ${t.border} ${t.surface}`} role="status">
                    <p className={`font-medium ${t.heading}`}>Password updated</p>
                    <p className={`mt-1 ${t.body}`}>Taking you to sign in…</p>
                    <Link to="/login" className={`mt-3 inline-block ${t.link}`}>Sign in now</Link>
                </div>
            );
        }

        return (
            <form onSubmit={handleSubmit} noValidate className={`mt-6 rounded-md border p-5 sm:p-6 ${t.border} ${t.surface}`}>
                {requestError && (
                    <div className="mb-4 rounded-md border border-red-300 px-3 py-2 text-sm" role="alert">
                        <p className="text-red-600">{requestError}</p>
                        <Link to="/forgot-password" className={`mt-1 inline-block ${t.link}`}>Request a new link</Link>
                    </div>
                )}

                {passwordField('password', 'New password', password, setPassword, 'reset-rules')}
                <ul id="reset-rules" className="mt-2 space-y-1 text-xs" aria-label="Password requirements">
                    {PASSWORD_RULES.map(rule => {
                        const met = rule.test(password);
                        return (
                            <li key={rule.label} className={`flex items-center gap-2 ${met ? t.heading : t.muted}`}>
                                <span aria-hidden="true" className={`flex size-3.5 items-center justify-center rounded-full border text-[9px] ${met ? 'border-sbu bg-sbu text-white' : t.border}`}>
                                    {met ? '✓' : ''}
                                </span>
                                {rule.label}
                                <span className="sr-only">{met ? '(met)' : '(not met)'}</span>
                            </li>
                        );
                    })}
                </ul>

                <div className="mt-4">
                    {passwordField('confirmPassword', 'Confirm new password', confirmPassword, setConfirmPassword)}
                </div>

                <button type="submit" disabled={isLoading} className={`mt-5 w-full ${t.btn.primary} py-2.5`}>
                    {isLoading ? 'Updating…' : 'Update password'}
                </button>
            </form>
        );
    };

    return (
        <div className={`min-h-screen ${t.page}`}>
            <div className="max-w-md mx-auto px-4 sm:px-6 py-12 md:py-16">
                <Link to="/login" className={`text-sm hover:underline ${t.muted}`}>← Sign in</Link>
                <h1 className={`mt-3 text-2xl md:text-3xl font-semibold tracking-tight ${t.heading}`}>Choose a new password</h1>
                <p className={`mt-1 ${t.body}`}>Reset links work once and expire 1 hour after they’re sent.</p>
                {renderContent()}
            </div>
        </div>
    );
};

export default ResetPassword;
