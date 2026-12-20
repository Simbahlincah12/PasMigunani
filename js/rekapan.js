        function tampilkanAplikasiUtama() {
            const loginScreen = document.getElementById('outer-login-screen');
            const appShell = document.getElementById('app-shell');
            if (loginScreen) {
                loginScreen.classList.add('hidden');
                loginScreen.style.display = 'none';
            }
            if (appShell) {
                appShell.classList.remove('hidden');
                appShell.style.display = 'block';
            }
            terapkanHakAksesRole();
            sinkronkanTanggalInputDenganPeriode();
            perbaruiIndikatorStatusSheet();
            renderAllViews();
            if ((state.config.webhookUrl || '').trim() && state.config.autoSync !== false) {
                ambilDataDariSpreadsheet(true);
            }
        }

        function logoutAdminSession() {
            state.loggedIn = false;
            try {
                localStorage.removeItem(STORAGE_KEYS.session);
            } catch (e) {}
            const loginScreen = document.getElementById('outer-login-screen');
            const appShell = document.getElementById('app-shell');
            if (appShell) {
                appShell.classList.add('hidden');
                appShell.style.display = 'none';
            }
            if (loginScreen) {
                loginScreen.classList.remove('hidden');
                loginScreen.style.display = 'flex';
            }
            if (typeof lucide !== 'undefined') lucide.createIcons();
            showToast('Anda telah keluar dari sesi aplikasi.', 'info');
        }

        function bukaRekapanJenisSampah() {
            switchMainTab('rekapan');
            switchRekapanSubTab('jenis');
            renderRekapanJenisSampah();
        }

        function bukaRekapanNasabah() {
            switchMainTab('rekapan');
            switchRekapanSubTab('nasabah');
            renderRekapanNasabahTable();
        }

        function getTransaksiBerdasarkanCakupan(mode) {
            const target = clampPeriodeKe2026(state.periodeAktif);
            const tahun = target.slice(0, 4);
            return state.transaksi.filter(t => {
                const per = clampPeriodeKe2026(t && t.tanggal ? t.tanggal.slice(0, 7) : t && t.periode);
                if (per < '2026-01') return false;
                if (mode === 'periode-aktif') return per === target;
                if (mode === 'tahunan-aktif') return per.startsWith(tahun);
                return true;
            });
        }

        function getLabelCakupan(mode) {
            const target = clampPeriodeKe2026(state.periodeAktif);
            if (mode === 'periode-aktif') return `Periode ${formatPeriodeLabel(target)}`;
            if (mode === 'tahunan-aktif') return `Tahunan ${target.slice(0, 4)}`;
            return 'Semua Waktu (Sejak Jan 2026)';
        }

        function renderRekapanJenisSampah() {
            const tbody = document.getElementById('tbody-rekapan-jenis');
            const tfoot = document.getElementById('tfoot-rekapan-jenis');
            const badge = document.getElementById('badge-cakupan-jenis');
            if (!tbody) return;

            const mode = document.getElementById('filter-cakupan-jenis')?.value || 'periode-aktif';
            const hanyaTerisi = Boolean(document.getElementById('chk-hanya-ada-setoran')?.checked);
            if (badge) badge.textContent = getLabelCakupan(mode);

            const trxList = getTransaksiBerdasarkanCakupan(mode).filter(t => t.tipe === 'setoran');
            const aggMap = {};

            trxList.forEach(t => {
                const nama = String(t.jenisNama || 'Lainnya').trim();
                if (!aggMap[nama]) {
                    aggMap[nama] = { volume: 0, nilai: 0 };
                }
                aggMap[nama].volume += Number(t.beratKg) || 0;
                aggMap[nama].nilai += Number(t.nominal) || 0;
            });

            const orderedJenis = [...state.jenisSampah].sort(
                (a, b) => getUrutanJenisIndex(a.id, a.nama) - getUrutanJenisIndex(b.id, b.nama)
            );

            let rowsData = orderedJenis.map(j => {
                const stat = aggMap[j.nama] || { volume: 0, nilai: 0 };
                return {
                    kode: j.kode || '-',
                    nama: j.nama,
                    satuan: j.satuan || 'kg',
                    harga: Number(j.harga) || 0,
                    volume: stat.volume,
                    nilai: stat.nilai
                };
            });

            if (hanyaTerisi) {
                rowsData = rowsData.filter(r => r.volume > 0 || r.nilai > 0);
            }

            if (rowsData.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">Belum ada data jenis sampah untuk ditampilkan.</td></tr>`;
                if (tfoot) tfoot.innerHTML = '';
                return;
            }

            let totalVolKg = 0;
            let totalVolPcs = 0;
            let totalNilai = 0;

            tbody.innerHTML = rowsData.map((r, idx) => {
                if (String(r.satuan || '').toLowerCase() === 'pcs') {
                    totalVolPcs += r.volume;
                } else {
                    totalVolKg += r.volume;
                }
                totalNilai += r.nilai;

                return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td class="py-2.5 pr-2 font-semibold text-slate-500">${idx + 1}</td>
                        <td class="py-2.5 px-2 font-bold text-slate-800 dark:text-slate-100">
                            <span class="font-mono text-[10px] text-slate-400 mr-1.5">${escapeHtml(r.kode)}</span>${escapeHtml(r.nama)}
                        </td>
                        <td class="py-2.5 px-2 text-right text-slate-600 dark:text-slate-300">${formatRupiah(r.harga)} / ${escapeHtml(r.satuan)}</td>
                        <td class="py-2.5 px-2 text-right font-semibold">${formatKg(r.volume, r.satuan)}</td>
                        <td class="py-2.5 pl-2 text-right font-extrabold text-emerald-700 dark:text-emerald-400">${formatRupiah(r.nilai)}</td>
                    </tr>
                `;
            }).join('');

            if (tfoot) {
                const volSummary = [];
                if (totalVolKg > 0 || totalVolPcs === 0) volSummary.push(formatKg(totalVolKg, 'kg'));
                if (totalVolPcs > 0) volSummary.push(formatKg(totalVolPcs, 'pcs'));

                tfoot.innerHTML = `
                    <tr>
                        <td colspan="3" class="py-2.5 px-2 text-right text-slate-800 dark:text-slate-100">Total Keseluruhan</td>
                        <td class="py-2.5 px-2 text-right text-slate-900 dark:text-white">${volSummary.join(' + ')}</td>
                        <td class="py-2.5 pl-2 text-right text-emerald-800 dark:text-emerald-300">${formatRupiah(totalNilai)}</td>
                    </tr>
                `;
            }
        }

        function renderRekapanNasabahTable() {
            const tbody = document.getElementById('tbody-rekapan-nasabah-lengkap');
            const tfoot = document.getElementById('tfoot-rekapan-nasabah-lengkap');
            const badge = document.getElementById('badge-cakupan-nasabah');
            if (!tbody) return;

            const mode = document.getElementById('filter-cakupan-nasabah')?.value || 'semua-2026';
            const query = (document.getElementById('search-rekap-nasabah')?.value || '').trim().toLowerCase();
            const aktifSaja = Boolean(document.getElementById('chk-nasabah-aktif-saja')?.checked);
            if (badge) badge.textContent = getLabelCakupan(mode);

            const trxList = getTransaksiBerdasarkanCakupan(mode);
            const map = {};

            state.nasabahList.forEach(n => {
                map[n.nama] = {
                    noInduk: n.noInduk || '-',
                    nama: n.nama,
                    berat: 0,
                    setoran: 0,
                    penarikan: 0,
                    saldo: 0
                };
            });

            trxList.forEach(t => {
                const nm = String(t.nasabah || '').trim();
                if (!nm) return;
                if (!map[nm]) {
                    map[nm] = { noInduk: '-', nama: nm, berat: 0, setoran: 0, penarikan: 0, saldo: 0 };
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

            let rows = Object.values(map);
            if (query) {
                rows = rows.filter(r =>
                    r.nama.toLowerCase().includes(query) ||
                    String(r.noInduk || '').toLowerCase().includes(query)
                );
            }
            if (aktifSaja) {
                rows = rows.filter(r => r.setoran > 0 || r.penarikan > 0 || r.berat > 0);
            }

            if (rows.length === 0) {
                tbody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-slate-400">Tidak ada data nasabah yang sesuai filter.</td></tr>`;
                if (tfoot) tfoot.innerHTML = '';
                return;
            }

            let sumBerat = 0;
            let sumSetor = 0;
            let sumTarik = 0;
            let sumSaldo = 0;

            tbody.innerHTML = rows.map((r, i) => {
                sumBerat += r.berat;
                sumSetor += r.setoran;
                sumTarik += r.penarikan;
                sumSaldo += r.saldo;

                return `
                    <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td class="py-2.5 pr-2 text-slate-500">${i + 1}</td>
                        <td class="py-2.5 px-2">
                            <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(r.nama)}</div>
                            <div class="text-[10px] font-mono text-slate-400">${escapeHtml(r.noInduk)}</div>
                        </td>
                        <td class="py-2.5 px-2 text-right font-semibold">${formatKg(r.berat, 'kg')}</td>
                        <td class="py-2.5 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400">${formatRupiah(r.setoran)}</td>
                        <td class="py-2.5 px-2 text-right font-bold text-amber-600 dark:text-amber-400">${formatRupiah(r.penarikan)}</td>
                        <td class="py-2.5 px-2 text-right font-extrabold text-slate-900 dark:text-white">${formatRupiah(r.saldo)}</td>
                        <td class="py-2.5 pl-2 text-center no-print">
                            <button type="button" onclick="cetakKartuNasabah('${escapeHtml(r.nama).replace(/'/g, "\\'")}')" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950 text-[11px] font-bold text-slate-700 dark:text-slate-200">Cetak</button>
                        </td>
                    </tr>
                `;
            }).join('');

            if (tfoot) {
                tfoot.innerHTML = `
                    <tr>
                        <td colspan="2" class="py-2.5 px-2 text-right">Total (${rows.length} Nasabah)</td>
                        <td class="py-2.5 px-2 text-right">${formatKg(sumBerat, 'kg')}</td>
                        <td class="py-2.5 px-2 text-right text-emerald-700 dark:text-emerald-400">${formatRupiah(sumSetor)}</td>
                        <td class="py-2.5 px-2 text-right text-amber-600 dark:text-amber-400">${formatRupiah(sumTarik)}</td>
                        <td class="py-2.5 px-2 text-right text-slate-900 dark:text-white">${formatRupiah(sumSaldo)}</td>
                        <td class="py-2.5 pl-2 no-print"></td>
                    </tr>
                `;
            }
        }

        function renderPembagianHasilNasabahTable() {
            const tbody = document.getElementById('tbody-pembagian-hasil-nasabah');
            const tfoot = document.getElementById('tfoot-pembagian-hasil-nasabah');
            const badge = document.getElementById('badge-cakupan-pembagian');
            if (!tbody) return;

            const mode = document.getElementById('filter-cakupan-pembagian')?.value || 'periode-aktif';
            const hanyaAdaHasil = Boolean(document.getElementById('chk-pembagian-ada-hasil')?.checked);
            if (badge) badge.textContent = getLabelCakupan(mode);

            const trxList = getTransaksiBerdasarkanCakupan(mode).filter(t => t.tipe === 'setoran');
            const map = {};

            state.nasabahList.forEach(n => {
                map[n.nama] = { nama: n.nama, noInduk: n.noInduk || '-', volume: 0, bruto: 0 };
            });

            trxList.forEach(t => {
                const nm = String(t.nasabah || '').trim();
                if (!nm) return;
                if (!map[nm]) map[nm] = { nama: nm, noInduk: '-', volume: 0, bruto: 0 };
                map[nm].volume += Number(t.beratKg) || 0;
                map[nm].bruto += Number(t.nominal) || 0;
            });

            let rows = Object.values(map).map(item => {
                const bruto = Math.round(item.bruto);
                const p70 = Math.round(bruto * 0.7);
                const p20 = Math.round(bruto * 0.2);
                const p10 = Math.max(0, bruto - p70 - p20);
                return { ...item, bruto, p70, p20, p10 };
            });

            if (hanyaAdaHasil) {
                rows = rows.filter(r => r.bruto > 0 || r.volume > 0);
            }

            let sumBruto = 0;
            let sum70 = 0;
            let sum20 = 0;
            let sum10 = 0;
            let sumVol = 0;

            rows.forEach(r => {
                sumBruto += r.bruto;
                sum70 += r.p70;
                sum20 += r.p20;
                sum10 += r.p10;
                sumVol += r.volume;
            });

            const kpiBruto = document.getElementById('pembagian-kpi-bruto');
            const kpi70 = document.getElementById('pembagian-kpi-nasabah');
            const kpi20 = document.getElementById('pembagian-kpi-pengelola');
            const kpi10 = document.getElementById('pembagian-kpi-kasrt');
            if (kpiBruto) kpiBruto.textContent = formatRupiah(sumBruto);
            if (kpi70) kpi70.textContent = formatRupiah(sum70);
            if (kpi20) kpi20.textContent = formatRupiah(sum20);
            if (kpi10) kpi10.textContent = formatRupiah(sum10);

            if (rows.length === 0) {
                tbody.innerHTML = `<tr><td colspan="7" class="py-6 text-center text-slate-400">Belum ada hasil penimbangan untuk ditampilkan.</td></tr>`;
                if (tfoot) tfoot.innerHTML = '';
                return;
            }

            tbody.innerHTML = rows.map((r, i) => `
                <tr class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td class="py-2.5 pr-2 text-slate-500">${i + 1}</td>
                    <td class="py-2.5 px-2 font-bold text-slate-800 dark:text-slate-100">${escapeHtml(r.nama)}</td>
                    <td class="py-2.5 px-2 text-right font-semibold">${formatKg(r.volume, 'kg')}</td>
                    <td class="py-2.5 px-2 text-right font-extrabold text-slate-900 dark:text-white">${formatRupiah(r.bruto)}</td>
                    <td class="py-2.5 px-2 text-right font-bold text-emerald-700 dark:text-emerald-400">${formatRupiah(r.p70)}</td>
                    <td class="py-2.5 px-2 text-right font-bold text-sky-700 dark:text-sky-400">${formatRupiah(r.p20)}</td>
                    <td class="py-2.5 pl-2 text-right font-bold text-amber-700 dark:text-amber-400">${formatRupiah(r.p10)}</td>
                </tr>
            `).join('');

            if (tfoot) {
                tfoot.innerHTML = `
                    <tr>
                        <td colspan="2" class="py-2.5 px-2 text-right">Total Pembagian</td>
                        <td class="py-2.5 px-2 text-right">${formatKg(sumVol, 'kg')}</td>
                        <td class="py-2.5 px-2 text-right">${formatRupiah(sumBruto)}</td>
                        <td class="py-2.5 px-2 text-right text-emerald-700 dark:text-emerald-400">${formatRupiah(sum70)}</td>
                        <td class="py-2.5 px-2 text-right text-sky-700 dark:text-sky-400">${formatRupiah(sum20)}</td>
                        <td class="py-2.5 pl-2 text-right text-amber-700 dark:text-amber-400">${formatRupiah(sum10)}</td>
                    </tr>
                `;
            }
        }

        function renderBukuBesarTable() {
            const tbody = document.getElementById('tbody-buku-besar');
            const tfoot = document.getElementById('tfoot-buku-besar');
            if (!tbody) return;

            const mode = document.getElementById('filter-rekapan-periode')?.value || 'semua-2026';
            const tipeFilter = document.getElementById('filter-rekapan-tipe')?.value || 'semua';
            const search = (document.getElementById('search-rekapan')?.value || '').trim().toLowerCase();

            const list = getTransaksiBerdasarkanCakupan(mode).filter(t => {
                if (tipeFilter !== 'semua' && t.tipe !== tipeFilter) return false;
                if (!search) return true;
                return (
                    String(t.nasabah || '').toLowerCase().includes(search) ||
                    String(t.jenisNama || '').toLowerCase().includes(search) ||
                    String(t.keterangan || '').toLowerCase().includes(search) ||
                    String(t.tanggal || '').toLowerCase().includes(search)
                );
            });

            if (list.length === 0) {
                tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-slate-400">Tidak ada transaksi pada filter terpilih.</td></tr>`;
                if (tfoot) tfoot.innerHTML = '';
                return;
            }

            // Kelompokkan setoran per tanggal + nama nasabah agar 1 nama tampil sebagai 1 baris transaksi seperti di Tab 2
            const groupedEntries = [];
            const setoranGroupMap = {};
            let sumSetor = 0;
            let sumTarik = 0;
            list.forEach(trx => {
                const nom = Number(trx.nominal) || 0;
                if (trx.tipe === 'setoran') {
                    sumSetor += nom;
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
                    setoranGroupMap[key].nominal += nom;
                } else {
                    sumTarik += nom;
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
                                <span class="inline-flex items-center no-print">${editBtn}${delBtn}</span>
                            </div>
                        `;
                    }).join('');

                    const bulkDelBtn = canDel && entry.ids.length > 1
                        ? `<button type="button" onclick="hapusBanyakTransaksi(${JSON.stringify(entry.ids).replace(/"/g, '&quot;')})" class="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[11px] font-bold">Hapus Semua</button>`
                        : `<span class="text-[10px] text-slate-400">1 Transaksi</span>`;

                    return `
                        <tr class="align-top hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                            <td class="py-2.5 pr-2 whitespace-nowrap text-slate-500">${escapeHtml(entry.tanggal)}</td>
                            <td class="py-2.5 px-2 font-extrabold text-slate-800 dark:text-slate-100 whitespace-nowrap">${escapeHtml(entry.nasabah)}</td>
                            <td class="py-2.5 px-2">
                                <span class="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 mb-1">SETORAN (${entry.items.length} item)</span>
                                <div class="divide-y divide-slate-100 dark:divide-slate-800/70">${rincianHtml}</div>
                            </td>
                            <td class="py-2.5 px-2 text-right font-extrabold whitespace-nowrap text-emerald-700 dark:text-emerald-400">+${formatRupiah(entry.nominal)}</td>
                            <td class="py-2.5 pl-2 text-center whitespace-nowrap no-print">${bulkDelBtn}</td>
                        </tr>
                    `;
                }

                const trx = entry.trx;
                return `
                    <tr class="align-top hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td class="py-2.5 pr-2 whitespace-nowrap text-slate-500">${escapeHtml(trx.tanggal)}</td>
                        <td class="py-2.5 px-2 font-extrabold text-slate-800 dark:text-slate-100 whitespace-nowrap">${escapeHtml(trx.nasabah)}</td>
                        <td class="py-2.5 px-2 text-slate-600 dark:text-slate-300">
                            <span class="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 mr-1">TARIK</span>
                            ${escapeHtml(trx.keterangan || 'Penarikan')}
                        </td>
                        <td class="py-2.5 px-2 text-right font-extrabold whitespace-nowrap text-amber-600">-${formatRupiah(trx.nominal)}</td>
                        <td class="py-2.5 pl-2 text-center whitespace-nowrap no-print">
                            ${canEdit ? `<button type="button" onclick="bukaModalEditTransaksi('${trx.id}')" class="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[11px] font-bold mr-1">Edit</button>` : ''}
                            ${canDel ? `<button type="button" onclick="hapusTransaksi('${trx.id}')" class="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[11px] font-bold">Hapus</button>` : ''}
                        </td>
                    </tr>
                `;
            }).join('');

            if (tfoot) {
                const saldoBersih = sumSetor - sumTarik;
                tfoot.innerHTML = `
                    <tr>
                        <td colspan="3" class="py-2.5 px-2 text-right text-slate-800 dark:text-slate-100">
                            Total (${groupedEntries.length} Transaksi) • Setoran: <span class="text-emerald-700 dark:text-emerald-400">${formatRupiah(sumSetor)}</span> • Tarik: <span class="text-amber-600 dark:text-amber-400">${formatRupiah(sumTarik)}</span>
                        </td>
                        <td class="py-2.5 px-2 text-right text-emerald-800 dark:text-emerald-300 whitespace-nowrap">${formatRupiah(saldoBersih)}</td>
                        <td class="py-2.5 pl-2 no-print"></td>
                    </tr>
                `;
            }
        }

        function bukaModalEditTransaksi(id) {
            if (state.role !== 'admin' && state.role !== 'petugas') {
                showToast('Anda tidak memiliki izin mengedit transaksi.', 'warning');
                return;
            }
            const trx = state.transaksi.find(t => t.id === id);
            if (!trx) return;

            document.getElementById('edit-trx-id').value = trx.id;
            document.getElementById('edit-trx-tipe').value = trx.tipe;
            document.getElementById('edit-trx-tgl').value = trx.tanggal || `${state.periodeAktif}-21`;
            document.getElementById('edit-trx-nasabah').value = trx.nasabah || '';
            document.getElementById('edit-trx-keterangan').value = trx.keterangan || '';

            const setoranBox = document.getElementById('edit-trx-setoran-fields');
            const tarikBox = document.getElementById('edit-trx-tarik-fields');

            if (trx.tipe === 'setoran') {
                if (setoranBox) setoranBox.classList.remove('hidden');
                if (tarikBox) tarikBox.classList.add('hidden');
                const selJenis = document.getElementById('edit-trx-jenis');
                if (selJenis) {
                    selJenis.innerHTML = state.jenisSampah.map(j =>
                        `<option value="${escapeHtml(j.id)}" ${j.id === trx.jenisId || j.nama === trx.jenisNama ? 'selected' : ''}>${escapeHtml(j.kode || 'JS')} - ${escapeHtml(j.nama)}</option>`
                    ).join('');
                }
                document.getElementById('edit-trx-satuan-label').textContent = trx.satuan || 'kg';
                document.getElementById('edit-trx-berat').value = Number(trx.beratKg) || 0;
                document.getElementById('edit-trx-harga').value = Number(trx.hargaPerKg) || 0;
                updateEstimasiEditTransaksi();
            } else {
                if (setoranBox) setoranBox.classList.add('hidden');
                if (tarikBox) tarikBox.classList.remove('hidden');
                document.getElementById('edit-trx-nominal-tarik').value = Number(trx.nominal) || 0;
            }

            openModal('modal-edit-transaksi');
        }

        function syncHargaEditTransaksi() {
            const jenisId = document.getElementById('edit-trx-jenis')?.value;
            const jenisObj = state.jenisSampah.find(j => j.id === jenisId);
            if (jenisObj) {
                document.getElementById('edit-trx-harga').value = Number(jenisObj.harga) || 0;
                document.getElementById('edit-trx-satuan-label').textContent = jenisObj.satuan || 'kg';
            }
            updateEstimasiEditTransaksi();
        }

        function updateEstimasiEditTransaksi() {
            const berat = parseFloat(document.getElementById('edit-trx-berat')?.value) || 0;
            const harga = parseFloat(document.getElementById('edit-trx-harga')?.value) || 0;
            const el = document.getElementById('edit-trx-estimasi-rp');
            if (el) el.textContent = formatRupiah(Math.round(berat * harga));
        }

        function handleSimpanEditTransaksi(e) {
            e.preventDefault();
            if (state.role !== 'admin' && state.role !== 'petugas') {
                showToast('Anda tidak memiliki izin mengedit transaksi.', 'warning');
                return;
            }
            const id = document.getElementById('edit-trx-id').value;
            const idx = state.transaksi.findIndex(t => t.id === id);
            if (idx === -1) return;

            const tgl = document.getElementById('edit-trx-tgl').value;
            if (!tgl || tgl < '2026-01-01') {
                showToast('Tanggal transaksi minimal mulai 1 Januari 2026.', 'error');
                return;
            }

            const nasabah = document.getElementById('edit-trx-nasabah').value.trim();
            const ket = document.getElementById('edit-trx-keterangan').value.trim();
            const tipe = document.getElementById('edit-trx-tipe').value;
            const periode = clampPeriodeKe2026(tgl.slice(0, 7));

            if (tipe === 'setoran') {
                const jenisId = document.getElementById('edit-trx-jenis').value;
                const jenisObj = state.jenisSampah.find(j => j.id === jenisId) || state.jenisSampah[0];
                const berat = parseFloat(document.getElementById('edit-trx-berat').value) || 0;
                const harga = parseFloat(document.getElementById('edit-trx-harga').value) || 0;
                if (!nasabah || berat <= 0) {
                    showToast('Lengkapi nama nasabah dan berat/volume yang valid.', 'warning');
                    return;
                }
                state.transaksi[idx] = {
                    ...state.transaksi[idx],
                    tanggal: tgl,
                    periode,
                    nasabah,
                    jenisId: jenisObj ? jenisObj.id : state.transaksi[idx].jenisId,
                    jenisKode: jenisObj ? jenisObj.kode : state.transaksi[idx].jenisKode,
                    jenisNama: jenisObj ? jenisObj.nama : state.transaksi[idx].jenisNama,
                    kategori: jenisObj ? jenisObj.kategori : state.transaksi[idx].kategori,
                    satuan: jenisObj ? jenisObj.satuan : (state.transaksi[idx].satuan || 'kg'),
                    beratKg: Number(berat.toFixed(2)),
                    hargaPerKg: harga,
                    nominal: Math.round(berat * harga),
                    keterangan: ket
                };
            } else {
                const nominal = parseInt(document.getElementById('edit-trx-nominal-tarik').value, 10) || 0;
                if (!nasabah || nominal <= 0) {
                    showToast('Lengkapi nama nasabah dan nominal penarikan.', 'warning');
                    return;
                }
                state.transaksi[idx] = {
                    ...state.transaksi[idx],
                    tanggal: tgl,
                    periode,
                    nasabah,
                    nominal,
                    keterangan: ket || 'Penarikan saldo tabungan'
                };
            }

            saveStateToStorage();
            closeModal('modal-edit-transaksi');
            renderAllViews();
            showToast('Perubahan transaksi berhasil disimpan.', 'success');
        }

        function hapusTransaksi(id) {
            if (state.role !== 'admin') {
                showToast('Hanya Simbah (Admin Utama) yang dapat menghapus transaksi.', 'warning');
                return;
            }
            state.transaksi = state.transaksi.filter(t => t.id !== id);
            saveStateToStorage();
            renderAllViews();
            showToast('Transaksi berhasil dihapus.', 'info');
        }

        function hapusBanyakTransaksi(ids) {
            if (state.role !== 'admin') {
                showToast('Hanya Simbah (Admin Utama) yang dapat menghapus transaksi.', 'warning');
                return;
            }
            const idSet = new Set(Array.isArray(ids) ? ids : []);
            state.transaksi = state.transaksi.filter(t => !idSet.has(t.id));
            saveStateToStorage();
            renderAllViews();
            showToast('Seluruh item pada transaksi tersebut berhasil dihapus.', 'info');
        }
