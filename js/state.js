        /* State Aplikasi */
        const state = {
            loggedIn: false,
            role: 'admin',
            periodeAktif: '2026-06',
            nasabahList: [...DEFAULT_NASABAH_2026],
            jenisSampah: [...DEFAULT_JENIS_SAMPAH],
            transaksi: [...DEFAULT_TRANSAKSI_2026],
            keranjangTimbang: [],
            config: {
                logoUrl: EARLY_LOGO_PRIMARY,
                webhookUrl: DEFAULT_WEBHOOK_URL,
                autoSync: true,
                lastSyncAt: ''
            },
            auth: {
                username: 'simbah',
                pin: 'Rahasia29317!',
                petugasUsername: 'petugas',
                petugasPin: 'Simbah 1234567',
                wargaUsername: 'warga',
                wargaPin: 'Lihat Simbah'
            }
        };
        let chartJenisBulanInstance = null;
        let chartJenisTahunInstance = null;
        let chartKehadiranBulanInstance = null;
        let chartKehadiranTahunInstance = null;

        function getDaftarPeriodeMulai2026() {
            const list = [];
            const now = new Date();
            const currentYear = isNaN(now.getFullYear()) ? TAHUN_MULAI_PENIMBANGAN : now.getFullYear();
            let maxYearInData = TAHUN_MULAI_PENIMBANGAN;
            if (Array.isArray(state.transaksi)) {
                state.transaksi.forEach(t => {
                    const y = parseInt(String(t && (t.tanggal || t.periode) || '').slice(0, 4), 10);
                    if (!isNaN(y) && y > maxYearInData) maxYearInData = y;
                });
            }
            const aktifYear = parseInt(String(state.periodeAktif || '').slice(0, 4), 10);
            if (!isNaN(aktifYear) && aktifYear > maxYearInData) maxYearInData = aktifYear;

            const tahunAkhir30Tahun = TAHUN_MULAI_PENIMBANGAN + 29; // 2026 s.d. 2055 (30 tahun)
            const maxYear = Math.max(tahunAkhir30Tahun, currentYear + 1, maxYearInData);
            for (let y = TAHUN_MULAI_PENIMBANGAN; y <= maxYear; y++) {
                for (let m = 1; m <= 12; m++) {
                    const mm = String(m).padStart(2, '0');
                    list.push({
                        value: `${y}-${mm}`,
                        label: `${NAMA_BULAN[m - 1]} ${y}`,
                        tahun: y,
                        bulan: m
                    });
                }
            }
            return list;
        }

        function getDaftarTahunMulai2026() {
            const years = new Set([TAHUN_MULAI_PENIMBANGAN]);
            const now = new Date();
            const currentYear = isNaN(now.getFullYear()) ? TAHUN_MULAI_PENIMBANGAN : now.getFullYear();
            if (currentYear >= TAHUN_MULAI_PENIMBANGAN) years.add(currentYear);
            if (Array.isArray(state.transaksi)) {
                state.transaksi.forEach(t => {
                    const y = parseInt(String(t && (t.tanggal || t.periode) || '').slice(0, 4), 10);
                    if (!isNaN(y) && y >= TAHUN_MULAI_PENIMBANGAN) years.add(y);
                });
            }
            const aktifYear = parseInt(String(state.periodeAktif || '').slice(0, 4), 10);
            if (!isNaN(aktifYear) && aktifYear >= TAHUN_MULAI_PENIMBANGAN) years.add(aktifYear);
            const tahunAkhir30Tahun = TAHUN_MULAI_PENIMBANGAN + 29; // 2026 s.d. 2055 (30 tahun)
            for (let y = TAHUN_MULAI_PENIMBANGAN; y <= tahunAkhir30Tahun; y++) {
                years.add(y);
            }
            return Array.from(years).sort((a, b) => a - b);
        }

        function clampPeriodeKe2026(periodeStr) {
            if (!periodeStr || typeof periodeStr !== 'string') {
                return '2026-06';
            }
            const trimmed = periodeStr.trim();
            const match = trimmed.match(/^(\d{4})-(\d{1,2})/);
            if (!match) {
                return '2026-06';
            }
            let tahun = parseInt(match[1], 10);
            let bulan = parseInt(match[2], 10);
            if (isNaN(tahun) || tahun < TAHUN_MULAI_PENIMBANGAN) {
                tahun = TAHUN_MULAI_PENIMBANGAN;
            }
            if (isNaN(bulan) || bulan < 1 || bulan > 12) {
                bulan = 6;
            }
            return `${tahun}-${String(bulan).padStart(2, '0')}`;
        }

        function formatPeriodeLabel(periodeStr) {
            const clamped = clampPeriodeKe2026(periodeStr);
            const [y, m] = clamped.split('-');
            const bulanIdx = Math.max(0, Math.min(11, parseInt(m, 10) - 1));
            return `${NAMA_BULAN[bulanIdx]} ${y}`;
        }

        function formatRupiah(angka) {
            const val = Number(angka) || 0;
            return 'Rp ' + Math.round(val).toLocaleString('id-ID');
        }

        function formatKg(berat, satuan = 'Kg') {
            const val = Number(berat) || 0;
            return val.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + satuan;
        }

        function showToast(message, type = 'success') {
            const container = document.getElementById('toast-container');
            if (!container) return;
            const toast = document.createElement('div');
            const colorClass = type === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : type === 'warning'
                    ? 'bg-amber-600 text-white border-amber-500'
                    : 'bg-emerald-700 text-white border-emerald-500';
            toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl border text-xs font-bold shadow-lg fade-in ${colorClass}`;
            toast.textContent = message;
            container.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transition = 'opacity 0.25s ease';
                setTimeout(() => toast.remove(), 260);
            }, 2800);
        }

        /* =====================================================================
           TEMA TERANG / GELAP & LOGO
           ===================================================================== */
