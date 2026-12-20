        function saveStateToStorage(triggerSync = true) {
            try {
                state.periodeAktif = clampPeriodeKe2026(state.periodeAktif);
                state.transaksi = (Array.isArray(state.transaksi) ? state.transaksi : []).map(t => {
                    const tgl = String(t && t.tanggal ? t.tanggal : '').trim();
                    const per = clampPeriodeKe2026(tgl ? tgl.slice(0, 7) : (t && t.periode));
                    return {
                        ...t,
                        tanggal: tgl || `${per}-21`,
                        periode: per
                    };
                });
                localStorage.setItem(STORAGE_KEYS.periode, state.periodeAktif);
                localStorage.setItem(STORAGE_KEYS.nasabah, JSON.stringify(state.nasabahList));
                localStorage.setItem(STORAGE_KEYS.jenis, JSON.stringify(state.jenisSampah));
                localStorage.setItem(STORAGE_KEYS.transaksi, JSON.stringify(state.transaksi));
                localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(state.config));
                localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(state.auth));
            } catch (err) {
                console.warn('Gagal menyimpan state ke localStorage:', err);
            }
            if (triggerSync) {
                jadwalkanAutoSyncKeSpreadsheet();
            }
        }

        function loadStateFromStorage() {
            try {
                const rawPeriode = localStorage.getItem(STORAGE_KEYS.periode);
                if (rawPeriode) {
                    state.periodeAktif = clampPeriodeKe2026(rawPeriode);
                }

                const rawNasabah = localStorage.getItem(STORAGE_KEYS.nasabah);
                if (rawNasabah) {
                    const parsedNasabah = JSON.parse(rawNasabah);
                    if (Array.isArray(parsedNasabah) && parsedNasabah.length > 0) {
                        state.nasabahList = parsedNasabah;
                    }
                }

                const rawJenis = localStorage.getItem(STORAGE_KEYS.jenis);
                if (rawJenis) {
                    const parsedJenis = JSON.parse(rawJenis);
                    if (Array.isArray(parsedJenis) && parsedJenis.length > 0) {
                        state.jenisSampah = parsedJenis;
                        if (!state.jenisSampah.some(j => String(j.nama || '').toLowerCase() === 'subsidi')) {
                            state.jenisSampah.push({ id: 'j-kc-06', kode: 'KC-06', nama: 'Subsidi', kategori: 'Kaca/Lainnya', satuan: 'pcs', harga: 1000 });
                        }
                    }
                }

                const rawTrx = localStorage.getItem(STORAGE_KEYS.transaksi);
                if (rawTrx) {
                    const parsedTrx = JSON.parse(rawTrx);
                    if (Array.isArray(parsedTrx)) {
                        const existingIds = new Set();
                        const filtered = [];
                        parsedTrx.forEach(t => {
                            const per = clampPeriodeKe2026(t && t.tanggal ? t.tanggal.slice(0, 7) : t && t.periode);
                            if (per >= '2026-01') {
                                filtered.push(t);
                                if (t && t.id) existingIds.add(t.id);
                            }
                        });
                        // Pastikan seluruh catatan resmi PDF Juli–November 2026 ikut tergabung jika belum ada
                        DEFAULT_TRANSAKSI_2026.forEach(defTrx => {
                            if (!existingIds.has(defTrx.id)) {
                                filtered.push(defTrx);
                                existingIds.add(defTrx.id);
                            }
                        });
                        state.transaksi = filtered;
                    }
                }

                {
                    const rawTrx = localStorage.getItem(STORAGE_KEYS.transaksi);
                    if (rawTrx) {
                        const parsedTrx = JSON.parse(rawTrx);
                        if (Array.isArray(parsedTrx)) {
                            state.transaksi = parsedTrx.filter(t => {
                                const per = clampPeriodeKe2026(t && t.tanggal ? t.tanggal.slice(0, 7) : t && t.periode);
                                return per >= '2026-01';
                            });
                        }
                    }
                }

                const rawConfig = localStorage.getItem(STORAGE_KEYS.config);
                if (rawConfig) {
                    const parsedConfig = JSON.parse(rawConfig);
                    if (parsedConfig && typeof parsedConfig === 'object') {
                        const oldUrl = String(parsedConfig.webhookUrl || '').trim();
                        const resolvedWebhook = (!oldUrl || oldUrl.includes('AKfycbz_-Xs-wKINRrQD8-aXEEFQKOvDFQ3EVUf5-g_UaY8maP7sp-1if0NVMB1B2INFVOGA') || oldUrl.includes('AKfycbxwXbixkJ0PcmW5ddb3jbcAGsAyChGP81d9Cap3KrmH4rI5516ELmkSS8DiVPNHcHNS') || oldUrl.includes('AKfycbzBmnlolSE8Dvatpu7wIeQ-AWCubEt1g_h6gQmDYOFI2lyzzYbcnGQZrIFRaKGz52oYIw') || oldUrl.includes('AKfycbwvFuhkGi66YCYsLGO8EHLI0LCHxuFaTzoqG'))
                            ? DEFAULT_WEBHOOK_URL
                            : oldUrl;
                        const oldLogo = String(parsedConfig.logoUrl || '').trim();
                        const isPreviousDefaultLogo = !oldLogo || oldLogo.includes('1c3sefWMhGyLaSpOG_7Yj_JOPgtVxqhRI') || oldLogo.includes('10Zl7Q4V2U7FFrj0Y7zONlxBQY3HfUnaG');
                        state.config = {
                            ...state.config,
                            ...parsedConfig,
                            webhookUrl: resolvedWebhook,
                            logoUrl: normalizeLogoUrl(isPreviousDefaultLogo ? EARLY_LOGO_PRIMARY : oldLogo)
                        };
                    }
                }

                const rawAuth = localStorage.getItem(STORAGE_KEYS.auth);
                if (rawAuth) {
                    const parsedAuth = JSON.parse(rawAuth);
                    if (parsedAuth && typeof parsedAuth === 'object') {
                        state.auth = { ...state.auth, ...parsedAuth };
                    }
                }

                const rawSession = localStorage.getItem(STORAGE_KEYS.session);
                if (rawSession) {
                    const parsedSession = JSON.parse(rawSession);
                    if (parsedSession && parsedSession.loggedIn) {
                        state.loggedIn = true;
                        if (['admin', 'petugas', 'warga'].includes(parsedSession.role)) {
                            state.role = parsedSession.role;
                        }
                    }
                }
            } catch (err) {
                console.warn('Gagal memuat state dari localStorage:', err);
            }
            applyLogoToAllViews(state.config.logoUrl);
        }

        function getTransaksiPeriodeAktif() {
            const target = clampPeriodeKe2026(state.periodeAktif);
            return state.transaksi.filter(t => {
                const per = clampPeriodeKe2026(t && t.tanggal ? t.tanggal.slice(0, 7) : t && t.periode);
                return per === target;
            });
        }

        function hitungSaldoSemuaNasabah() {
            const map = {};
            state.nasabahList.forEach(n => {
                const nm = String(n.nama || '').trim();
                if (!nm) return;
                map[nm] = {
                    noInduk: n.noInduk || '-',
                    nama: nm,
                    berat: 0,
                    setoran: 0,
                    penarikan: 0,
                    saldo: 0
                };
            });

            state.transaksi.forEach(t => {
                const nm = String(t.nasabah || '').trim();
                if (!nm) return;
                if (!map[nm]) {
                    map[nm] = {
                        noInduk: '-',
                        nama: nm,
                        berat: 0,
                        setoran: 0,
                        penarikan: 0,
                        saldo: 0
                    };
                }
                const nom = Number(t.nominal) || 0;
                if (t.tipe === 'setoran') {
                    map[nm].berat += Number(t.beratKg) || 0;
                    map[nm].setoran += nom;
                } else if (t.tipe === 'penarikan') {
                    map[nm].penarikan += nom;
                }
                map[nm].saldo = map[nm].setoran - map[nm].penarikan;
            });

            return map;
        }
