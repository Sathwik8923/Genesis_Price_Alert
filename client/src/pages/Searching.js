import { API_BASE } from "../api";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMagnifyingGlass, faArrowLeft, faBell, faCheck } from '@fortawesome/free-solid-svg-icons';
import Landing from "./Landing";
import { formatPrice } from "../utils";

const STORES = ['Amazon', 'Flipkart', 'Croma', 'Reliance Digital'];
const EXAMPLES = ['Samsung Galaxy S25', 'OnePlus Nord CE6 Lite', 'iPhone 16', 'Sony WH-1000XM5'];
const cache = new Map(); // search results kept while the tab stays open; lost on refresh

const TrackModal = ({ detail, onConfirm, onCancel }) => {
    const [targetPrice, setTargetPrice] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = () => {
        const price = Number(targetPrice);
        if (!targetPrice || isNaN(price) || price <= 0) {
            setError('Please enter a valid price greater than 0');
            return;
        }
        if (price >= detail.price) {
            setError(`Target must be lower than the current price (${formatPrice(detail.price)})`);
            return;
        }
        onConfirm(price);
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
                <h2 className="text-xl font-bold text-[#1b1747] mb-1">Set Target Price</h2>
                <p className="text-slate-500 text-sm mb-5 font-medium">
                    We'll alert you when <span className="text-[#1b1747] font-bold line-clamp-1">{detail.title}</span> drops to your target.
                </p>

                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 mb-5 flex items-center justify-between">
                    <span className="text-slate-600 font-semibold text-sm">Current Price</span>
                    <span className="text-2xl font-extrabold text-[#1b1747]">{formatPrice(detail.price)}</span>
                </div>

                <label className="block text-sm font-bold text-slate-700 mb-2">Your Target Price (₹)</label>
                <input
                    type="number" inputMode="numeric" min="1" max={detail.price - 1}
                    placeholder={`e.g. ${Math.floor(detail.price * 0.85)}`}
                    value={targetPrice}
                    onChange={(e) => { setTargetPrice(e.target.value); setError(''); }}
                    onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                    className="w-full border-2 border-slate-200 focus:border-[#6d4aff] rounded-xl px-4 py-3 text-lg font-bold outline-none transition-colors mb-1"
                    autoFocus
                />
                {error && <p className="text-red-500 text-sm font-semibold mt-1 mb-3">{error}</p>}

                <div className="flex gap-3 mt-5">
                    <button
                        onClick={onCancel}
                        className="flex-1 border-2 border-slate-200 text-slate-600 hover:border-slate-400 py-3 rounded-xl font-bold transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSubmit}
                        className="flex-1 bg-[#6d4aff] hover:bg-indigo-600 text-white py-3 rounded-xl font-bold transition-colors"
                    >
                        Start Tracking
                    </button>
                </div>
            </div>
        </div>
    );
};

const Searching = () => {
    const [params] = useSearchParams();
    const q = (params.get('q') || '').trim();
    const navigate = useNavigate();
    const [name, setName] = useState(q);
    const [details, setDetails] = useState(() => cache.get(q) || []);
    const [isPending, setIsPending] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [trackingModal, setTrackingModal] = useState(null);
    const [askAccount, setAskAccount] = useState(false);
    const [sortBy, setSortBy] = useState('relevance');
    const [store, setStore] = useState('All');
    const first = useRef(true);

    useEffect(() => {
        // a refresh starts from a clean homepage, while back and forward keep the results
        if (first.current) {
            first.current = false;
            const nav = performance.getEntriesByType('navigation')[0];
            if (q && nav && nav.type === 'reload') {
                navigate('/', { replace: true });
                return;
            }
        }
        setName(q);
        setStore('All');
        setSortBy('relevance');
        setErrorMsg('');
        if (!q) { setDetails([]); setIsPending(false); return; }
        if (cache.has(q)) { setDetails(cache.get(q)); setIsPending(false); return; }
        let stale = false;
        setDetails([]);
        setIsPending(true);
        window.scrollTo({ top: 0 });
        fetch(`${API_BASE}/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: q }) })
            .then(async (r) => {
                const data = await r.json();
                try { data.status = JSON.parse(r.headers.get('X-Store-Status') || '{}'); } catch { /* header is optional */ }
                return data;
            })
            .then((data) => {
                if (stale) return;
                if (data.error) setErrorMsg(data.error);
                else if (!data.length) setErrorMsg('No products found. Try a different search term.');
                else { cache.set(q, data); setDetails(data); }
            })
            .catch(() => !stale && setErrorMsg("Couldn't reach the DealHunt server. Make sure it is running, then try again."))
            .finally(() => !stale && setIsPending(false));
        return () => { stale = true; };
    }, [q, navigate]);

    const go = (text) => {
        const value = (text || '').trim();
        if (!value) return setErrorMsg('Type a product to search for.');
        navigate(`/?q=${encodeURIComponent(value)}`);
    };

    const shown = useMemo(() => (sortBy === 'price' ? [...details].sort((a, b) => a.price - b.price) : details), [details, sortBy]);

    const openTrackModal = (detail) => {
        if (!localStorage.getItem('token')) return setAskAccount(true);
        setTrackingModal(detail);
    };
    const needAccount = (path) => {
        sessionStorage.setItem('dh-return', q); // so you land back on these results after logging in
        navigate(path);
    };

    const handleTrackConfirm = async (targetPrice) => {
        const detail = trackingModal;
        setTrackingModal(null);
        const token = localStorage.getItem("token");

        try {
            const responseTrack = await fetch(`${API_BASE}/track`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({ detail, target_price: targetPrice })
            });
            const data = await responseTrack.json();
            if (responseTrack.ok) {
                toast.success("🎯 Price tracking active!");
            } else {
                toast.error(data.message || "Tracking failed");
            }
        } catch (err) {
            toast.error("Something went wrong. Please try again.");
        }
    };

    const visible = shown.filter((d) => store === 'All' || d.website === store);
    const best = STORES.map((s) => ({ store: s, price: Math.min(...details.filter((d) => d.website === s).map((d) => d.price)) }));
    const lowest = Math.min(...details.map((d) => d.price));

    const bar = (
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); go(name); }}>
            <FontAwesomeIcon icon={faMagnifyingGlass} />
            <input aria-label="Product name" placeholder="Search for a product" value={name}
                onChange={(e) => { setName(e.target.value); setErrorMsg(''); }} />
            <button className="btn hot" disabled={isPending}>{isPending ? 'Searching' : 'Search'}</button>
        </form>
    );

    return (
        <>
            {trackingModal && <TrackModal detail={trackingModal} onConfirm={handleTrackConfirm} onCancel={() => setTrackingModal(null)} />}

            {!q ? (
                <>
                    <section className="hero">
                        <div className="hero-text">
                            <span className="eyebrow">Amazon · Flipkart · Croma · Reliance Digital</span>
                            <h1>Hunt the <em>best price</em> before you pay</h1>
                            <p>Search once, compare four stores, and get an email when your price arrives. Searching is free and needs no account.</p>
                            {bar}
                            {errorMsg && <p className="error" role="alert">{errorMsg}</p>}
                            <div className="chips"><span>Try</span>{EXAMPLES.map((x) => <button key={x} className="chip" onClick={() => go(x)}>{x}</button>)}</div>
                        </div>
                        <div className="visual" aria-hidden="true">
                            <div className="vcard">
                                <small>Example price tracker</small>
                                <div className="vrow"><strong>₹49,999</strong><span className="drop">9% below usual</span></div>
                                <svg viewBox="0 0 300 110"><line x1="0" y1="78" x2="300" y2="78" className="target" />
                                    <path className="area" d="M0 20 C40 22 70 30 100 36 S160 40 190 62 S250 84 300 88 V110 H0Z" />
                                    <path className="line" d="M0 20 C40 22 70 30 100 36 S160 40 190 62 S250 84 300 88" /></svg>
                                <ul><li><i style={{ background: '#ff9900' }} />Amazon<b>₹49,999</b></li><li><i style={{ background: '#2874f0' }} />Flipkart<b>₹51,499</b></li><li><i style={{ background: '#12daa8' }} />Croma<b>₹52,990</b></li></ul>
                            </div>
                            <div className="vchip a"><FontAwesomeIcon icon={faBell} /> Alert sent to your inbox</div>
                            <div className="vchip b"><FontAwesomeIcon icon={faCheck} /> Target ₹50,000 reached</div>
                        </div>
                    </section>
                    <Landing onPick={go} />
                </>
            ) : (
                <>
                    <section className="rhead">
                        <Link to="/" className="back"><FontAwesomeIcon icon={faArrowLeft} /> Back to home</Link>
                        <h1>{isPending ? 'Searching for ' : 'Results for '}<em>“{q}”</em></h1>
                        {bar}
                        {errorMsg && <p className="error" role="alert">{errorMsg}</p>}
                    </section>

                    {isPending && (
                        <section className="wrap loading" aria-live="polite">
                            <div className="checking">{STORES.map((s, i) => <span key={s} style={{ animationDelay: `${i * 0.35}s` }}>{s}</span>)}</div>
                            <p className="muted">Checking every store for you. This can take up to 30 seconds.</p>
                            <div className="results">{[1, 2, 3, 4].map((i) => <div key={i} className="card skeleton" />)}</div>
                        </section>
                    )}

                    {!isPending && details.length > 0 && (
                        <section className="wrap">
                            <div className="board">
                                {best.map((b) => (
                                    <button key={b.store} disabled={!Number.isFinite(b.price)} aria-pressed={store === b.store}
                                        className={b.price === lowest ? 'win' : ''} onClick={() => setStore(store === b.store ? 'All' : b.store)}>
                                        <span>{b.store}</span>
                                        <strong>{Number.isFinite(b.price) ? formatPrice(b.price) : 'No result'}</strong>
                                        {b.price === lowest && <em>Lowest listed</em>}
                                    </button>
                                ))}
                            </div>
                            <div className="toolbar">
                                <span className="muted">{visible.length} results{store !== 'All' && ` from ${store}`}</span>
                                {store !== 'All' && <button className="chip" onClick={() => setStore('All')}>Show all stores</button>}
                                <select aria-label="Sort results" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                                    <option value="relevance">Best match</option>
                                    <option value="price">Price: low to high</option>
                                </select>
                            </div>
                            {Object.entries(details.status || {}).filter(([, v]) => v === 'failed').length > 0 && (
                                <p className="notice warn" role="status">
                                    Couldn't reach {Object.entries(details.status).filter(([, v]) => v === 'failed').map(([k]) => k).join(', ')} right now. Showing the other stores.
                                </p>
                            )}
                            {!localStorage.getItem('token') && <p className="notice">Tracking prices needs a registered account. Searching stays free for everyone.</p>}
                            <div className="results">
                                {visible.map((d, i) => (
                                    <article className="card" key={`${d.link}-${i}`} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                                        <div className="shot"><img src={d.image} alt="" loading="lazy" /><span className={`tag s-${d.website.split(' ')[0]}`}>{d.website}</span></div>
                                        <h3 title={d.title}>{d.title}</h3>
                                        <strong>{formatPrice(d.price)}</strong>
                                        <div className="actions">
                                            <button className="btn hot" onClick={() => openTrackModal(d)}>Track price</button>
                                            <a className="btn" href={d.link} target="_blank" rel="noreferrer">View deal</a>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </section>
                    )}
                </>
            )}

            {askAccount && (
                <div className="overlay" onClick={() => setAskAccount(false)}>
                    <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="need" onClick={(e) => e.stopPropagation()}>
                        <span className="badge"><FontAwesomeIcon icon={faBell} /></span>
                        <h2 id="need">Register to track this price</h2>
                        <p className="muted">Tracking is for registered users. Create an account, verify your email, and we will alert you when the price drops.</p>
                        <button autoFocus className="btn hot" onClick={() => needAccount('/signup')}>Create account</button>
                        <button className="btn" onClick={() => needAccount('/login')}>Log in</button>
                        <button className="link" onClick={() => setAskAccount(false)}>Keep browsing</button>
                    </div>
                </div>
            )}
        </>
    );
};

export default Searching;
