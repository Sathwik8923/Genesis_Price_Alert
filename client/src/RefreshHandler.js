import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { isTokenValid, clearAuth, setAuthNotice } from './auth'

function RefreshHandler({ setIsAuthenticated }) {
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem('token');

        // A leftover token that has already expired must not count as "logged in".
        if (token && !isTokenValid(token)) {
            clearAuth();
            setAuthNotice('Your session expired. Please log in again.');
            setIsAuthenticated(false);
            if (location.pathname !== '/login') {
                navigate('/login', { replace: true });
            }
            return;
        }

        if (token) {
            setIsAuthenticated(true);
            if (location.pathname === '/' ||
                location.pathname === '/login' ||
                location.pathname === '/signup'
            ) {
                navigate('/home', { replace: false });
            }
        } else {
            setIsAuthenticated(false);
        }
    }, [location, navigate, setIsAuthenticated])

    return (
        null
    )
}

export default RefreshHandler
