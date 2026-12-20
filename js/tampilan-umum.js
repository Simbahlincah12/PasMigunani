        function initThemeFromStorage() {
            try {
                const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
                if (savedTheme === 'dark') {
                    document.documentElement.classList.add('dark');
                } else {
                    document.documentElement.classList.remove('dark');
                }
            } catch (e) {
                document.documentElement.classList.remove('dark');
            }
            applyThemeIcons();
        }

        function applyThemeIcons() {
            const isDark = document.documentElement.classList.contains('dark');
            document.querySelectorAll('.icon-theme-moon').forEach(el => el.classList.toggle('hidden', isDark));
            document.querySelectorAll('.icon-theme-sun').forEach(el => el.classList.toggle('hidden', !isDark));
        }

        function togglePasswordVisibility(inputId, btnEl) {
            const input = document.getElementById(inputId);
            if (!input) return;
            const isPassword = input.type === 'password';
            input.type = isPassword ? 'text' : 'password';
            if (btnEl) {
                const eyeIcon = btnEl.querySelector('.icon-eye');
                const eyeOffIcon = btnEl.querySelector('.icon-eye-off');
                if (eyeIcon) eyeIcon.classList.toggle('hidden', isPassword);
                if (eyeOffIcon) eyeOffIcon.classList.toggle('hidden', !isPassword);
            }
        }

        function escapeHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function applyLogoToAllViews(rawUrl) {
            const normalized = normalizeLogoUrl(rawUrl);
            ['login', 'header'].forEach(prefix => {
                const imgEl = document.getElementById(`${prefix}-logo-img`);
                if (imgEl) {
                    imgEl.dataset.fallbackTried = '0';
                    imgEl.src = normalized;
                }
            });
        }

        function updateLogoPreviewInput() {
            const inputEl = document.getElementById('cfg-logo-url');
            const previewEl = document.getElementById('cfg-logo-preview');
            if (!inputEl || !previewEl) return;
            previewEl.dataset.fallbackTried = '0';
            previewEl.src = normalizeLogoUrl(inputEl.value);
        }

        function simpanPengaturanSheetLogo() {
            if (state.role === 'warga') {
                showToast('Akun Warga tidak memiliki izin mengubah pengaturan Spreadsheet & sinkronisasi.', 'warning');
                return;
            }
            const logoInput = document.getElementById('cfg-logo-url')?.value.trim() || '';
            const webhookInput = document.getElementById('cfg-webhook-url')?.value.trim() || '';
            const autoSyncChecked = Boolean(document.getElementById('cfg-auto-sync')?.checked);
            state.config.logoUrl = normalizeLogoUrl(logoInput);
            state.config.webhookUrl = webhookInput;
            state.config.autoSync = autoSyncChecked;
            saveStateToStorage(false);
            applyLogoToAllViews(state.config.logoUrl);
            perbaruiIndikatorStatusSheet();

            closeModal('modal-spreadsheet-config');
            showToast('Pengaturan logo dan Google Spreadsheet berhasil disimpan.', 'success');
            if (webhookInput && autoSyncChecked) {
                ambilDataDariSpreadsheet(true);
            }
        }

        function perbaruiIndikatorStatusSheet(statusMode = null) {
            try {
                const webhookUrl = String(state.config && state.config.webhookUrl ? state.config.webhookUrl : '').trim();
                const dotEl = document.getElementById('dot-status-sheet');
                const labelEl = document.getElementById('label-status-sheet');
                const badgeHeaderEl = document.getElementById('badge-last-sync-header');
                const modalStatusEl = document.getElementById('cfg-sync-status-text');

                const lastSyncText = state.config && state.config.lastSyncAt
                    ? `Sinkron: ${state.config.lastSyncAt}`
                    : 'Lokal Aktif';

                if (dotEl) {
                    dotEl.className = 'w-2 h-2 rounded-full ' + (
                        statusMode === 'syncing'
                            ? 'bg-amber-400 animate-pulse'
                            : statusMode === 'error'
                                ? 'bg-rose-500'
                                : webhookUrl
                                    ? 'bg-emerald-500'
                                    : 'bg-slate-400'
                    );
                }

                if (labelEl) {
                    labelEl.textContent = statusMode === 'syncing'
                        ? 'Menyinkronkan...'
                        : webhookUrl
                            ? 'Sheet Terhubung'
                            : 'Sheet & Logo';
                }

                if (badgeHeaderEl) {
                    badgeHeaderEl.textContent = statusMode === 'syncing'
                        ? 'Menyinkronkan...'
                        : lastSyncText;
                }

                if (modalStatusEl) {
                    modalStatusEl.textContent = webhookUrl
                        ? `Terhubung ke Google Apps Script (${lastSyncText})`
                        : 'Sinkronisasi data dengan Google Spreadsheet';
                }
            } catch (err) {
                console.warn('Gagal memperbarui indikator sheet:', err);
            }
        }
