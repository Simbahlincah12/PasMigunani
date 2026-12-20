        /* Penanganan error global agar aplikasi tidak macet saat memuat aset eksternal */
        window.addEventListener('error', function (e) {
            console.warn('Global error tertangani:', e && e.message ? e.message : e);
        });
        window.addEventListener('unhandledrejection', function (e) {
            console.warn('Unhandled promise tertangani:', e && e.reason ? e.reason : e);
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
        });

        const EARLY_LOGO_PRIMARY = 'assets/logo.jpg';
        const EARLY_LOGO_FALLBACK = EARLY_LOGO_PRIMARY;
        /* Tempelkan URL Web App Google Apps Script (.../exec) Anda di bawah ini agar tertanam permanen */
        const DEFAULT_WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbxUbHEzAXVWrwFwOunYNN8aWVVx3WxOsL2sKlrQTMOij0fslsKgb7DMT-Y-oBT33ylNeg/exec';

        function normalizeLogoUrl(rawUrl) {
            const url = String(rawUrl || '').trim();
            if (!url) return EARLY_LOGO_PRIMARY;
            if (url.startsWith('data:image/')) return url;
            const driveFileMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
            if (driveFileMatch && driveFileMatch[1]) {
                return `https://lh3.googleusercontent.com/d/${driveFileMatch[1]}=w400`;
            }
            const driveIdParam = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
            if (url.includes('drive.google.com') && driveIdParam && driveIdParam[1]) {
                return `https://lh3.googleusercontent.com/d/${driveIdParam[1]}=w400`;
            }
            return url;
        }

        function onLogoLoaded(prefix) {
            const imgEl = document.getElementById(prefix === 'preview' ? 'cfg-logo-preview' : `${prefix}-logo-img`);
            const fbEl = document.getElementById(prefix === 'preview' ? 'cfg-logo-preview-fallback' : `${prefix}-logo-fallback`);
            if (imgEl) imgEl.classList.remove('hidden');
            if (fbEl) {
                fbEl.classList.add('hidden');
                fbEl.classList.remove('flex');
            }
        }

        function onLogoError(prefix) {
            const imgEl = document.getElementById(prefix === 'preview' ? 'cfg-logo-preview' : `${prefix}-logo-img`);
            const fbEl = document.getElementById(prefix === 'preview' ? 'cfg-logo-preview-fallback' : `${prefix}-logo-fallback`);
            if (!imgEl) return;
            if (imgEl.dataset.fallbackTried !== '1') {
                imgEl.dataset.fallbackTried = '1';
                imgEl.src = EARLY_LOGO_FALLBACK;
                return;
            }
            imgEl.classList.add('hidden');
            if (fbEl) {
                fbEl.classList.remove('hidden');
                fbEl.classList.add('flex');
            }
        }
    
