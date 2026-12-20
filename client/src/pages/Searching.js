import { API_BASE } from "../api";
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { formatPrice } from "../utils";

const STORES = ['Amazon', 'Flipkart', 'Croma', 'Reliance Digital'];
// Example searches shown as clickable chips. Edit this list to products that return good results in all stores.
const EXAMPLES = ['Samsung Galaxy S25', 'OnePlus Nord CE6 Lite', 'iPhone 16', 'Sony WH-1000XM5'];
const STEPS = [
    { title: 'Search once', text: 'We check Amazon, Flipkart, Croma and Reliance Digital for you.' },
    { title: 'Set a target price', text: 'Track any product and tell us the price you are waiting for.' },
    { title: 'Get an email', text: 'Prices are re-checked every 30 minutes. When one reaches your target, you get an email.' },
];

const storeClass = (website) => `dh-store-${String(website).toLowerCase().replace(/[^a-z]/g, '')}`;

// ✅ Inline modal — no prompt() or alert() anywhere
const TrackModal = ({ detail, onConfirm, onCancel }) => {
    const [targetPrice, setTargetPrice] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = () => {
        const price = Number(targetPrice);
        if (!targetPrice || isNaN(price) || price <= 0) {
            setError('Please enter a valid price greater than 0');
            return;
        }
        onConfirm(price);
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
            <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
                <h2 className="text-xl font-bold text-[#0f172a] mb-1">Set Target Price</h2>
                <p className="text-slate-500 text-sm mb-5 font-medium">
                    We'll alert you when <span className="text-[#0f172a] font-bold line-clamp-1">{detail.title}</span> drops to your target.
                </p>

                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-5 flex items-center justify-between">
                    <span className="text-slate-600 font-semibold text-sm">Current Price</span>
                    <span className="text-2xl font-extrabold text-[#0f172a]">{formatPrice(detail.price)}</span>
                </div>

                <label className="block text-sm font-bold text-slate-700 mb-2">Your Target Price (₹)</label>
                <input
                    type="number"
                    placeholder={`e.g. ${Math.floor(detail.price * 0.85)}`}
                    value={targetPrice}
                    onChange={(e) => { setTargetPrice(e.target.value); setError(''); }}
                    onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                    className="w-full border-2 border-slate-200 focus:border-[#10b981] rounded-xl px-4 py-3 text-lg font-bold outline-none transition-colors mb-1"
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
                        className="flex-1 bg-[#10b981] hover:bg-emerald-600 text-white py-3 rounded-xl font-bold transition-colors"
                    >
                        Start Tracking
                    </button>
                </div>
            </div>
        </div>
    );
};

const Searching = () => {
    const [name, setName] = useState('');
    const [details, setDetails] = useState([]);
    const [isPending, setIsPending] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [trackingModal, setTrackingModal] = useState(null);
    const [sortBy, setSortBy] = useState('relevance'); // 'relevance' (server order) | 'price'
    const navigate = useNavigate();

    const runSearch = async (query) => {
        const q = (query || '').trim();
        if (!q) {
            setErrorMsg('Please enter something to search !');
            return;
        }
        setErrorMsg('');
        setIsPending(true);
        try {
            const response = await fetch(`${API_BASE}/search`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: q })
            });
            const data = await response.json();
            if (data.error) {
                setErrorMsg(data.error);
            } else {
                setDetails(data);
                setSortBy('relevance');
                if (data.length === 0) setErrorMsg('No products found. Try a different search term.');
            }
        } catch (err) {
            setErrorMsg('Something went wrong. Please try again.');
        } finally {
            setIsPending(false);
        }
    };

    const handleClick = () => runSearch(name);

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') handleClick();
    };

    const pickExample = (example) => {
        setName(example);
        runSearch(example);
    };

    // The server already returns the best matches of every store first.
    // "Price" only re-orders a copy for display.
    const shown = useMemo(
        () => (sortBy === 'price' ? [...details].sort((a, b) => a.price - b.price) : details),
        [details, sortBy]
    );

    const openTrackModal = (detail) => {
        const token = localStorage.getItem("token");
        if (!token) {
            toast.info("Sign in to track price drops!");
            navigate('/login');
            return;
        }
        setTrackingModal(detail);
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

    return (
        <div className="dh-hero">
            {trackingModal && (
                <TrackModal
                    detail={trackingModal}
                    onConfirm={handleTrackConfirm}
                    onCancel={() => setTrackingModal(null)}
                />
            )}

            <div className="text-center mb-10">
                <h1 className="text-2xl md:text-4xl font-semibold text-[#0f172a] tracking-tight mb-4">
                    Find the <span className="text-[#10b981]">Best Price</span> in Seconds
                </h1>
                <p className="text-lg md:text-xl font-semibold text-slate-600 max-w-2xl mx-auto">
                    Compare prices across Amazon, Flipkart, Croma and Reliance Digital, then get an email when a price drops.
                </p>
            </div>

            <div className="dh-search-container">
                <div className="dh-search-box">
                    <input
                        type="text"
                        placeholder="Search electronics (e.g. Samsung Galaxy S25, Sony WH-1000XM5)..."
                        value={name}
                        onChange={(e) => {
                            setName(e.target.value);
                            if (errorMsg) setErrorMsg('');
                        }}
                        onKeyDown={handleKeyDown}
                    />
                    <button className="dh-search-btn" onClick={handleClick} disabled={isPending}>
                        {isPending ? 'Searching...' : 'Search'}
                    </button>
                </div>
                {errorMsg && <div className="dh-search-error">{errorMsg}</div>}
            </div>

            <div className="dh-stores">
                <span>Compares</span>
                {STORES.map((store) => (
                    <span key={store} className="dh-store-pill">{store}</span>
                ))}
            </div>

            {isPending && (
                <p className="dh-loading-note">Checking all four stores. This can take up to 30 seconds.</p>
            )}

            {details.length === 0 && !isPending && (
                <>
                    <div className="dh-examples">
                        <span>Try:</span>
                        {EXAMPLES.map((example) => (
                            <button key={example} type="button" className="dh-chip" onClick={() => pickExample(example)}>
                                {example}
                            </button>
                        ))}
                    </div>

                    <div className="dh-steps">
                        {STEPS.map((step, i) => (
                            <div className="dh-step" key={step.title}>
                                <div className="dh-step-num">{i + 1}</div>
                                <h3>{step.title}</h3>
                                <p>{step.text}</p>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {details.length > 0 && (
                <div className="dh-results-bar">
                    <span>{details.length} results</span>
                    <div className="dh-sort">
                        <span>Sort by</span>
                        <button type="button" className={sortBy === 'relevance' ? 'active' : ''} onClick={() => setSortBy('relevance')}>
                            Best match
                        </button>
                        <button type="button" className={sortBy === 'price' ? 'active' : ''} onClick={() => setSortBy('price')}>
                            Price: low to high
                        </button>
                    </div>
                </div>
            )}

            <div className="dh-grid">
                {shown.map((detail, index) => (
                    <div className="dh-card" key={`${detail.link}-${index}`}>
                        <img src={detail.image} className="dh-card-img" alt={detail.title} />
                        <div className="dh-card-content">
                            <div className="dh-card-title">{detail.title}</div>
                            <div className="dh-card-price">{formatPrice(detail.price)}</div>
                            <span className={`dh-store-badge ${storeClass(detail.website)}`}>{detail.website}</span>
                        </div>
                        <div className="dh-card-actions">
                            <a href={detail.link} target="_blank" rel="noreferrer" className="dh-btn-buy">View Deal</a>
                            <button className="dh-btn-track" onClick={() => openTrackModal(detail)}>Track Price</button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Searching;
