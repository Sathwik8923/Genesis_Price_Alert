// Same-origin by default: the server serves the website and mounts its API under /api.
// Set REACT_APP_API_URL (no trailing slash, include /api) only when the site is hosted elsewhere.
export const API_BASE = process.env.REACT_APP_API_URL || "/api";
