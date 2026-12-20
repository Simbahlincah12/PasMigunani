        window.addEventListener('DOMContentLoaded', function () {
            initThemeFromStorage();
            loadStateFromStorage();
            populatePeriodeDropdowns();
            otomatiskanKodeJenisSampah(true);
            if (state.loggedIn) {
                tampilkanAplikasiUtama();
            } else {
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        });
    
