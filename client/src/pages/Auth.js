import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { API_BASE } from '../api';
import { consumeAuthNotice } from '../auth';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUser, faEnvelope, faLock, faEye, faEyeSlash, faCheck } from '@fortawesome/free-solid-svg-icons';
import { handleError, handleSuccess } from '../utils';

const MODES = {
    login: { title: 'Welcome back', sub: 'Log in to see your tracked products.', button: 'Log in', path: '/login', fields: ['email', 'password'] },
    signup: { title: 'Create your account', sub: 'Free, and it takes a minute.', button: 'Create account', path: '/signup', fields: ['name', 'email', 'password'] },
    forgot: { title: 'Reset your password', sub: 'We will email you a reset link.', button: 'Send reset link', path: '/forgot', fields: ['email'] },
    reset: { title: 'Choose a new password', sub: 'Use at least 8 characters.', button: 'Save password', path: '/reset', fields: ['password'] },
};
const INPUTS = { name: ['Name', 'text', 'name', faUser], email: ['Email', 'email', 'email', faEnvelope], password: ['Password', 'password', 'current-password', faLock] };

export default function Auth({ mode }) {
    const { title, sub, button, path, fields } = MODES[mode];
    const [values, setValues] = useState({ name: '', email: '', password: '' });
    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [params] = useSearchParams();
    const navigate = useNavigate();

    useEffect(() => {
        const notice = consumeAuthNotice();
        if (notice) handleError(notice);
    }, []);

    const post = async (url, body) => {
        const res = await fetch(`${API_BASE}${url}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { ...data, ok: res.ok };
    };

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        const body = Object.fromEntries(fields.map((f) => [f, values[f]]));
        if (mode === 'reset') Object.assign(body, { email: params.get('email'), token: params.get('token') });
        try {
            const r = await post(path, body);
            if (!r.ok) return handleError(r.error?.details?.[0]?.message || r.message);
            handleSuccess(r.message);
            if (mode === 'login') {
                localStorage.setItem('token', r.jwtToken);
                localStorage.setItem('loggedInUser', r.name);
                const back = sessionStorage.getItem('dh-return');
                sessionStorage.removeItem('dh-return');
                navigate(back ? `/?q=${encodeURIComponent(back)}` : '/');
            } else if (mode !== 'forgot') navigate('/login');
        } catch {
            handleError('Could not reach the server. Try again.');
        } finally {
            setBusy(false);
        }
    };

    const resend = async () => {
        if (!values.email) return handleError('Enter your email first');
        try {
            const r = await post('/resend', { email: values.email });
            (r.ok ? handleSuccess : handleError)(r.message);
        } catch {
            handleError('Could not reach the server. Try again.');
        }
    };

    return (
        <div className="auth">
            <aside className="auth-side">
                <Link to="/" className="logo">Deal<span>Hunt</span></Link>
                <h2>Never overpay for the same product again.</h2>
                <ul>
                    <li><FontAwesomeIcon icon={faCheck} /> Compare four stores in one search</li>
                    <li><FontAwesomeIcon icon={faCheck} /> Track the price you want</li>
                    <li><FontAwesomeIcon icon={faCheck} /> Get an email when it drops</li>
                </ul>
            </aside>
            <main className="auth-main">
                <Link to="/" className="logo only-mobile">Deal<span>Hunt</span></Link>
                <form className="dialog" onSubmit={submit}>
                    <h1>{title}</h1>
                    <p className="muted">{sub}</p>
                    {fields.map((f) => (
                        <label key={f}>{INPUTS[f][0]}
                            <span className="field">
                                <FontAwesomeIcon icon={INPUTS[f][3]} className="lead" />
                                <input required value={values[f]} autoComplete={f === 'password' && mode === 'signup' ? 'new-password' : INPUTS[f][2]}
                                    type={f === 'password' && show ? 'text' : INPUTS[f][1]} minLength={f === 'password' ? 8 : undefined}
                                    onChange={(e) => setValues({ ...values, [f]: e.target.value })} />
                                {f === 'password' && (
                                    <button type="button" className="eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
                                        <FontAwesomeIcon icon={show ? faEye : faEyeSlash} />
                                    </button>
                                )}
                            </span>
                        </label>
                    ))}
                    <button className="btn hot" disabled={busy}>{busy ? 'Please wait' : button}</button>
                    {mode === 'login' && (
                        <>
                            <div className="split"><Link to="/forgot-password">Forgot password?</Link><button type="button" className="link" onClick={resend}>Resend verification</button></div>
                            <span className="muted center">New here? <Link to="/signup">Create account</Link></span>
                        </>
                    )}
                    {mode !== 'login' && <Link to="/login" className="center">Back to log in</Link>}
                    <Link to="/" className="center muted">Search without an account</Link>
                </form>
            </main>
        </div>
    );
}
