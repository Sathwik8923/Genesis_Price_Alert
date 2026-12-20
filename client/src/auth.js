import { API_BASE } from './api';

const TOKEN_KEY = 'token';
const USER_KEY = 'loggedInUser';
const NOTICE_KEY = 'authNotice';

const decodePayload = (token) => {
    try {
        const part = token.split('.')[1];
        return JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    } catch (_) {
        return null;
    }
};

// true only if the token is well-formed and its "exp" time is still in the future
export const isTokenValid = (token) => {
    if (!token) return false;
    const payload = decodePayload(token);
    if (!payload || !payload.exp) return false;
    return payload.exp * 1000 > Date.now();
};

export const clearAuth = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
};

// a one-time message to show on the login page after we log the user out
export const setAuthNotice = (message) => sessionStorage.setItem(NOTICE_KEY, message);
export const consumeAuthNotice = () => {
    const message = sessionStorage.getItem(NOTICE_KEY);
    if (message) sessionStorage.removeItem(NOTICE_KEY);
    return message;
};

export const forceLogout = (message) => {
    clearAuth();
    if (message) setAuthNotice(message);
    window.location.replace('/login'); // full reload also resets all in-memory state
};

// If our own API ever answers 401 while we hold a token, the session is dead
// (expired, deleted account, or the server's JWT_SECRET changed): log out cleanly.
export const installAuthInterceptor = () => {
    if (window.__authInterceptorInstalled) return;
    window.__authInterceptorInstalled = true;

    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
        const response = await originalFetch(input, init);
        if (response.status === 401 && localStorage.getItem(TOKEN_KEY)) {
            const url = typeof input === 'string' ? input : (input && input.url) || '';
            const isOurApi = API_BASE ? url.startsWith(API_BASE) : url.startsWith('/');
            if (isOurApi) forceLogout('Your session expired. Please log in again.');
        }
        return response;
    };
};
