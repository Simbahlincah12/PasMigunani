        function updatePratinjauNoIndukNasabah() {
            const tahunEl = document.getElementById('input-tahun-nasabah');
            const previewEl = document.getElementById('preview-no-induk-nasabah');
            if (!previewEl) return;
            let tahun = parseInt(tahunEl ? tahunEl.value : '2026', 10);
            if (isNaN(tahun) || tahun < TAHUN_MULAI_PENIMBANGAN) tahun = TAHUN_MULAI_PENIMBANGAN;
            const tahunNasabahCount = state.nasabahList.filter(n =>
                String(n.noInduk || '').includes(`/${tahun}/`)
            ).length;
            const nextNum = String(tahunNasabahCount + 1).padStart(4, '0');
            previewEl.value = `BS.RPM/34.71.01/${tahun}/${nextNum}`;
        }

        function handleSimpanNasabahBaru(e) {
            e.preventDefault();
            if (state.role === 'warga') {
                showToast('Akun Warga hanya memiliki akses lihat data.', 'warning');
                return;
            }
            updatePratinjauNoIndukNasabah();
            const noInduk = document.getElementById('preview-no-induk-nasabah').value.trim();
            const nama = document.getElementById('input-nama-nasabah-baru').value.trim();
            const jenisKelamin = document.getElementById('input-jk-nasabah-baru').value;
            const nik = document.getElementById('input-nik-nasabah-baru').value.trim() || '-';
            const rt = document.getElementById('input-rt-nasabah-baru').value.trim() || 'RT 12';
            const rw = document.getElementById('input-rw-nasabah-baru').value.trim() || 'RW 02';
            const alamat = document.getElementById('input-alamat-nasabah-baru').value.trim() || 'Patangpuluhan WB 3';

            if (!nama) {
                showToast('Masukkan nama nasabah terlebih dahulu.', 'warning');
                return;
            }

            state.nasabahList.push({ noInduk, nama, jenisKelamin, nik, rt, rw, alamat });
            saveStateToStorage();
            closeModal('modal-tambah-nasabah');
            document.getElementById('input-nama-nasabah-baru').value = '';
            document.getElementById('input-nik-nasabah-baru').value = '';

            const inputTimbang = document.getElementById('input-nasabah-timbang');
            if (inputTimbang) inputTimbang.value = nama;

            renderAllViews();
            showToast(`Nasabah "${nama}" (${noInduk}) berhasil ditambahkan.`, 'success');
        }

        function prosesImportPenimbanganTeks() {
            if (state.role === 'warga') {
                showToast('Akun Warga hanya memiliki akses lihat data.', 'warning');
                return;
            }
            const tgl = document.getElementById('import-tgl-timbang')?.value || `${state.periodeAktif}-21`;
            if (tgl < '2026-01-01') {
                showToast('Tanggal import minimal mulai 1 Januari 2026.', 'error');
                return;
            }
            const rawText = (document.getElementById('textarea-import-timbang')?.value || '').trim();
            if (!rawText) {
                showToast('Tempelkan data hasil penimbangan terlebih dahulu.', 'warning');
                return;
            }

            const gantiTransaksi = Boolean(document.getElementById('chk-ganti-transaksi-import')?.checked);
            const periode = clampPeriodeKe2026(tgl.slice(0, 7));
            const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
            const importedRows = [];

            lines.forEach((line, lineIdx) => {
                const parts = line.split(/\t|\s{2,}|;/).map(p => p.trim()).filter(Boolean);
                if (parts.length < 2) return;
                const noIndukAtauNama = parts[0];
                const nasabahObj = state.nasabahList.find(
                    n => n.noInduk === noIndukAtauNama || n.nama.toLowerCase() === noIndukAtauNama.toLowerCase()
                );
                const namaNasabah = nasabahObj ? nasabahObj.nama : noIndukAtauNama;
                const segmen = parts.slice(1).join(' | ').split('|').map(s => s.trim()).filter(Boolean);

                segmen.forEach((seg, segIdx) => {
                    const m = seg.match(/^([^:]+):\s*([\d.,]+)\s*(kg|pcs)?(?:\s*@\s*Rp?\s*([\d.,]+))?(?:\s*=\s*Rp?\s*([\d.,]+))?/i);
                    if (!m) return;
                    const namaJenis = m[1].trim();
                    const berat = parseFloat(String(m[2]).replace(',', '.')) || 0;
                    const satuan = (m[3] || 'kg').toLowerCase();
                    const jenisObj = state.jenisSampah.find(j => j.nama.toLowerCase() === namaJenis.toLowerCase());
                    const harga = m[4]
                        ? parseInt(String(m[4]).replace(/[^\d]/g, ''), 10) || 0
                        : (jenisObj ? Number(jenisObj.harga) || 0 : 0);
                    const nominal = m[5]
                        ? parseInt(String(m[5]).replace(/[^\d]/g, ''), 10) || Math.round(berat * harga)
                        : Math.round(berat * harga);

                    if (berat > 0 || nominal > 0) {
                        importedRows.push({
                            id: `trx-imp-${Date.now()}-${lineIdx}-${segIdx}`,
                            tanggal: tgl,
                            periode,
                            tipe: 'setoran',
                            nasabah: namaNasabah,
                            jenisId: jenisObj ? jenisObj.id : null,
                            jenisKode: jenisObj ? jenisObj.kode : 'JS',
                            jenisNama: jenisObj ? jenisObj.nama : namaJenis,
                            kategori: jenisObj ? jenisObj.kategori : 'Lainnya',
                            satuan: jenisObj ? jenisObj.satuan : satuan,
                            beratKg: Number(berat.toFixed(2)),
                            hargaPerKg: harga,
                            nominal,
                            keterangan: `Import ${noIndukAtauNama}`
                        });
                    }
                });
            });

            if (importedRows.length === 0) {
                showToast('Tidak ada baris penimbangan yang dapat dikenali formatnya.', 'warning');
                return;
            }

            if (gantiTransaksi) {
                state.transaksi = importedRows;
            } else {
                state.transaksi = [...importedRows, ...state.transaksi];
            }

            state.periodeAktif = periode;
            saveStateToStorage();
            populatePeriodeDropdowns();
            closeModal('modal-import-timbang');
            renderAllViews();
            showToast(`${importedRows.length} item penimbangan berhasil diimpor.`, 'success');
        }

        /* =====================================================================
           INISIALISASI APLIKASI
           ===================================================================== */
