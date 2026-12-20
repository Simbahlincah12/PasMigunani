        let autoSyncDebounceTimer = null;

        function jadwalkanAutoSyncKeSpreadsheet() {
            try {
                if (!state.config || !state.config.webhookUrl || state.config.autoSync === false) return;
                if (autoSyncDebounceTimer) {
                    clearTimeout(autoSyncDebounceTimer);
                }
                autoSyncDebounceTimer = setTimeout(() => {
                    if (typeof kirimDataKeSpreadsheet === 'function') {
                        kirimDataKeSpreadsheet(true);
                    }
                }, 400);
            } catch (err) {
                console.warn('Auto-sync dilewati:', err);
            }
        }

        /* Pelacak data yang sudah pernah sinkron dengan Spreadsheet.
           Dipakai agar data yang dihapus tidak muncul lagi dan data dari komputer lain tidak tertimpa. */
        const KUNCI_SUDAH_SINKRON = 'simbah_sudah_sinkron_v1';
        function muatSudahSinkron() {
            try {
                const r = JSON.parse(localStorage.getItem(KUNCI_SUDAH_SINKRON) || '{}');
                return { trx: new Set(r.trx || []), nas: new Set(r.nas || []) };
            } catch (_) {
                return { trx: new Set(), nas: new Set() };
            }
        }
        function simpanSudahSinkron(trxIds, nasKeys) {
            try {
                localStorage.setItem(KUNCI_SUDAH_SINKRON, JSON.stringify({ trx: Array.from(trxIds), nas: Array.from(nasKeys) }));
            } catch (_) {}
        }
        function kunciNasabah(n) {
            return String((n && (n.noInduk || n.nama)) || '').trim().toLowerCase();
        }
        function catatSudahSinkronDariState() {
            simpanSudahSinkron(
                new Set(state.transaksi.map(t => t && t.id).filter(Boolean)),
                new Set(state.nasabahList.map(kunciNasabah).filter(Boolean))
            );
        }

        function ambilDataDariSpreadsheet(silent = false) {
            const url = String(state.config && state.config.webhookUrl ? state.config.webhookUrl : '').trim();
            if (!url) {
                if (!silent) showToast('Masukkan URL Web App Google Apps Script terlebih dahulu.', 'warning');
                return;
            }
            perbaruiIndikatorStatusSheet('syncing');
            fetch(url, { method: 'GET', cache: 'no-store' })
                .then(res => res.json())
                .then(data => {
                    if (data && data.ok && !data.empty) {
                        const sudahSinkronTarik = muatSudahSinkron();
                        if (Array.isArray(data.nasabahList) && data.nasabahList.length > 0) {
                            const nasabahLokalSebelum = state.nasabahList.slice();
                            state.nasabahList = data.nasabahList;
                            const kunciRemoteNas = new Set(data.nasabahList.map(kunciNasabah));
                            nasabahLokalSebelum.forEach(n => {
                                const k = kunciNasabah(n);
                                if (k && !kunciRemoteNas.has(k) && !sudahSinkronTarik.nas.has(k)) {
                                    state.nasabahList.push(n);
                                }
                            });
                        }
                        if (Array.isArray(data.extraNasabah) && data.extraNasabah.length > 0) {
                            const existingNames = new Set(state.nasabahList.map(n => String(n.nama || '').trim().toLowerCase()));
                            data.extraNasabah.forEach(n => {
                                const key = String(n && n.nama ? n.nama : '').trim().toLowerCase();
                                if (key && !existingNames.has(key)) {
                                    state.nasabahList.push(n);
                                    existingNames.add(key);
                                }
                            });
                        }
                        if (Array.isArray(data.jenisSampah) && data.jenisSampah.length > 0) {
                            state.jenisSampah = data.jenisSampah;
                        }
                        if (Array.isArray(data.transaksi)) {
                            const remoteTrx = data.transaksi.map(t => {
                                const tgl = String(t && t.tanggal ? t.tanggal : '').trim();
                                const per = clampPeriodeKe2026(tgl ? tgl.slice(0, 7) : (t && t.periode));
                                return {
                                    ...t,
                                    tanggal: tgl || `${per}-21`,
                                    periode: per
                                };
                            });
                            // Gabungkan data remote dengan transaksi lokal yang belum sempat terkirim
                            const mergedMap = new Map();
                            remoteTrx.forEach(t => { if (t && t.id) mergedMap.set(t.id, t); });
                            state.transaksi.forEach(t => { if (t && t.id && !mergedMap.has(t.id) && !sudahSinkronTarik.trx.has(t.id)) mergedMap.set(t.id, t); });

                            if (Array.isArray(data.extraTransaksi) && data.extraTransaksi.length > 0) {
                                data.extraTransaksi.forEach(et => {
                                    if (!et || !et.id) return;
                                    const tgl = String(et.tanggal || '').trim();
                                    const per = clampPeriodeKe2026(tgl ? tgl.slice(0, 7) : et.periode);
                                    const normalizedExtra = {
                                        ...et,
                                        tanggal: tgl || `${per}-21`,
                                        periode: per
                                    };
                                    if (!mergedMap.has(normalizedExtra.id)) {
                                        mergedMap.set(normalizedExtra.id, normalizedExtra);
                                    }
                                });
                            }

                            const idRemoteSemua = new Set(
                                remoteTrx.map(t => t && t.id)
                                    .concat((Array.isArray(data.extraTransaksi) ? data.extraTransaksi : []).map(t => t && t.id))
                                    .filter(Boolean)
                            );
                            state.transaksi = Array.from(mergedMap.values());
                            simpanSudahSinkron(idRemoteSemua, new Set((data.nasabahList || []).map(kunciNasabah).filter(Boolean)));
                        }
                        const savedLocalPeriode = localStorage.getItem(STORAGE_KEYS.periode);
                        if (!savedLocalPeriode && data.periodeAktif) {
                            state.periodeAktif = clampPeriodeKe2026(data.periodeAktif);
                        }
                        state.config.lastSyncAt = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                        saveStateToStorage(false);
                        populatePeriodeDropdowns();
                        sinkronkanTanggalInputDenganPeriode();
                        renderAllViews();
                        if (!silent) showToast('Data berhasil diambil dari Google Spreadsheet.', 'success');
                    }
                    perbaruiIndikatorStatusSheet('ready');
                })
                .catch(err => {
                    console.warn('Gagal mengambil data dari Spreadsheet:', err);
                    perbaruiIndikatorStatusSheet('error');
                    if (!silent) showToast('Gagal mengambil data dari Spreadsheet.', 'error');
                });
        }

        function kirimDataKeSpreadsheetLangsung(silent = false) {
            if (state.role === 'warga') {
                if (!silent) showToast('Akun Warga hanya memiliki akses lihat data dan tidak dapat mengirim ke Sheet.', 'warning');
                return;
            }
            const url = String(state.config && state.config.webhookUrl ? state.config.webhookUrl : '').trim();
            if (!url) {
                if (!silent) showToast('Masukkan URL Web App Google Apps Script terlebih dahulu.', 'warning');
                return;
            }
            perbaruiIndikatorStatusSheet('syncing');
            const payload = {
                periodeAktif: state.periodeAktif,
                nasabahList: state.nasabahList,
                jenisSampah: state.jenisSampah,
                transaksi: state.transaksi
            };
            fetch(url, {
                method: 'POST',
                redirect: 'follow',
                headers: {
                    'Content-Type': 'text/plain;charset=utf-8'
                },
                body: JSON.stringify(payload)
            })
                .then(async res => {
                    const text = await res.text();
                    let parsed = null;
                    try {
                        parsed = JSON.parse(text);
                    } catch (_) {}
                    if (parsed && parsed.ok === false) {
                        throw new Error(parsed.error || 'Apps Script menolak permintaan.');
                    }
                    state.config.lastSyncAt = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                    catatSudahSinkronDariState();
                    saveStateToStorage(false);
                    perbaruiIndikatorStatusSheet('ready');
                    if (!silent) {
                        const jmlTrx = parsed && parsed.counts ? parsed.counts.transaksi : state.transaksi.length;
                        const jmlOkt = state.transaksi.filter(t => String(t.periode || t.tanggal || '').startsWith('2026-10')).length;
                        showToast(`Berhasil sinkron (${jmlTrx} catatan total, ${jmlOkt} catatan Oktober 2026) ke Google Spreadsheet.`, 'success');
                    }
                })
                .catch(err => {
                    console.warn('Fetch POST ke Apps Script dialihkan ke jalur cadangan form POST:', err);
                    try {
                        kirimViaHiddenFormPost(url, payload);
                        state.config.lastSyncAt = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                        catatSudahSinkronDariState();
                    saveStateToStorage(false);
                        perbaruiIndikatorStatusSheet('ready');
                        if (!silent) {
                            const jmlOkt = state.transaksi.filter(t => String(t.periode || t.tanggal || '').startsWith('2026-10')).length;
                            showToast(`Data (${state.transaksi.length} catatan total, ${jmlOkt} catatan Oktober 2026) dikirim ke Spreadsheet.`, 'success');
                        }
                    } catch (fallbackErr) {
                        console.warn('Gagal mengirim update ke Spreadsheet:', fallbackErr);
                        perbaruiIndikatorStatusSheet('error');
                        if (!silent) showToast('Gagal mengirim ke Spreadsheet. Periksa URL Web App & izin deployment Apps Script.', 'error');
                    }
                });
        }

        /* Pembungkus aman: ambil data terbaru dari Spreadsheet dulu, gabungkan data dari komputer lain,
           baru kirim. Jika gagal mengambil, pengiriman ditunda agar Spreadsheet tidak tertimpa. */
        function kirimDataKeSpreadsheet(silent = false) {
            const url = String(state.config && state.config.webhookUrl ? state.config.webhookUrl : '').trim();
            if (state.role === 'warga' || !url) return kirimDataKeSpreadsheetLangsung(silent);
            perbaruiIndikatorStatusSheet('syncing');
            fetch(url, { method: 'GET', cache: 'no-store' })
                .then(res => res.json())
                .then(data => {
                    if (data && data.ok && !data.empty) {
                        const sudah = muatSudahSinkron();
                        const idLokal = new Set(state.transaksi.map(t => t && t.id).filter(Boolean));
                        let tambahan = 0;
                        []
                            .concat(Array.isArray(data.transaksi) ? data.transaksi : [], Array.isArray(data.extraTransaksi) ? data.extraTransaksi : [])
                            .forEach(t => {
                                if (!t || !t.id || idLokal.has(t.id) || sudah.trx.has(t.id)) return;
                                const tgl = String(t.tanggal || '').trim();
                                const per = clampPeriodeKe2026(tgl ? tgl.slice(0, 7) : t.periode);
                                state.transaksi.push({ ...t, tanggal: tgl || `${per}-21`, periode: per });
                                idLokal.add(t.id);
                                tambahan++;
                            });
                        const kunciLokal = new Set(state.nasabahList.map(kunciNasabah));
                        (Array.isArray(data.nasabahList) ? data.nasabahList : []).forEach(n => {
                            const k = kunciNasabah(n);
                            if (!k || kunciLokal.has(k) || sudah.nas.has(k)) return;
                            state.nasabahList.push(n);
                            kunciLokal.add(k);
                            tambahan++;
                        });
                        if (tambahan > 0) {
                            saveStateToStorage(false);
                            renderAllViews();
                            showToast(`${tambahan} data dari komputer lain digabung sebelum dikirim.`, 'success');
                        }
                    }
                    kirimDataKeSpreadsheetLangsung(silent);
                })
                .catch(err => {
                    console.warn('Gagal mengambil data terbaru sebelum kirim:', err);
                    perbaruiIndikatorStatusSheet('error');
                    if (silent) {
                        showToast('Pengiriman ke Spreadsheet ditunda: data terbaru belum bisa diambil. Data aman di komputer ini.', 'warning');
                        return;
                    }
                    if (window.confirm('Data terbaru dari Spreadsheet tidak bisa diambil, sehingga ada risiko data dari komputer lain tertimpa.\n\nTetap kirim sekarang?')) {
                        kirimDataKeSpreadsheetLangsung(false);
                    }
                });
        }

        function unduhCadanganJSON() {
            if (state.role !== 'admin') {
                showToast('Unduh cadangan khusus akses Simbah (Admin Utama).', 'warning');
                return;
            }
            const isi = {
                dibuat: new Date().toISOString(),
                periodeAktif: state.periodeAktif,
                nasabahList: state.nasabahList,
                jenisSampah: state.jenisSampah,
                transaksi: state.transaksi
            };
            const blob = new Blob([JSON.stringify(isi, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `cadangan-simbah-lincah-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
            showToast('Cadangan data berhasil diunduh.', 'success');
        }

        function kirimViaHiddenFormPost(url, payload) {
            let iframe = document.getElementById('simbah-hidden-sync-frame');
            if (!iframe) {
                iframe = document.createElement('iframe');
                iframe.id = 'simbah-hidden-sync-frame';
                iframe.name = 'simbah_hidden_sync_frame';
                iframe.style.display = 'none';
                document.body.appendChild(iframe);
            }
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = url;
            form.target = 'simbah_hidden_sync_frame';
            form.style.display = 'none';

            const input = document.createElement('input');
            input.type = 'hidden';
            input.name = 'payload';
            input.value = JSON.stringify(payload);
            form.appendChild(input);

            document.body.appendChild(form);
            form.submit();
            setTimeout(() => form.remove(), 3000);
        }
