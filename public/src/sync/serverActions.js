// Optional callable bridge. Callers keep their current local transaction when fallback is true.
let callServer = null;
let getCurrentUser = () => null;

export function configureServerActions({ callServer: caller, getCurrentUser: getUser } = {}) {
    callServer = typeof caller === 'function' ? caller : null;
    getCurrentUser = typeof getUser === 'function' ? getUser : () => null;
}

const FALLBACK_CODES = new Set([
    'functions/not-found', 'functions/unavailable', 'functions/unauthenticated',
    'functions/deadline-exceeded', 'unavailable', 'network-request-failed'
]);

export async function callServerAction(name, payload = {}) {
    const user = getCurrentUser();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { fallback: true };
    if (!user || !callServer) return { fallback: true };
    try {
        const result = await callServer(name, payload);
        return result?.data || result || { fallback: true };
    } catch (error) {
        const code = String(error?.code || '').replace(/^functions\//, 'functions/');
        if (FALLBACK_CODES.has(code) || /network|fetch|offline/i.test(String(error?.message || ''))) {
            console.debug('Server action unavailable; using local action.');
            return { fallback: true };
        }
        throw error;
    }
}
