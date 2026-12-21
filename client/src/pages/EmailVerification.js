import { API_BASE } from "../api";
import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheckCircle, faTimesCircle, faSpinner, faPaperPlane, faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { handleError, handleSuccess } from '../utils';
import { ToastContainer } from 'react-toastify';

function EmailVerification() {
    const [searchParams] = useSearchParams();
    const email = searchParams.get('email');
    const token = searchParams.get('token');

    const [status, setStatus] = useState(email && token ? 'form' : 'error');
    const [password, setPassword] = useState('');
    const [isResending, setIsResending] = useState(false);

    const handleVerify = async (e) => {
        e.preventDefault();
        setStatus('verifying');
        try {
            const response = await fetch(`${API_BASE}/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, token, password })
            });
            const result = await response.json();
            if (result.success) {
                setStatus('success');
            } else if (result.message?.startsWith('Wrong password')) {
                handleError(result.message);
                setStatus('form');
            } else {
                setStatus('error');
            }
        } catch (err) {
            handleError('Something went wrong. Please try again.');
            setStatus('form');
        }
    };

    const handleResend = async () => {
        setIsResending(true);
        try {
            const response = await fetch(`${API_BASE}/resend`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });
            const result = await response.json();

            if (response.ok) {
                handleSuccess("Verification link sent to your email!");
            } else {
                handleError(result.message || "Failed to resend link");
            }
        } catch (err) {
            handleError("An error occurred. Please try again.");
        } finally {
            setIsResending(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-6 bg-[#0f172a] font-['Plus_Jakarta_Sans'] text-center">
            <div className="bg-white/85 backdrop-blur-xl border border-white/30 rounded-[28px] w-full max-w-[500px] p-10 md:p-14 shadow-2xl">

                {status === 'form' && (
                    <form onSubmit={handleVerify} className="flex flex-col gap-4">
                        <h1 className="text-2xl font-bold text-slate-800">Verify your email</h1>
                        <p className="text-slate-600 font-medium">Enter the password you signed up with.</p>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Password"
                            required
                            className="w-full border-2 border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-3 outline-none"
                        />
                        <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-6 py-3 font-bold">
                            Verify
                        </button>
                        <Link to="/forgot-password" className="text-emerald-600 font-bold text-sm">
                            I didn't sign up, or forgot it
                        </Link>
                    </form>
                )}

                {status === 'verifying' && (
                    <>
                        <FontAwesomeIcon icon={faSpinner} className="text-emerald-500 text-6xl mb-6 animate-spin" />
                        <h1 className="text-2xl font-bold mb-2 text-slate-800">Verifying your email...</h1>
                    </>
                )}

                
                {status === 'success' && (
                    <div className="flex flex-col items-center justify-center w-full"> 
                        {/* Success Icon */}
                        <FontAwesomeIcon icon={faCheckCircle} className="text-emerald-500 text-6xl mb-6" />

                        {/* Success Message */}
                        <h1 className="text-2xl font-bold mb-2 text-slate-800">Verification Success!</h1>
                        <p className="text-slate-600 mb-8 font-medium max-w-xs mx-auto">
                            Your account is now active. You can start tracking prices.
                        </p>

                        
                        <div className="flex justify-center w-full"> 
                            <Link
                                to="/login"
                                className="group flex items-center gap-2 text-slate-800 font-bold hover:text-emerald-600 transition-all duration-300 no-underline"
                            >
                                <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center transition-all duration-300 group-hover:bg-[#10b981] group-hover:scale-110 shadow-sm">
                                    <FontAwesomeIcon
                                        icon={faArrowLeft}
                                        className="text-white text-lg transform group-hover:-translate-x-1 transition-transform"
                                    />
                                </div>
                            </Link>
                        </div>
                    </div>
                )}

              
                {status === 'error' && (
                    <div className="flex flex-col items-center justify-center w-full">
                        <FontAwesomeIcon icon={faTimesCircle} className="text-red-500 text-6xl mb-6" />
                        <h1 className="text-2xl font-bold mb-2 text-slate-800">Verification Failed</h1>
                        <p className="text-slate-600 mb-8 font-medium">
                            The link is invalid or has expired. This can happen if you've already verified or requested a newer link.
                        </p>

                        <div className="flex flex-col items-center gap-4 w-full">
                            <button
                                onClick={handleResend}
                                disabled={isResending}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-6 py-4 font-bold flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50 w-full max-w-sm"
                            >
                                <FontAwesomeIcon
                                    icon={isResending ? faSpinner : faPaperPlane}
                                    className={isResending ? "animate-spin" : ""}
                                />
                                {isResending ? "Sending..." : "Resend Verification Link"}
                            </button>

                            <div className="flex justify-center w-full mt-2">
                                <Link
                                    to="/login"
                                    className="group flex items-center gap-2 text-slate-800 font-bold hover:text-emerald-600 transition-all duration-300 no-underline"
                                >
                                    <div className="w-10 h-10 rounded-full bg-black flex items-center justify-center transition-all duration-300 group-hover:bg-[#10b981] group-hover:scale-110 shadow-sm">
                                        <FontAwesomeIcon
                                            icon={faArrowLeft}
                                            className="text-white text-lg transform group-hover:-translate-x-1 transition-transform"
                                        />
                                    </div>
                                </Link>
                            </div>
                        </div>
                    </div>
                )}
            </div>
            <ToastContainer />
        </div>
    );
}

export default EmailVerification;