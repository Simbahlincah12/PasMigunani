        function handleTambahPenimbangan(e) {
            e.preventDefault();
            if (state.role === 'warga') {
                showToast('Akun Warga hanya memiliki akses lihat data.', 'warning');
                return;
            }
            let tgl = document.getElementById('input-tgl-timbang').value;
            if (!tgl || tgl < '2026-01-01') {
                showToast('Tanggal penimbangan minimal mulai 1 Januari 2026.', 'error');
                return;
            }
            const nasabah = document.getElementById('input-nasabah-timbang').value.trim();
            if (!nasabah) {
                showToast('Masukkan nama nasabah terlebih dahulu.', 'warning');
                return;
            }

            const beratLangsung = parseFloat(document.getElementById('input-berat-kg').value);
            const itemsToSave = [...state.keranjangTimbang];

            if (!isNaN(beratLangsung) && beratLangsung > 0) {
                const jenisId = document.getElementById('input-jenis-sampah').value;
                const catatan = document.getElementById('input-catatan-timbang').value.trim();
                const jenisObj = state.jenisSampah.find(j => j.id === jenisId) || state.jenisSampah[0];
                const hargaPerKg = jenisObj ? Number(jenisObj.harga) || 0 : 0;
                const satuan = jenisObj ? (jenisObj.satuan || 'Kg') : 'Kg';
                itemsToSave.push({
                    jenisId: jenisObj ? jenisObj.id : null,
                    jenisKode: jenisObj ? (jenisObj.kode || 'JS') : 'JS',
                    jenisNama: jenisObj ? jenisObj.nama : 'Sampah',
                    kategori: jenisObj ? (jenisObj.kategori || 'Lainnya') : 'Lainnya',
                    satuan,
                    beratKg: Number(beratLangsung.toFixed(2)),
                    hargaPerKg,
                    nominal: Math.round(beratLangsung * hargaPerKg),
                    keterangan: catatan || 'Setoran penimbangan sampah'
                });
            }

            if (itemsToSave.length === 0) {
                showToast('Isi berat/volume sampah atau tambahkan item ke keranjang timbang.', 'warning');
                return;
            }

            const periode = clampPeriodeKe2026(tgl.slice(0, 7));
            let totalNominalBaru = 0;

            itemsToSave.forEach((item, idx) => {
                totalNominalBaru += item.nominal;
                state.transaksi.unshift({
                    id: 'trx-' + Date.now() + '-' + idx,
                    tanggal: tgl,
                    periode,
                    tipe: 'setoran',
                    nasabah,
                    jenisId: item.jenisId,
                    jenisKode: item.jenisKode,
                    jenisNama: item.jenisNama,
                    kategori: item.kategori,
                    satuan: item.satuan,
                    beratKg: item.beratKg,
                    hargaPerKg: item.hargaPerKg,
                    nominal: item.nominal,
                    keterangan: item.keterangan
                });
            });

            state.keranjangTimbang = [];
            state.periodeAktif = periode;
            saveStateToStorage(false);
            kirimDataKeSpreadsheet(false);
            populatePeriodeDropdowns();
            sinkronkanTanggalInputDenganPeriode();

            const filterTipeEl = document.getElementById('filter-tipe-input');
            if (filterTipeEl) filterTipeEl.value = 'semua';

            document.getElementById('input-berat-kg').value = '';
            document.getElementById('input-catatan-timbang').value = '';
            renderAllViews();
            showToast(`Setoran ${nasabah} pada ${formatPeriodeLabel(periode)} (${itemsToSave.length} item, ${formatRupiah(totalNominalBaru)}) tersimpan.`, 'success');
        }

        function renderAllViews() {
            const judulDash = document.getElementById('judul-periode-dashboard');
            if (judulDash) {
                judulDash.textContent = `Pembukuan Bank Sampah — ${formatPeriodeLabel(state.periodeAktif)}`;
            }

            const trxPeriode = getTransaksiPeriodeAktif();
            const badgeTrx = document.getElementById('badge-tab-trx');
            if (badgeTrx) badgeTrx.textContent = String(trxPeriode.length);

            const badgeJenis = document.getElementById('badge-tab-jenis');
            if (badgeJenis) badgeJenis.textContent = String(state.jenisSampah.length);

            let totalBerat = 0;
            let totalSetoran = 0;
            let countSetoran = 0;
            let totalTarik = 0;
            let countTarik = 0;

            trxPeriode.forEach(trx => {
                if (trx.tipe === 'setoran') {
                    totalBerat += Number(trx.beratKg) || 0;
                    totalSetoran += Number(trx.nominal) || 0;
                    countSetoran += 1;
                } else if (trx.tipe === 'penarikan') {
                    totalTarik += Number(trx.nominal) || 0;
                    countTarik += 1;
                }
            });

            const elBerat = document.getElementById('kpi-total-berat');
            const elBeratSub = document.getElementById('kpi-total-berat-sub');
            const elSetor = document.getElementById('kpi-total-setoran');
            const elTarik = document.getElementById('kpi-total-tarik');
            const elTarikSub = document.getElementById('kpi-total-tarik-sub');
            const elSaldoBersih = document.getElementById('kpi-saldo-bersih');
            const elJmlNasabah = document.getElementById('kpi-jumlah-nasabah');

            if (elBerat) elBerat.textContent = formatKg(totalBerat);
            if (elBeratSub) elBeratSub.textContent = `${countSetoran} item setoran (${formatPeriodeLabel(state.periodeAktif)})`;
            if (elSetor) elSetor.textContent = formatRupiah(totalSetoran);
            if (elTarik) elTarik.textContent = formatRupiah(totalTarik);
            if (elTarikSub) elTarikSub.textContent = `${countTarik} transaksi penarikan`;

            const saldoMap = hitungSaldoSemuaNasabah();
            const allNasabah = Object.values(saldoMap);
            const totalSaldoSemua = allNasabah.reduce((acc, n) => acc + (Number(n.saldo) || 0), 0);
            if (elSaldoBersih) elSaldoBersih.textContent = formatRupiah(totalSaldoSemua);
            if (elJmlNasabah) elJmlNasabah.textContent = `${allNasabah.length} nasabah terdaftar`;

            const basisBruto = Math.round(totalSetoran);
            const porsi70 = Math.round(basisBruto * 0.7);
            const porsi20 = Math.round(basisBruto * 0.2);
            const porsi10 = Math.max(0, basisBruto - porsi70 - porsi20);

            const elBasis = document.getElementById('pembagian-dashboard-total-setoran');
            const elP70 = document.getElementById('rekap-bagi-70-nasabah');
            const elP20 = document.getElementById('rekap-bagi-20-pengelola');
            const elP10 = document.getElementById('rekap-bagi-10-kasrt');
            if (elBasis) elBasis.textContent = `Basis Setoran: ${formatRupiah(basisBruto)}`;
            if (elP70) elP70.textContent = formatRupiah(porsi70);
            if (elP20) elP20.textContent = formatRupiah(porsi20);
            if (elP10) elP10.textContent = formatRupiah(porsi10);

            populateFormSelectOptions();
            renderDashboardTables(trxPeriode, allNasabah);
            renderInputTransaksiTable();
            renderDaftarNasabahCards(allNasabah);
            renderJenisSampahTable();
            renderRekapanJenisSampah();
            renderRekapanNasabahTable();
            renderPembagianHasilNasabahTable();
            renderBukuBesarTable();
            renderCharts();
        }

        function getUrutanJenisIndex(id, nama) {
            const idx = state.jenisSampah.findIndex(j => (id && j.id === id) || (nama && j.nama === nama));
            return idx === -1 ? 9999 : idx;
        }

        function generateKodeJenisOtomatis(kategori, excludeId = '') {
            const prefixMap = {
                'Kertas': 'KR',
                'Plastik': 'PL',
                'Logam': 'LG',
                'Kaca/Lainnya': 'KC'
            };
            const prefix = prefixMap[kategori] || 'JS';
            let maxNum = 0;

            state.jenisSampah.forEach(j => {
                if (excludeId && j.id === excludeId) return;
                const kode = String(j.kode || '').trim().toUpperCase();
                const match = kode.match(new RegExp(`^${prefix}-(\\d+)$`));
                if (match && match[1]) {
                    const num = parseInt(match[1], 10);
                    if (!isNaN(num) && num > maxNum) {
                        maxNum = num;
                    }
                }
            });

            return `${prefix}-${String(maxNum + 1).padStart(2, '0')}`;
        }

        function otomatiskanKodeJenisSampah(forceUpdate = false) {
            try {
                const katEl = document.getElementById('input-kategori-jenis-tab4');
                const kodeEl = document.getElementById('input-kode-jenis-tab4');
                const editIdEl = document.getElementById('edit-jenis-id-tab4');
                if (!katEl || !kodeEl) return;

                const isEditing = Boolean(editIdEl && editIdEl.value.trim());
                const isAuto = kodeEl.dataset.autoGenerated !== '0';

                if (!isEditing && (forceUpdate || isAuto || !kodeEl.value.trim())) {
                    kodeEl.value = generateKodeJenisOtomatis(katEl.value);
                    kodeEl.dataset.autoGenerated = '1';
                }
            } catch (err) {
                console.warn('Gagal mengotomatiskan kode jenis sampah:', err);
            }
        }

        function populateFormSelectOptions() {
            const datalist = document.getElementById('daftar-nasabah-datalist');
            if (datalist) {
                datalist.innerHTML = state.nasabahList.map(n => `<option value="${escapeHtml(n.nama)}">${escapeHtml(n.noInduk || '')}</option>`).join('');
            }

            const selectTarik = document.getElementById('input-nasabah-tarik');
            if (selectTarik) {
                const prev = selectTarik.value;
                selectTarik.innerHTML = state.nasabahList.map(n =>
                    `<option value="${escapeHtml(n.nama)}" ${n.nama === prev ? 'selected' : ''}>${escapeHtml(n.nama)}</option>`
                ).join('');
                tampilkanSaldoNasabahTarik();
            }

            const selectJenis = document.getElementById('input-jenis-sampah');
            if (selectJenis) {
                const prevJenis = selectJenis.value;
                selectJenis.innerHTML = state.jenisSampah.map(j =>
                    `<option value="${escapeHtml(j.id)}" ${j.id === prevJenis ? 'selected' : ''}>${escapeHtml(j.kode || 'JS')} - ${escapeHtml(j.nama)} (${formatRupiah(j.harga)}/${escapeHtml(j.satuan || 'kg')})</option>`
                ).join('');
                updateEstimasiRupiah();
            }
        }

        function tampilkanDropdownNasabahTimbang() {
            filterDropdownNasabahTimbang();
        }

        function filterDropdownNasabahTimbang() {
            const input = document.getElementById('input-nasabah-timbang');
            const box = document.getElementById('dropdown-nasabah-timbang');
            if (!input || !box) return;
            const q = input.value.trim().toLowerCase();
            const hasil = state.nasabahList.filter(n =>
                !q ||
                String(n.nama || '').toLowerCase().includes(q) ||
                String(n.noInduk || '').toLowerCase().includes(q) ||
                String(n.alamat || '').toLowerCase().includes(q)
            );
            if (hasil.length === 0) {
                box.innerHTML = `<div class="px-3 py-2 text-xs text-slate-400">Tidak ditemukan. Ketik nama baru untuk langsung mencatat.</div>`;
            } else {
                box.innerHTML = hasil.map(n => `
                    <button type="button" onmousedown="pilihNasabahTimbang('${escapeHtml(n.nama).replace(/'/g, "\\'")}')" class="w-full text-left px-3 py-2 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 transition-colors flex items-center justify-between gap-2">
                        <span class="text-xs font-bold text-slate-800 dark:text-slate-100">${escapeHtml(n.nama)}</span>
                        <span class="text-[10px] font-mono text-slate-400">${escapeHtml(n.noInduk || '')}</span>
                    </button>
                `).join('');
            }
            box.classList.remove('hidden');
        }

        function pilihNasabahTimbang(nama) {
            const input = document.getElementById('input-nasabah-timbang');
            const box = document.getElementById('dropdown-nasabah-timbang');
            if (input) input.value = nama;
            if (box) box.classList.add('hidden');
        }

        function sembunyikanDropdownNasabahTimbangDelayed() {
            setTimeout(() => {
                const box = document.getElementById('dropdown-nasabah-timbang');
                if (box) box.classList.add('hidden');
            }, 180);
        }

        function updateEstimasiRupiah() {
            const jenisId = document.getElementById('input-jenis-sampah')?.value;
            const berat = parseFloat(document.getElementById('input-berat-kg')?.value) || 0;
            const jenisObj = state.jenisSampah.find(j => j.id === jenisId) || state.jenisSampah[0];
            const harga = jenisObj ? Number(jenisObj.harga) || 0 : 0;
            const satuan = jenisObj ? (jenisObj.satuan || 'kg') : 'kg';

            const lblSatuan = document.getElementById('label-satuan-input');
            const infoHarga = document.getElementById('info-harga-satuan');
            const estRp = document.getElementById('estimasi-nilai-rupiah');

            if (lblSatuan) lblSatuan.textContent = satuan;
            if (infoHarga) infoHarga.textContent = `Tarif: ${formatRupiah(harga)} / ${satuan}`;
            if (estRp) estRp.textContent = formatRupiah(Math.round(berat * harga));
        }

        function tambahItemKeKeranjangTimbang() {
            const jenisId = document.getElementById('input-jenis-sampah')?.value;
            const berat = parseFloat(document.getElementById('input-berat-kg')?.value);
            const catatan = document.getElementById('input-catatan-timbang')?.value.trim() || '';
            if (isNaN(berat) || berat <= 0) {
                showToast('Masukkan berat/volume lebih dari 0 sebelum menambah ke keranjang.', 'warning');
                return;
            }
            const jenisObj = state.jenisSampah.find(j => j.id === jenisId) || state.jenisSampah[0];
            const hargaPerKg = jenisObj ? Number(jenisObj.harga) || 0 : 0;
            const satuan = jenisObj ? (jenisObj.satuan || 'kg') : 'kg';

            state.keranjangTimbang.push({
                jenisId: jenisObj ? jenisObj.id : null,
                jenisKode: jenisObj ? (jenisObj.kode || 'JS') : 'JS',
                jenisNama: jenisObj ? jenisObj.nama : 'Sampah',
                kategori: jenisObj ? (jenisObj.kategori || 'Lainnya') : 'Lainnya',
                satuan,
                beratKg: Number(berat.toFixed(2)),
                hargaPerKg,
                nominal: Math.round(berat * hargaPerKg),
                keterangan: catatan || 'Setoran penimbangan sampah'
            });

            document.getElementById('input-berat-kg').value = '';
            updateEstimasiRupiah();
            renderKeranjangTimbang();
        }

        function renderKeranjangTimbang() {
            const box = document.getElementById('keranjang-timbang-box');
            const listEl = document.getElementById('keranjang-list');
            const countEl = document.getElementById('keranjang-count');
            const totalEl = document.getElementById('keranjang-total-rp');
            if (!box || !listEl) return;

            if (state.keranjangTimbang.length === 0) {
                box.classList.add('hidden');
                return;
            }
            box.classList.remove('hidden');
            if (countEl) countEl.textContent = String(state.keranjangTimbang.length);
            const totalRp = state.keranjangTimbang.reduce((acc, it) => acc + (Number(it.nominal) || 0), 0);
            if (totalEl) totalEl.textContent = formatRupiah(totalRp);

            listEl.innerHTML = state.keranjangTimbang.map((it, i) => `
                <div class="py-1.5 flex items-center justify-between gap-2">
                    <span><strong>${escapeHtml(it.jenisNama)}</strong> (${formatKg(it.beratKg, it.satuan)})</span>
                    <div class="flex items-center gap-2">
                        <span class="font-bold text-emerald-700 dark:text-emerald-300">${formatRupiah(it.nominal)}</span>
                        <button type="button" onclick="hapusItemKeranjang(${i})" class="text-rose-600 font-bold">×</button>
                    </div>
                </div>
            `).join('');
        }

        function hapusItemKeranjang(idx) {
            state.keranjangTimbang.splice(idx, 1);
            renderKeranjangTimbang();
        }

        function kosongkanKeranjangTimbang() {
            state.keranjangTimbang = [];
            renderKeranjangTimbang();
        }

        function tampilkanSaldoNasabahTarik() {
            const nama = document.getElementById('input-nasabah-tarik')?.value || '';
            const saldoMap = hitungSaldoSemuaNasabah();
            const saldo = saldoMap[nama] ? saldoMap[nama].saldo : 0;
            const infoEl = document.getElementById('info-saldo-nasabah-tarik');
            if (infoEl) infoEl.textContent = `Saldo tersedia (${nama || '-'}): ${formatRupiah(saldo)}`;
        }

        function handleTambahPenarikan(e) {
            e.preventDefault();
            if (state.role === 'warga') {
                showToast('Akun Warga hanya memiliki akses lihat data.', 'warning');
                return;
            }
            const tgl = document.getElementById('input-tgl-tarik').value;
            const nasabah = document.getElementById('input-nasabah-tarik').value;
            const nominal = parseInt(document.getElementById('input-nominal-tarik').value, 10);
            const ket = document.getElementById('input-ket-tarik').value.trim();

            if (!tgl || tgl < '2026-01-01' || !nasabah || isNaN(nominal) || nominal <= 0) {
                showToast('Lengkapi tanggal, nasabah, dan nominal penarikan.', 'warning');
                return;
            }

            const saldoMap = hitungSaldoSemuaNasabah();
            const saldoSaatIni = saldoMap[nasabah] ? saldoMap[nasabah].saldo : 0;
            if (nominal > saldoSaatIni) {
                showToast(`Saldo ${nasabah} (${formatRupiah(saldoSaatIni)}) tidak mencukupi.`, 'error');
                return;
            }

            const periode = clampPeriodeKe2026(tgl.slice(0, 7));
            state.transaksi.unshift({
                id: 'trx-tarik-' + Date.now(),
                tanggal: tgl,
                periode,
                tipe: 'penarikan',
                nasabah,
                jenisId: null,
                jenisKode: 'TRK',
                jenisNama: 'Penarikan Saldo',
                kategori: 'Penarikan',
                satuan: '-',
                beratKg: 0,
                hargaPerKg: 0,
                nominal,
                keterangan: ket || 'Penarikan tunai saldo tabungan'
            });

            state.periodeAktif = periode;
            saveStateToStorage();
            populatePeriodeDropdowns();
            document.getElementById('input-nominal-tarik').value = '';
            document.getElementById('input-ket-tarik').value = '';
            renderAllViews();
            showToast(`Penarikan ${formatRupiah(nominal)} untuk ${nasabah} berhasil dicatat.`, 'success');
        }

        function fokusFormPenimbanganSusulan() {
            switchMainTab('input');
            const inputNasabah = document.getElementById('input-nasabah-timbang');
            if (inputNasabah) {
                inputNasabah.scrollIntoView({ behavior: 'smooth', block: 'center' });
                inputNasabah.focus();
            }
        }

        function renderDashboardTables(trxPeriode, allNasabah) {
            const tahunAktif = clampPeriodeKe2026(state.periodeAktif).slice(0, 4);
            const bulanAktifMm = clampPeriodeKe2026(state.periodeAktif).slice(5, 7);
            const bulanAktifIdx = Math.max(0, Math.min(11, parseInt(bulanAktifMm, 10) - 1));

            const trxSetoranTahun = state.transaksi.filter(t => {
                if (t.tipe !== 'setoran') return false;
                const per = clampPeriodeKe2026(t.tanggal ? t.tanggal.slice(0, 7) : t.periode);
                return per.startsWith(tahunAktif);
            });

            // 1. TABEL PENDAPATAN SATU TAHUN NASABAH (PER BULAN, JUMLAH 1 TAHUN & PROSENTASE)
            const judulNasabahThn = document.getElementById('judul-pendapatan-nasabah-tahunan');
            const subNasabahThn = document.getElementById('sub-pendapatan-nasabah-tahunan');
            const badgeNasabahThn = document.getElementById('badge-total-pendapatan-nasabah-tahun');
            if (judulNasabahThn) judulNasabahThn.textContent = `1. Pendapatan Satu Tahun Nasabah — Tahun ${tahunAktif}`;
            if (subNasabahThn) subNasabahThn.textContent = `Rincian pendapatan setoran per bulan (Jan–Des ${tahunAktif}), total 1 tahun, dan prosentase kontribusi nasabah`;

            const nasabahYearMap = {};
            state.nasabahList.forEach(n => {
                const nm = String(n.nama || '').trim();
                if (!nm) return;
                nasabahYearMap[nm] = {
                    nama: nm,
                    noInduk: n.noInduk || '-',
                    bulanan: Array(12).fill(0),
                    totalTahun: 0
                };
            });

            trxSetoranTahun.forEach(t => {
                const nm = String(t.nasabah || '').trim();
                if (!nm) return;
                if (!nasabahYearMap[nm]) {
                    nasabahYearMap[nm] = {
                        nama: nm,
                        noInduk: '-',
                        bulanan: Array(12).fill(0),
                        totalTahun: 0
                    };
                }
                const per = clampPeriodeKe2026(t.tanggal ? t.tanggal.slice(0, 7) : t.periode);
                const mIdx = Math.max(0, Math.min(11, parseInt(per.slice(5, 7), 10) - 1));
                const nom = Number(t.nominal) || 0;
                nasabahYearMap[nm].bulanan[mIdx] += nom;
                nasabahYearMap[nm].totalTahun += nom;
            });

            const nasabahRows = Object.values(nasabahYearMap).sort(
                (a, b) => b.totalTahun - a.totalTahun || a.nama.localeCompare(b.nama)
            );
            const grandTotalNasabahTahun = nasabahRows.reduce((acc, r) => acc + r.totalTahun, 0);
            const sumBulanNasabah = Array(12).fill(0);
            nasabahRows.forEach(r => {
                for (let m = 0; m < 12; m++) sumBulanNasabah[m] += r.bulanan[m];
            });

            if (badgeNasabahThn) {
                badgeNasabahThn.textContent = `Total ${tahunAktif}: ${formatRupiah(grandTotalNasabahTahun)}`;
            }

            const tbodyNasabahThn = document.getElementById('tbody-pendapatan-nasabah-tahunan');
            const tfootNasabahThn = document.getElementById('tfoot-pendapatan-nasabah-tahunan');
            if (tbodyNasabahThn) {
                if (nasabahRows.length === 0) {
                    tbodyNasabahThn.innerHTML = `<tr><td colspan="16" class="py-6 text-center text-slate-400">Belum ada data nasabah untuk tahun ${tahunAktif}.</td></tr>`;
                } else {
                    tbodyNasabahThn.innerHTML = nasabahRows.map((r, idx) => {
                        const persen = grandTotalNasabahTahun > 0
                            ? (r.totalTahun / grandTotalNasabahTahun) * 100
                            : 0;
                        const bulanCells = r.bulanan.map((val, mIdx) => {
                            const isActiveMonth = mIdx === bulanAktifIdx;
                            const highlightCls = isActiveMonth ? 'bg-emerald-50/70 dark:bg-emerald-950/30 font-bold' : '';
                            return `<td class="py-2 px-1.5 text-right whitespace-nowrap ${highlightCls} ${val > 0 ? 'text-slate-800 dark:text-slate-100' : 'text-slate-300 dark:text-slate-600'}">${val > 0 ? Math.round(val).toLocaleString('id-ID') : '-'}</td>`;
                        }).join('');

                        return `
                            <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                <td class="py-2 px-2 sticky left-0 bg-white dark:bg-slate-900 text-slate-500 font-semibold">${idx + 1}</td>
                                <td class="py-2 px-2 sticky left-8 bg-white dark:bg-slate-900 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">${escapeHtml(r.nama)}</td>
                                ${bulanCells}
                                <td class="py-2 px-2 text-right font-extrabold whitespace-nowrap text-emerald-700 dark:text-emerald-300">${formatRupiah(r.totalTahun)}</td>
                                <td class="py-2 pl-2 pr-2 text-right whitespace-nowrap">
                                    <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold ${persen > 0 ? 'bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}">
                                        ${persen.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%
                                    </span>
                                </td>
                            </tr>
                        `;
                    }).join('');
                }
            }

            if (tfootNasabahThn) {
                const totalBulanCells = sumBulanNasabah.map((val, mIdx) => {
                    const isActiveMonth = mIdx === bulanAktifIdx;
                    return `<td class="py-2.5 px-1.5 text-right whitespace-nowrap ${isActiveMonth ? 'bg-emerald-100/80 dark:bg-emerald-900/40' : ''} text-slate-900 dark:text-white">${val > 0 ? Math.round(val).toLocaleString('id-ID') : '0'}</td>`;
                }).join('');
                tfootNasabahThn.innerHTML = `
                    <tr>
                        <td colspan="2" class="py-2.5 px-2 sticky left-0 bg-emerald-50 dark:bg-emerald-950 text-slate-900 dark:text-white">TOTAL (${nasabahRows.length} Nasabah)</td>
                        ${totalBulanCells}
                        <td class="py-2.5 px-2 text-right whitespace-nowrap text-emerald-800 dark:text-emerald-200">${formatRupiah(grandTotalNasabahTahun)}</td>
                        <td class="py-2.5 pl-2 pr-2 text-right whitespace-nowrap text-sky-800 dark:text-sky-200">${grandTotalNasabahTahun > 0 ? '100,0%' : '0,0%'}</td>
                    </tr>
                `;
            }

            // 2. TABEL PENDAPATAN JENIS SAMPAH SETIAP BULAN DAN SATU TAHUN
            const judulJenisThn = document.getElementById('judul-pendapatan-jenis-tahunan');
            const badgeJenisThn = document.getElementById('badge-total-pendapatan-jenis-tahun');
            if (judulJenisThn) judulJenisThn.textContent = `2. Pendapatan Jenis Sampah Setiap Bulan & Satu Tahun (${tahunAktif})`;

            const jenisYearMap = {};
            const orderedJenis = [...state.jenisSampah].sort(
                (a, b) => getUrutanJenisIndex(a.id, a.nama) - getUrutanJenisIndex(b.id, b.nama)
            );
            orderedJenis.forEach(j => {
                jenisYearMap[j.nama] = {
                    kode: j.kode || 'JS',
                    nama: j.nama,
                    bulanan: Array(12).fill(0),
                    totalTahun: 0
                };
            });

            trxSetoranTahun.forEach(t => {
                const jNama = String(t.jenisNama || 'Lainnya').trim();
                if (!jenisYearMap[jNama]) {
                    jenisYearMap[jNama] = {
                        kode: t.jenisKode || 'JS',
                        nama: jNama,
                        bulanan: Array(12).fill(0),
                        totalTahun: 0
                    };
                }
                const per = clampPeriodeKe2026(t.tanggal ? t.tanggal.slice(0, 7) : t.periode);
                const mIdx = Math.max(0, Math.min(11, parseInt(per.slice(5, 7), 10) - 1));
                const nom = Number(t.nominal) || 0;
                jenisYearMap[jNama].bulanan[mIdx] += nom;
                jenisYearMap[jNama].totalTahun += nom;
            });

            const jenisRows = Object.values(jenisYearMap);
            const grandTotalJenisTahun = jenisRows.reduce((acc, r) => acc + r.totalTahun, 0);
            const sumBulanJenis = Array(12).fill(0);
            jenisRows.forEach(r => {
                for (let m = 0; m < 12; m++) sumBulanJenis[m] += r.bulanan[m];
            });

            if (badgeJenisThn) {
                badgeJenisThn.textContent = `Total ${tahunAktif}: ${formatRupiah(grandTotalJenisTahun)}`;
            }

            const tbodyJenisThn = document.getElementById('tbody-pendapatan-jenis-tahunan');
            const tfootJenisThn = document.getElementById('tfoot-pendapatan-jenis-tahunan');
            if (tbodyJenisThn) {
                if (jenisRows.length === 0) {
                    tbodyJenisThn.innerHTML = `<tr><td colspan="15" class="py-6 text-center text-slate-400">Belum ada data jenis sampah untuk tahun ${tahunAktif}.</td></tr>`;
                } else {
                    tbodyJenisThn.innerHTML = jenisRows.map(r => {
                        const bulanCells = r.bulanan.map((val, mIdx) => {
                            const isActiveMonth = mIdx === bulanAktifIdx;
                            const highlightCls = isActiveMonth ? 'bg-teal-50/70 dark:bg-teal-950/30 font-bold' : '';
                            return `<td class="py-2 px-1.5 text-right whitespace-nowrap ${highlightCls} ${val > 0 ? 'text-slate-800 dark:text-slate-100' : 'text-slate-300 dark:text-slate-600'}">${val > 0 ? Math.round(val).toLocaleString('id-ID') : '-'}</td>`;
                        }).join('');

                        return `
                            <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                <td class="py-2 px-2 sticky left-0 bg-white dark:bg-slate-900 font-mono text-[10px] font-bold text-slate-500">${escapeHtml(r.kode)}</td>
                                <td class="py-2 px-2 sticky left-12 bg-white dark:bg-slate-900 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">${escapeHtml(r.nama)}</td>
                                ${bulanCells}
                                <td class="py-2 pl-2 pr-2 text-right font-extrabold whitespace-nowrap text-teal-700 dark:text-teal-300">${formatRupiah(r.totalTahun)}</td>
                            </tr>
                        `;
                    }).join('');
                }
            }

            if (tfootJenisThn) {
                const totalBulanCells = sumBulanJenis.map((val, mIdx) => {
                    const isActiveMonth = mIdx === bulanAktifIdx;
                    return `<td class="py-2.5 px-1.5 text-right whitespace-nowrap ${isActiveMonth ? 'bg-teal-100/80 dark:bg-teal-900/40' : ''} text-slate-900 dark:text-white">${val > 0 ? Math.round(val).toLocaleString('id-ID') : '0'}</td>`;
                }).join('');
                tfootJenisThn.innerHTML = `
                    <tr>
                        <td colspan="2" class="py-2.5 px-2 sticky left-0 bg-teal-50 dark:bg-teal-950 text-slate-900 dark:text-white">TOTAL (${jenisRows.length} Jenis)</td>
                        ${totalBulanCells}
                        <td class="py-2.5 pl-2 pr-2 text-right whitespace-nowrap text-teal-800 dark:text-teal-200">${formatRupiah(grandTotalJenisTahun)}</td>
                    </tr>
                `;
            }
        }

        function renderInputTransaksiTable() {
            const tbody = document.getElementById('tbody-transaksi-input');
            if (!tbody) return;
            const filterTipe = document.getElementById('filter-tipe-input')?.value || 'semua';
            const trxPeriodeSemua = getTransaksiPeriodeAktif();
            const trxList = trxPeriodeSemua.filter(t => filterTipe === 'semua' || t.tipe === filterTipe);

            let sumSetor = 0;
            let sumTarik = 0;
            let sumBerat = 0;
            trxPeriodeSemua.forEach(t => {
                if (t.tipe === 'setoran') {
                    sumSetor += Number(t.nominal) || 0;
                    sumBerat += Number(t.beratKg) || 0;
                } else if (t.tipe === 'penarikan') {
                    sumTarik += Number(t.nominal) || 0;
                }
            });

            const badgeMutasi = document.getElementById('badge-mutasi-periode-input');
            const elSetor = document.getElementById('mutasi-input-total-setor');
            const elTarik = document.getElementById('mutasi-input-total-tarik');
            const elBerat = document.getElementById('mutasi-input-total-berat');
            if (badgeMutasi) badgeMutasi.textContent = `${trxPeriodeSemua.length} Transaksi`;
            if (elSetor) elSetor.textContent = formatRupiah(sumSetor);
            if (elTarik) elTarik.textContent = formatRupiah(sumTarik);
            if (elBerat) elBerat.textContent = formatKg(sumBerat);

            if (trxList.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">Belum ada transaksi pada ${formatPeriodeLabel(state.periodeAktif)}.</td></tr>`;
                return;
            }

            // Kelompokkan setoran per tanggal + nama nasabah agar 1 nama tampil sebagai 1 baris transaksi
            const groupedEntries = [];
            const setoranGroupMap = {};
            trxList.forEach(trx => {
                if (trx.tipe === 'setoran') {
                    const key = `${trx.tanggal}__${String(trx.nasabah || '').trim()}`;
                    if (!setoranGroupMap[key]) {
                        setoranGroupMap[key] = {
                            kind: 'setoran_group',
                            tanggal: trx.tanggal,
                            nasabah: trx.nasabah,
                            items: [],
                            ids: [],
                            nominal: 0
                        };
                        groupedEntries.push(setoranGroupMap[key]);
                    }
                    setoranGroupMap[key].items.push(trx);
                    setoranGroupMap[key].ids.push(trx.id);
                    setoranGroupMap[key].nominal += Number(trx.nominal) || 0;
                } else {
                    groupedEntries.push({
                        kind: 'penarikan',
                        trx
                    });
                }
            });

            const canEdit = state.role === 'admin' || state.role === 'petugas';
            const canDel = state.role === 'admin';

            tbody.innerHTML = groupedEntries.map(entry => {
                if (entry.kind === 'setoran_group') {
                    const rincianHtml = entry.items.map(it => {
                        const editBtn = canEdit
                            ? `<button type="button" onclick="bukaModalEditTransaksi('${it.id}')" class="ml-1.5 px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[10px] font-bold">Edit</button>`
                            : '';
                        const delBtn = canDel
                            ? `<button type="button" onclick="hapusTransaksi('${it.id}')" class="ml-1 px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold">Hapus</button>`
                            : '';
                        return `
                            <div class="flex flex-wrap items-center justify-between gap-1 py-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                <span>• <strong>${escapeHtml(it.jenisNama)}</strong> (${formatKg(it.beratKg, it.satuan)}) = <span class="font-bold text-emerald-700 dark:text-emerald-400">${formatRupiah(it.nominal)}</span></span>
                                <span class="inline-flex items-center">${editBtn}${delBtn}</span>
                            </div>
                        `;
                    }).join('');

                    const bulkDelBtn = canDel && entry.ids.length > 1
                        ? `<button type="button" onclick="hapusBanyakTransaksi(${JSON.stringify(entry.ids).replace(/"/g, '&quot;')})" class="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[11px] font-bold">Hapus Semua</button>`
                        : `<span class="text-[10px] text-slate-400">1 Transaksi</span>`;

                    return `
                        <tr class="align-top">
                            <td class="py-2.5 pr-2 whitespace-nowrap text-slate-500">${escapeHtml(entry.tanggal)}</td>
                            <td class="py-2.5 px-2 font-extrabold text-slate-800 dark:text-slate-100 whitespace-nowrap">${escapeHtml(entry.nasabah)}</td>
                            <td class="py-2.5 px-2">
                                <span class="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mb-1">SETORAN (${entry.items.length} item)</span>
                                <div class="divide-y divide-slate-100 dark:divide-slate-800/70">${rincianHtml}</div>
                            </td>
                            <td class="py-2.5 px-2 text-right font-extrabold whitespace-nowrap text-emerald-700 dark:text-emerald-400">+${formatRupiah(entry.nominal)}</td>
                            <td class="py-2.5 pl-2 text-center whitespace-nowrap">${bulkDelBtn}</td>
                        </tr>
                    `;
                }

                const trx = entry.trx;
                return `
                    <tr class="align-top">
                        <td class="py-2.5 pr-2 whitespace-nowrap text-slate-500">${escapeHtml(trx.tanggal)}</td>
                        <td class="py-2.5 px-2 font-extrabold text-slate-800 dark:text-slate-100 whitespace-nowrap">${escapeHtml(trx.nasabah)}</td>
                        <td class="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                            <span class="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 mr-1">TARIK</span>
                            ${escapeHtml(trx.keterangan || 'Penarikan')}
                        </td>
                        <td class="py-2.5 px-2 text-right font-extrabold whitespace-nowrap text-amber-600">-${formatRupiah(trx.nominal)}</td>
                        <td class="py-2.5 pl-2 text-center whitespace-nowrap">
                            ${canEdit ? `<button type="button" onclick="bukaModalEditTransaksi('${trx.id}')" class="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[11px] font-bold mr-1">Edit</button>` : ''}
                            ${canDel ? `<button type="button" onclick="hapusTransaksi('${trx.id}')" class="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[11px] font-bold">Hapus</button>` : ''}
                        </td>
                    </tr>
                `;
            }).join('');
        }

        function renderDaftarNasabahCards(allNasabah) {
            const badge = document.getElementById('badge-jumlah-nasabah-list');
            const grid = document.getElementById('grid-daftar-nasabah');
            if (badge) badge.textContent = `${allNasabah.length} Nasabah`;
            if (!grid) return;

            grid.innerHTML = allNasabah.map(n => `
                <div class="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/70">
                    <div class="min-w-0 flex-1">
                        <p class="text-xs font-extrabold text-slate-800 dark:text-slate-100 leading-snug break-words">${escapeHtml(n.nama)}</p>
                        <p class="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">${escapeHtml(n.noInduk || '-')}</p>
                    </div>
                    <span class="text-xs font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">${formatRupiah(n.saldo)}</span>
                </div>
            `).join('');
        }

        function openModalTambahNasabah() {
            const inputTahun = document.getElementById('input-tahun-nasabah');
            if (inputTahun) inputTahun.value = state.periodeAktif.slice(0, 4) || '2026';
            updatePratinjauNoIndukNasabah();
            openModal('modal-tambah-nasabah');
        }

        function openModal(modalId) {
            if (modalId === 'modal-spreadsheet-config' && state.role === 'warga') {
                showToast('Akun Warga tidak memiliki akses ke pengaturan Spreadsheet & sinkronisasi.', 'warning');
                return;
            }
            const modal = document.getElementById(modalId);
            if (!modal) return;
            if (modalId === 'modal-spreadsheet-config') {
                const logoInput = document.getElementById('cfg-logo-url');
                const webhookInput = document.getElementById('cfg-webhook-url');
                const autoSyncEl = document.getElementById('cfg-auto-sync');
                if (logoInput) logoInput.value = state.config.logoUrl || EARLY_LOGO_PRIMARY;
                if (webhookInput) webhookInput.value = state.config.webhookUrl || '';
                if (autoSyncEl) autoSyncEl.checked = state.config.autoSync !== false;
                updateLogoPreviewInput();
                perbaruiIndikatorStatusSheet();
            }
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function closeModal(modalId) {
            const modal = document.getElementById(modalId);
            if (!modal) return;
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }

        function bukaDaftarAkunAdmin() {
            if (state.role !== 'admin') return;
            renderDaftarAkunAdminTable();
            isiFormEditAkunAdmin();
            openModal('modal-daftar-akun-admin');
        }

        function renderDaftarAkunAdminTable() {
            const tbody = document.getElementById('tbody-daftar-akun-admin');
            if (!tbody) return;
            const akunRows = [
                { roleLabel: 'Admin Utama (Simbah)', username: state.auth.username || 'simbah', pin: state.auth.pin || 'Rahasia29317!' },
                { roleLabel: 'Petugas Timbang', username: state.auth.petugasUsername || 'petugas', pin: state.auth.petugasPin || 'Simbah 1234567' },
                { roleLabel: 'Warga / Nasabah', username: state.auth.wargaUsername || 'warga', pin: state.auth.wargaPin || 'Lihat Simbah' }
            ];
            tbody.innerHTML = akunRows.map((ak, idx) => `
                <tr>
                    <td class="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">${escapeHtml(ak.roleLabel)}</td>
                    <td class="py-2.5 px-3 font-mono font-semibold text-emerald-700 dark:text-emerald-400">${escapeHtml(ak.username)}</td>
                    <td class="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-200">${escapeHtml(ak.pin)}</td>
                    <td class="py-2.5 px-3 text-center">
                        <button type="button" onclick="salinKredensialAkun(${idx})" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950 text-[11px] font-bold text-slate-700 dark:text-slate-200">Salin</button>
                    </td>
                </tr>
            `).join('');
        }

        function salinKredensialAkun(idx) {
            const akunRows = [
                { label: 'Admin Utama', username: state.auth.username || 'simbah', pin: state.auth.pin || 'Rahasia29317!' },
                { label: 'Petugas Timbang', username: state.auth.petugasUsername || 'petugas', pin: state.auth.petugasPin || 'Simbah 1234567' },
                { label: 'Warga / Nasabah', username: state.auth.wargaUsername || 'warga', pin: state.auth.wargaPin || 'Lihat Simbah' }
            ];
            const item = akunRows[idx];
            if (!item) return;
            const teks = `${item.label} -> Username: ${item.username} | Password: ${item.pin}`;
            try {
                const ta = document.createElement('textarea');
                ta.value = teks;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                showToast(`Kredensial ${item.label} disalin.`, 'success');
            } catch (e) {
                showToast('Gagal menyalin kredensial.', 'warning');
            }
        }

        function isiFormEditAkunAdmin() {
            const roleSel = document.getElementById('edit-akun-role')?.value || 'admin';
            const userEl = document.getElementById('edit-akun-username');
            const pinEl = document.getElementById('edit-akun-pin');
            if (!userEl || !pinEl) return;
            if (roleSel === 'petugas') {
                userEl.value = state.auth.petugasUsername || 'petugas';
                pinEl.value = state.auth.petugasPin || 'Simbah 1234567';
            } else if (roleSel === 'warga') {
                userEl.value = state.auth.wargaUsername || 'warga';
                pinEl.value = state.auth.wargaPin || 'Lihat Simbah';
            } else {
                userEl.value = state.auth.username || 'simbah';
                pinEl.value = state.auth.pin || 'Rahasia29317!';
            }
        }

        function simpanPerubahanAkunAdmin(e) {
            e.preventDefault();
            if (state.role !== 'admin') return;
            const roleSel = document.getElementById('edit-akun-role')?.value || 'admin';
            const username = document.getElementById('edit-akun-username')?.value.trim() || '';
            const pin = document.getElementById('edit-akun-pin')?.value.trim() || '';
            if (!username || !pin) {
                showToast('Username dan password tidak boleh kosong.', 'warning');
                return;
            }
            if (roleSel === 'petugas') {
                state.auth.petugasUsername = username;
                state.auth.petugasPin = pin;
            } else if (roleSel === 'warga') {
                state.auth.wargaUsername = username;
                state.auth.wargaPin = pin;
            } else {
                state.auth.username = username;
                state.auth.pin = pin;
            }
            saveStateToStorage(false);
            renderDaftarAkunAdminTable();
            showToast('Kredensial akun berhasil diperbarui.', 'success');
        }

        function salinKodeAppsScript() {
            const ta = document.getElementById('kode-apps-script-template');
            if (!ta) return;
            try {
                ta.select();
                document.execCommand('copy');
                showToast('Kode Google Apps Script berhasil disalin.', 'success');
            } catch (e) {
                showToast('Gagal menyalin kode Apps Script.', 'warning');
            }
        }

        function renderJenisSampahTable() {
            const tbody = document.getElementById('tbody-jenis-sampah-tab4');
            if (!tbody) return;

            if (state.jenisSampah.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">Belum ada jenis sampah terdaftar.</td></tr>`;
                return;
            }

            const orderedJenis = [...state.jenisSampah].sort((a, b) => getUrutanJenisIndex(a.id, a.nama) - getUrutanJenisIndex(b.id, b.nama));
            tbody.innerHTML = orderedJenis.map(j => `
                <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td class="py-2.5 pr-2 font-mono font-bold text-slate-500 dark:text-slate-400">${escapeHtml(j.kode || 'JS')}</td>
                    <td class="py-2.5 px-2 font-bold text-slate-800 dark:text-slate-100">${escapeHtml(j.nama)}</td>
                    <td class="py-2.5 px-2 text-slate-500 dark:text-slate-400">${escapeHtml(j.kategori || 'Lainnya')}</td>
                    <td class="py-2.5 px-2 text-right font-extrabold text-emerald-700 dark:text-emerald-400">${formatRupiah(j.harga)} / ${escapeHtml(j.satuan || 'Kg')}</td>
                    <td class="py-2.5 pl-2 text-center whitespace-nowrap">
                        <button type="button" onclick="editJenisSampah('${j.id}')" class="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-bold text-[11px] hover:bg-sky-100 mr-1">Edit</button>
                        <button type="button" onclick="hapusJenisSampah('${j.id}')" class="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-[11px] hover:bg-rose-100">Hapus</button>
                    </td>
                </tr>
            `).join('');
        }

        function handleSimpanJenisSampah(e) {
            e.preventDefault();
            if (state.role !== 'admin') {
                showToast('Hanya Simbah (Admin Utama) yang dapat mengubah master tarif sampah.', 'warning');
                return;
            }
            const editId = document.getElementById('edit-jenis-id-tab4').value.trim();
            const kodeRaw = document.getElementById('input-kode-jenis-tab4').value.trim().toUpperCase();
            const nama = document.getElementById('input-nama-jenis-tab4').value.trim();
            const kategori = document.getElementById('input-kategori-jenis-tab4').value;
            const satuan = document.getElementById('input-satuan-jenis-tab4').value || 'Kg';
            const harga = parseInt(document.getElementById('input-harga-jenis-tab4').value, 10);

            if (!nama || isNaN(harga) || harga <= 0) {
                showToast('Lengkapi nama jenis sampah dan harga beli yang valid.', 'warning');
                return;
            }

            const kode = kodeRaw || `JS-${String(state.jenisSampah.length + 1).padStart(2, '0')}`;

            if (editId) {
                const idx = state.jenisSampah.findIndex(item => item.id === editId);
                if (idx !== -1) {
                    state.jenisSampah[idx] = { ...state.jenisSampah[idx], kode, nama, kategori, satuan, harga };
                    showToast('Jenis sampah berhasil diperbarui.', 'success');
                }
            } else {
                state.jenisSampah.push({
                    id: 'j-' + Date.now(),
                    kode,
                    nama,
                    kategori,
                    satuan,
                    harga
                });
                showToast('Jenis sampah baru berhasil ditambahkan.', 'success');
            }

            saveStateToStorage();
            resetFormJenisSampah();
            renderAllViews();
        }

        function editJenisSampah(id) {
            const item = state.jenisSampah.find(j => j.id === id);
            if (!item) return;
            document.getElementById('edit-jenis-id-tab4').value = item.id;
            const kodeEl = document.getElementById('input-kode-jenis-tab4');
            kodeEl.value = item.kode || generateKodeJenisOtomatis(item.kategori, item.id);
            kodeEl.dataset.autoGenerated = '0';
            document.getElementById('input-nama-jenis-tab4').value = item.nama;
            document.getElementById('input-kategori-jenis-tab4').value = item.kategori || 'Plastik';
            document.getElementById('input-satuan-jenis-tab4').value = item.satuan || 'Kg';
            document.getElementById('input-harga-jenis-tab4').value = item.harga;
            document.getElementById('form-jenis-title-tab4').textContent = 'Edit Jenis Sampah';
        }

        function hapusJenisSampah(id) {
            if (state.jenisSampah.length <= 1) {
                showToast('Minimal harus ada 1 jenis sampah tersisa.', 'warning');
                return;
            }
            state.jenisSampah = state.jenisSampah.filter(j => j.id !== id);
            saveStateToStorage();
            renderAllViews();
            showToast('Jenis sampah dihapus.', 'info');
        }

        function resetFormJenisSampah() {
            document.getElementById('edit-jenis-id-tab4').value = '';
            const kodeEl = document.getElementById('input-kode-jenis-tab4');
            if (kodeEl) {
                kodeEl.value = '';
                kodeEl.dataset.autoGenerated = '1';
            }
            document.getElementById('input-nama-jenis-tab4').value = '';
            document.getElementById('input-harga-jenis-tab4').value = '';
            document.getElementById('form-jenis-title-tab4').textContent = 'Tambah Jenis Sampah';
            otomatiskanKodeJenisSampah(true);
        }

        function restoreDefaultJenisSampah() {
            state.jenisSampah = [...DEFAULT_JENIS_SAMPAH];
            saveStateToStorage();
            renderAllViews();
            showToast('Tarif awal 20 jenis sampah berhasil dipulihkan.', 'success');
        }
