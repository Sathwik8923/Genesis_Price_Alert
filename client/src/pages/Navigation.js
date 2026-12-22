import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';

const Navigation = () => {
    const token = localStorage.getItem('token');
    const user = localStorage.getItem('loggedInUser') || 'You';
    const [open, setOpen] = useState(false);
    const { pathname } = useLocation();
    useEffect(() => setOpen(false), [pathname]);
    const logout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('loggedInUser');
        window.location.assign('/');
    };
    return (
        <nav className="nav">
            <Link to="/" className="logo">Deal<span>Hunt</span></Link>
            <div className="navlinks">
                <NavLink to="/" end>Home</NavLink>
                <a href="/#how">How it works</a>
                <a href="/#faq">FAQ</a>
            </div>
            {token ? (
                <div className="profile" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
                    <button className="avatar" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen(!open)}>
                        <b>{user.charAt(0).toUpperCase()}</b><span>{user.split(' ')[0]}</span>▾
                    </button>
                    {open && (
                        <div className="menu">
                            <p>Signed in as<strong>{user}</strong></p>
                            <Link to="/tracked">Tracked products</Link>
                            <Link to="/price-alerts">Price alerts</Link>
                            <button onClick={logout}>Log out</button>
                        </div>
                    )}
                </div>
            ) : (
                <div className="authlinks">
                    <Link to="/login" className="btn ghost">Log in</Link>
                    <Link to="/signup" className="btn hot">Sign up</Link>
                </div>
            )}
        </nav>
    );
};

export default Navigation;
