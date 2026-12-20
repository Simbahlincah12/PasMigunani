        function switchMainTab(tabName) {
            const tabs = ['dashboard', 'input', 'rekapan', 'harga', 'reset'];
            const activeTab = tabs.includes(tabName) ? tabName : 'dashboard';

            tabs.forEach(name => {
                const panel = document.getElementById(`tab-panel-${name}`);
                const btn = document.getElementById(`nav-tab-${name}`);
                const isSelected = name === activeTab;

                if (panel) {
                    panel.classList.toggle('hidden', !isSelected);
                }
                if (btn) {
                    btn.classList.toggle('border-emerald-600', isSelected);
                    btn.classList.toggle('text-emerald-700', isSelected);
                    btn.classList.toggle('dark:text-emerald-400', isSelected);
                    btn.classList.toggle('font-bold', isSelected);
                    btn.classList.toggle('border-transparent', !isSelected);
                    btn.classList.toggle('text-slate-500', !isSelected);
                    btn.classList.toggle('dark:text-slate-400', !isSelected);
                }
            });

            if (activeTab === 'dashboard') {
                renderCharts();
            } else if (activeTab === 'input') {
                sinkronkanTanggalInputDenganPeriode();
                renderInputTransaksiTable();
            } else if (activeTab === 'rekapan') {
                renderRekapanJenisSampah();
                renderRekapanNasabahTable();
                renderPembagianHasilNasabahTable();
                renderBukuBesarTable();
            } else if (activeTab === 'harga') {
                otomatiskanKodeJenisSampah(false);
                renderJenisSampahTable();
            }

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function switchRekapanSubTab(subTabName) {
            const validSubTabs = ['jenis', 'nasabah', 'pembagian', 'bukubesar'];
            const activeSub = validSubTabs.includes(subTabName) ? subTabName : 'jenis';

            validSubTabs.forEach(name => {
                const btn = document.getElementById(`subtab-btn-${name}`);
                const panel = document.getElementById(`subpanel-rekapan-${name}`);
                const isActive = name === activeSub;

                if (btn) {
                    btn.classList.toggle('bg-emerald-600', isActive);
                    btn.classList.toggle('text-white', isActive);
                    btn.classList.toggle('shadow-sm', isActive);
                    btn.classList.toggle('font-extrabold', isActive);

                    btn.classList.toggle('font-bold', !isActive);
                    btn.classList.toggle('text-slate-600', !isActive);
                    btn.classList.toggle('dark:text-slate-300', !isActive);
                    btn.classList.toggle('hover:bg-slate-100', !isActive);
                    btn.classList.toggle('dark:hover:bg-slate-800', !isActive);
                }

                if (panel) {
                    panel.classList.toggle('hidden', !isActive);
                }
            });

            if (activeSub === 'jenis') {
                renderRekapanJenisSampah();
            } else if (activeSub === 'nasabah') {
                renderRekapanNasabahTable();
            } else if (activeSub === 'pembagian') {
                renderPembagianHasilNasabahTable();
            } else if (activeSub === 'bukubesar') {
                renderBukuBesarTable();
            }

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function populatePeriodeDropdowns() {
            state.periodeAktif = clampPeriodeKe2026(state.periodeAktif);
            const [aktifTahunStr, aktifBulanStr] = state.periodeAktif.split('-');
            const aktifBulan = String(parseInt(aktifBulanStr, 10) || 6).padStart(2, '0');
            const aktifTahun = parseInt(aktifTahunStr, 10) || TAHUN_MULAI_PENIMBANGAN;

            const selectBulan = document.getElementById('periode-bulan');
            if (selectBulan) {
                selectBulan.innerHTML = NAMA_BULAN.map((namaBulan, idx) => {
                    const mm = String(idx + 1).padStart(2, '0');
                    return `<option value="${mm}" ${mm === aktifBulan ? 'selected' : ''}>${namaBulan}</option>`;
                }).join('');
            }

            const selectTahun = document.getElementById('periode-tahun');
            if (selectTahun) {
                const daftarTahun = getDaftarTahunMulai2026();
                selectTahun.innerHTML = daftarTahun.map(y =>
                    `<option value="${y}" ${y === aktifTahun ? 'selected' : ''}>${y}</option>`
                ).join('');
            }

            const selectBukuBesar = document.getElementById('filter-rekapan-periode');
            if (selectBukuBesar) {
                const allowed = ['periode-aktif', 'tahunan-aktif', 'semua-2026'];
                const prevVal = allowed.includes(selectBukuBesar.value) ? selectBukuBesar.value : 'semua-2026';
                selectBukuBesar.innerHTML = `
                    <option value="periode-aktif" ${prevVal === 'periode-aktif' ? 'selected' : ''}>Periode Bulan Terpilih (${formatPeriodeLabel(state.periodeAktif)})</option>
                    <option value="tahunan-aktif" ${prevVal === 'tahunan-aktif' ? 'selected' : ''}>Tahunan (Tahun ${state.periodeAktif.slice(0, 4)})</option>
                    <option value="semua-2026" ${prevVal === 'semua-2026' ? 'selected' : ''}>Semua Waktu (Sejak Jan 2026)</option>
                `;
            }
        }

        function sinkronkanTanggalInputDenganPeriode() {
            const periode = clampPeriodeKe2026(state.periodeAktif);
            const tglTimbang = document.getElementById('input-tgl-timbang');
            const tglTarik = document.getElementById('input-tgl-tarik');
            const tglImport = document.getElementById('import-tgl-timbang');
            if (tglTimbang && (!tglTimbang.value || !tglTimbang.value.startsWith(periode))) {
                tglTimbang.value = `${periode}-21`;
            }
            if (tglTarik && (!tglTarik.value || !tglTarik.value.startsWith(periode))) {
                tglTarik.value = `${periode}-21`;
            }
            if (tglImport && (!tglImport.value || !tglImport.value.startsWith(periode))) {
                tglImport.value = `${periode}-21`;
            }
        }

        function gantiPeriodeBulan() {
            const selectBulan = document.getElementById('periode-bulan');
            const selectTahun = document.getElementById('periode-tahun');
            if (!selectBulan || !selectTahun) return;
            const bulanVal = String(selectBulan.value || '06').padStart(2, '0');
            const tahunVal = String(selectTahun.value || TAHUN_MULAI_PENIMBANGAN);
            state.periodeAktif = clampPeriodeKe2026(`${tahunVal}-${bulanVal}`);
            saveStateToStorage(true);
            sinkronkanTanggalInputDenganPeriode();
            renderAllViews();
        }

        function konfirmasiResetDataLokal() {
            if (state.role !== 'admin') {
                showToast('Hanya Simbah (Admin Utama) yang dapat mengosongkan data lokal.', 'warning');
                return;
            }
            state.nasabahList = [...DEFAULT_NASABAH_2026];
            state.jenisSampah = [...DEFAULT_JENIS_SAMPAH];
            state.transaksi = [...DEFAULT_TRANSAKSI_2026];
            state.keranjangTimbang = [];
            state.periodeAktif = '2026-06';
            saveStateToStorage();
            populatePeriodeDropdowns();
            sinkronkanTanggalInputDenganPeriode();
            closeModal('modal-reset');
            renderAllViews();
            showToast('Data lokal dikembalikan ke data awal penimbangan 2026.', 'info');
        }

        function toggleThemeMode() {
            const isDark = document.documentElement.classList.toggle('dark');
            try {
                localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
            } catch (e) {}
            applyThemeIcons();
            if (state.loggedIn) {
                renderCharts();
            }
        }

        function isiKredensialDemo(namaAkun = 'Simbah') {
            const akunLower = String(namaAkun || 'Simbah').trim().toLowerCase();
            document.getElementById('outer-login-username').value = namaAkun;
            if (akunLower === 'simbah') {
                document.getElementById('outer-login-pin').value = state.auth.pin || 'Rahasia29317!';
            } else if (akunLower === 'petugas') {
                document.getElementById('outer-login-pin').value = 'Simbah 1234567';
            } else if (akunLower === 'warga') {
                document.getElementById('outer-login-pin').value = 'Lihat Simbah';
            } else {
                document.getElementById('outer-login-pin').value = '';
            }
            document.getElementById('outer-login-error').classList.add('hidden');
        }

        function toggleOuterForgotPassword(forceState) {
            const panel = document.getElementById('outer-forgot-panel');
            if (!panel) return;
            if (typeof forceState === 'boolean') panel.classList.toggle('hidden', !forceState);
            else panel.classList.toggle('hidden');
        }

        function handleOuterResetPassword() {
            const userInput = document.getElementById('outer-reset-username').value.trim().toLowerCase();
            const kodeInput = document.getElementById('outer-reset-kode').value.trim().toUpperCase();
            const pinBaru = document.getElementById('outer-reset-pin-baru').value.trim();

            if (!userInput || !kodeInput || !pinBaru) {
                showToast('Lengkapi username, kode pemulihan, dan password baru.', 'warning');
                return;
            }
            if (kodeInput !== 'RT12-MIGUNANI') {
                showToast('Kode pemulihan tidak valid. Gunakan RT12-MIGUNANI.', 'error');
                return;
            }

            state.auth = { username: userInput, pin: pinBaru };
            try {
                localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(state.auth));
            } catch (e) {}

            document.getElementById('outer-login-username').value = userInput;
            document.getElementById('outer-login-pin').value = pinBaru;
            toggleOuterForgotPassword(false);
            showToast('Password baru berhasil disimpan.', 'success');
        }

        function handleOuterLoginSubmit(e) {
            e.preventDefault();
            const username = document.getElementById('outer-login-username').value.trim().toLowerCase();
            const pin = document.getElementById('outer-login-pin').value.trim();
            const errEl = document.getElementById('outer-login-error');

            const validAdminUser = (state.auth.username || 'simbah').toLowerCase();
            const validAdminPin = state.auth.pin || 'Rahasia29317!';
            const validPetugasUser = (state.auth.petugasUsername || 'petugas').toLowerCase();
            const validPetugasPin = state.auth.petugasPin || 'Simbah 1234567';
            const validWargaUser = (state.auth.wargaUsername || 'warga').toLowerCase();
            const validWargaPin = state.auth.wargaPin || 'Lihat Simbah';

            let detectedRole = null;
            let roleLabel = '';

            if (username === validAdminUser && pin === validAdminPin) {
                detectedRole = 'admin';
                roleLabel = 'Simbah (Admin Utama)';
            } else if (username === validPetugasUser && pin === validPetugasPin) {
                detectedRole = 'petugas';
                roleLabel = 'Petugas Penimbangan';
            } else if (username === validWargaUser && pin === validWargaPin) {
                detectedRole = 'warga';
                roleLabel = 'Warga / Nasabah';
            }

            if (!detectedRole) {
                errEl.textContent = 'Username atau password salah. Periksa kembali akun Simbah, Petugas, atau Warga.';
                errEl.classList.remove('hidden');
                return;
            }

            errEl.classList.add('hidden');
            state.loggedIn = true;
            state.role = detectedRole;
            try {
                localStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ loggedIn: true, role: detectedRole, roleLabel }));
            } catch (err) {}

            terapkanHakAksesRole();
            tampilkanAplikasiUtama();
            showToast(`Selamat datang, ${roleLabel}!`, 'success');
        }

        function terapkanHakAksesRole() {
            const badge = document.getElementById('badge-role-aktif');
            const btnRole = document.getElementById('btn-role-aktif');
            const iconHint = document.getElementById('icon-role-akun-hint');
            const tabInputBtn = document.getElementById('nav-tab-input');
            const tabHargaBtn = document.getElementById('nav-tab-harga');
            const tabResetBtn = document.getElementById('nav-tab-reset');
            const btnKosongkan = document.getElementById('btn-kosongkan-lokal');
            const btnHeroInput = document.getElementById('btn-hero-input');
            const btnStatusSheet = document.getElementById('btn-status-sheet');
            const btnQuickSyncHeader = document.getElementById('btn-quick-sync-header');
            const badgeLastSyncHeader = document.getElementById('badge-last-sync-header');
            const isWarga = state.role === 'warga';
            const btnCadangan = document.getElementById('btn-cadangan-json');
            if (btnCadangan) {
                const bolehCadangan = state.role === 'admin';
                btnCadangan.classList.toggle('hidden', !bolehCadangan);
                btnCadangan.classList.toggle('inline-flex', bolehCadangan);
            }

            if (btnStatusSheet) {
                btnStatusSheet.classList.toggle('hidden', isWarga);
                btnStatusSheet.classList.toggle('inline-flex', !isWarga);
            }
            if (btnQuickSyncHeader) {
                btnQuickSyncHeader.classList.toggle('hidden', isWarga);
                btnQuickSyncHeader.classList.toggle('inline-flex', !isWarga);
            }
            if (badgeLastSyncHeader) {
                badgeLastSyncHeader.classList.toggle('xl:inline-flex', !isWarga);
                if (isWarga) badgeLastSyncHeader.classList.add('hidden');
            }

            if (state.role === 'admin') {
                if (badge) badge.textContent = 'Simbah (Admin Utama)';
                if (btnRole) btnRole.classList.add('cursor-pointer');
                if (iconHint) iconHint.classList.remove('hidden');
                if (tabInputBtn) tabInputBtn.classList.remove('hidden');
                if (tabHargaBtn) tabHargaBtn.classList.remove('hidden');
                if (tabResetBtn) tabResetBtn.classList.remove('hidden');
                if (btnKosongkan) btnKosongkan.classList.remove('hidden');
                if (btnHeroInput) btnHeroInput.classList.remove('hidden');
            } else if (state.role === 'petugas') {
                if (badge) badge.textContent = 'Petugas Penimbangan';
                if (btnRole) btnRole.classList.remove('cursor-pointer');
                if (iconHint) iconHint.classList.add('hidden');
                if (tabInputBtn) tabInputBtn.classList.remove('hidden');
                if (tabHargaBtn) tabHargaBtn.classList.add('hidden');
                if (tabResetBtn) tabResetBtn.classList.add('hidden');
                if (btnKosongkan) btnKosongkan.classList.add('hidden');
                if (btnHeroInput) btnHeroInput.classList.remove('hidden');
            } else {
                if (badge) badge.textContent = 'Warga / Nasabah';
                if (btnRole) btnRole.classList.remove('cursor-pointer');
                if (iconHint) iconHint.classList.add('hidden');
                if (tabInputBtn) tabInputBtn.classList.add('hidden');
                if (tabHargaBtn) tabHargaBtn.classList.add('hidden');
                if (tabResetBtn) tabResetBtn.classList.add('hidden');
                if (btnKosongkan) btnKosongkan.classList.add('hidden');
                if (btnHeroInput) btnHeroInput.classList.add('hidden');
            }
            const btnTambahNasabah = document.getElementById('btn-buka-modal-nasabah');
            if (btnTambahNasabah) {
                btnTambahNasabah.classList.toggle('hidden', state.role === 'warga');
            }
            const btnDashboardTambahNasabah = document.getElementById('btn-dashboard-tambah-nasabah');
            if (btnDashboardTambahNasabah) {
                btnDashboardTambahNasabah.classList.toggle('hidden', state.role === 'warga');
            }
            document.querySelectorAll('[data-admin-download-only="true"]').forEach(btn => {
                btn.classList.toggle('hidden', state.role !== 'admin');
            });
        }
