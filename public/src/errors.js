export function normalizeFirebaseError(err, fallback = 'Terjadi gangguan. Coba lagi sebentar.') {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return 'Tidak ada koneksi internet. Cek jaringan lalu coba lagi.';
    }
    const rawCode = String(err?.code || '').toLowerCase();
    const rawMsg = String(typeof err === 'string' ? err : (err?.message || '')).toLowerCase();
    const combined = `${rawCode} ${rawMsg}`;

    if (
        rawCode.includes('unavailable') ||
        rawCode.includes('network-request-failed') ||
        combined.includes('client is offline') ||
        combined.includes('failed to fetch') ||
        combined.includes('err_internet_disconnected') ||
        combined.includes('network') ||
        combined.includes('offline')
    ) {
        return 'Tidak ada koneksi internet. Cek jaringan lalu coba lagi.';
    }

    if (
        rawCode.includes('permission-denied') ||
        rawCode.includes('permission_denied') ||
        combined.includes('permission denied') ||
        combined.includes('insufficient permissions')
    ) {
        return 'Akses ditolak. Pastikan kamu masuk dengan akun yang valid.';
    }

    if (
        rawCode.includes('resource-exhausted') ||
        rawCode.includes('too-many-requests') ||
        rawCode.includes('quota-exceeded') ||
        combined.includes('rate limit') ||
        combined.includes('too many requests')
    ) {
        return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
    }

    if (
        rawCode.includes('deadline-exceeded') ||
        combined.includes('timeout') ||
        combined.includes('timed out')
    ) {
        return 'Koneksi habis waktu. Coba lagi sebentar.';
    }

    if (
        rawCode.includes('unauthenticated') ||
        rawCode.includes('requires-recent-login')
    ) {
        return 'Sesi masuk berakhir. Silakan masuk ulang.';
    }

    return fallback;
}
