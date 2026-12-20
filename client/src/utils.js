import { toast } from 'react-toastify';

export const handleSuccess = (msg) => {
    toast.success(msg, {
        position: 'top-right'
    })
}
export const handleError = (msg) => {
    toast.error(msg, {
        position: 'top-right'
    })
}
// 57069 -> "₹57,069" (Indian digit grouping)
export const formatPrice = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN')}` : '—';
};

// date -> "just now" / "12 min ago" / "3 h ago" / "2 days ago"
export const timeAgo = (date) => {
    const ms = Date.now() - new Date(date).getTime();
    if (!Number.isFinite(ms)) return '';
    const min = Math.floor(ms / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min} min ago`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h} h ago`;
    const d = Math.floor(h / 24);
    return `${d} day${d === 1 ? '' : 's'} ago`;
};
