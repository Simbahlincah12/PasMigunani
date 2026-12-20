        function cetakKartuNasabah(namaNasabah) {
            const saldoMap = hitungSaldoSemuaNasabah();
            const info = saldoMap[namaNasabah] || { noInduk: '-', nama: namaNasabah, berat: 0, setoran: 0, penarikan: 0, saldo: 0 };
            showToast(`${info.nama} (${info.noInduk}) — Saldo: ${formatRupiah(info.saldo)}`, 'info');
        }

        function muatLogoDataUrlUntukPDF() {
            return new Promise(resolve => {
                try {
                    const imgEl = document.getElementById('header-logo-img') || document.getElementById('login-logo-img');
                    const srcUrl = (imgEl && imgEl.src) ? imgEl.src : normalizeLogoUrl(state.config.logoUrl);
                    if (!srcUrl) return resolve(null);
                    if (srcUrl.startsWith('data:image/')) return resolve(srcUrl);

                    const tempImg = new Image();
                    tempImg.crossOrigin = 'anonymous';
                    tempImg.onload = function () {
                        try {
                            const canvas = document.createElement('canvas');
                            canvas.width = tempImg.naturalWidth || 160;
                            canvas.height = tempImg.naturalHeight || 160;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(tempImg, 0, 0, canvas.width, canvas.height);
                            resolve(canvas.toDataURL('image/png'));
                        } catch (err) {
                            resolve(null);
                        }
                    };
                    tempImg.onerror = function () {
                        resolve(null);
                    };
                    tempImg.src = srcUrl;
                } catch (err) {
                    resolve(null);
                }
            });
        }

        function gambarKopDanIdentitasPDF(doc, logoDataUrl, judulLaporan, identitasLines) {
            const pageWidth = doc.internal.pageSize.getWidth();
            const marginX = 14;
            let y = 14;

            // Logo di sebelah kiri kop (dengan fallback lencana bila gambar eksternal tidak tersedia)
            if (logoDataUrl) {
                try {
                    doc.addImage(logoDataUrl, 'PNG', marginX, 11, 18, 18);
                } catch (err) {
                    doc.setFillColor(5, 150, 105);
                    doc.roundedRect(marginX, 11, 18, 18, 3, 3, 'F');
                    doc.setTextColor(255, 255, 255);
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(7);
                    doc.text('SIMBAH', marginX + 9, 21.5, { align: 'center' });
                }
            } else {
                doc.setFillColor(5, 150, 105);
                doc.roundedRect(marginX, 11, 18, 18, 3, 3, 'F');
                doc.setTextColor(255, 255, 255);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7);
                doc.text('SIMBAH', marginX + 9, 21.5, { align: 'center' });
            }

            // Kop Resmi Bank Sampah
            const textStartX = marginX + 22;
            doc.setTextColor(6, 95, 70);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(13);
            doc.text('SIMBAH LINCAH — BANK SAMPAH ROLAS PAS MIGUNANI', textStartX, y + 2);

            doc.setTextColor(30, 41, 59);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.text('Sistem Informasi Pembukuan Bank Sampah Lingkungan Cantik Asri dan Indah', textStartX, y + 7.5);

            doc.setTextColor(100, 116, 139);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.8);
            const barisAlamatKop = doc.splitTextToSize(
                'RT 12 RW 02 Patangpuluhan, Wirobrajan, Kota Yogyakarta • Periode Pembukuan Mulai Tahun 2026',
                pageWidth - textStartX - marginX
            );
            doc.text(barisAlamatKop, textStartX, y + 12.2);

            // Garis pemisah ganda kop surat
            const kopBottomY = 33.5;
            doc.line(marginX, kopBottomY + 1.4, pageWidth - marginX, kopBottomY + 1.4);

            // Judul Laporan
            let cursorY = kopBottomY + 8;
            doc.setTextColor(15, 23, 42);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.text(judulLaporan, marginX, cursorY);

            // Kotak Identitas Data yang Diunduh
            cursorY += 3.5;
            const infoList = Array.isArray(identitasLines) ? identitasLines.filter(Boolean) : [];
            const boxHeight = Math.max(13, infoList.length * 4.5 + 5);
            doc.setFillColor(240, 253, 250);
            doc.setDrawColor(167, 243, 208);
            doc.setLineWidth(0.35);
            doc.roundedRect(marginX, cursorY, pageWidth - marginX * 2, boxHeight, 2, 2, 'FD');

            doc.setTextColor(30, 41, 59);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            infoList.forEach((line, idx) => {
                doc.text(String(line), marginX + 3.5, cursorY + 4.8 + idx * 4.5);
            });

            return cursorY + boxHeight + 5;
        }

        function buatDokumenPDFRekap(judulLaporan, identitasLines, headRows, bodyRows, footRows, columnStyles = {}) {
            if (!window.jspdf || typeof window.jspdf.jsPDF !== 'function') {
                showToast('Pustaka jsPDF belum termuat, membuka tampilan cetak browser.', 'warning');
                window.print();
                return null;
            }
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            return { doc, judulLaporan, identitasLines, headRows, bodyRows, footRows, columnStyles };
        }

        async function selesaikanUnduhPDF(spec, namaFile) {
            if (!spec) return;
            const logoDataUrl = await muatLogoDataUrlUntukPDF();
            const startY = gambarKopDanIdentitasPDF(spec.doc, logoDataUrl, spec.judulLaporan, spec.identitasLines);
            const waktuCetak = new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

            spec.doc.autoTable({
                startY,
                head: spec.headRows,
                body: spec.bodyRows,
                foot: spec.footRows && spec.footRows.length ? spec.footRows : undefined,
                showFoot: 'lastPage',
                theme: 'grid',
                margin: { left: 14, right: 14, bottom: 16 },
                styles: {
                    font: 'helvetica',
                    fontSize: 8.5,
                    cellPadding: 2.2,
                    textColor: [30, 41, 59],
                    lineColor: [203, 213, 225],
                    lineWidth: 0.25
                },
                headStyles: {
                    fillColor: [5, 150, 105],
                    textColor: [255, 255, 255],
                    fontStyle: 'bold',
                    halign: 'left',
                    lineColor: [4, 120, 87],
                    lineWidth: 0.3
                },
                footStyles: {
                    fillColor: [236, 253, 245],
                    textColor: [6, 78, 59],
                    fontStyle: 'bold',
                    lineColor: [148, 163, 184],
                    lineWidth: 0.35
                },
                alternateRowStyles: {
                    fillColor: [248, 250, 252]
                },
                columnStyles: spec.columnStyles,
                didDrawPage: function (data) {
                    const pageCount = spec.doc.internal.getNumberOfPages();
                    const pageHeight = spec.doc.internal.pageSize.getHeight();
                    spec.doc.setFont('helvetica', 'normal');
                    spec.doc.setFontSize(7.5);
                    spec.doc.setTextColor(100, 116, 139);
                    spec.doc.text(
                        `SIMBAH LINCAH • Dicetak: ${waktuCetak} WIB`,
                        14,
                        pageHeight - 8
                    );
                    spec.doc.text(
                        `Halaman ${data.pageNumber} dari ${pageCount}`,
                        spec.doc.internal.pageSize.getWidth() - 14,
                        pageHeight - 8,
                        { align: 'right' }
                    );
                }
            });

            spec.doc.save(namaFile);
            showToast(`Laporan PDF "${namaFile}" berhasil diunduh.`, 'success');
        }

        async function exportRekapanJenisPDF() {
            if (state.role !== 'admin') {
                showToast('Unduh PDF khusus akses Simbah (Admin Utama).', 'warning');
                return;
            }
            const mode = document.getElementById('filter-cakupan-jenis')?.value || 'periode-aktif';
            const hanyaTerisi = Boolean(document.getElementById('chk-hanya-ada-setoran')?.checked);
            const cakupanLabel = getLabelCakupan(mode);

            const trxList = getTransaksiBerdasarkanCakupan(mode).filter(t => t.tipe === 'setoran');
            const aggMap = {};
            trxList.forEach(t => {
                const nama = String(t.jenisNama || 'Lainnya').trim();
                if (!aggMap[nama]) aggMap[nama] = { volume: 0, nilai: 0 };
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

            let totalVolKg = 0;
            let totalVolPcs = 0;
            let totalNilai = 0;
            const bodyRows = rowsData.map((r, idx) => {
                if (String(r.satuan || '').toLowerCase() === 'pcs') totalVolPcs += r.volume;
                else totalVolKg += r.volume;
                totalNilai += r.nilai;
                return [
                    String(idx + 1),
                    `${r.kode} - ${r.nama}`,
                    `${formatRupiah(r.harga)} / ${r.satuan}`,
                    formatKg(r.volume, r.satuan),
                    formatRupiah(r.nilai)
                ];
            });

            const volSummary = [];
            if (totalVolKg > 0 || totalVolPcs === 0) volSummary.push(formatKg(totalVolKg, 'kg'));
            if (totalVolPcs > 0) volSummary.push(formatKg(totalVolPcs, 'pcs'));

            const identitasLines = [
                `Identitas Data : Rekapan Setoran per Jenis Sampah (${rowsData.length} jenis)`,
                `Cakupan Data  : ${cakupanLabel} (Periode Aktif: ${formatPeriodeLabel(state.periodeAktif)})`,
                `Filter Aktif  : ${hanyaTerisi ? 'Hanya jenis sampah yang ada setoran' : 'Seluruh jenis sampah terdaftar'}`
            ];

            const spec = buatDokumenPDFRekap(
                'REKAPAN SETORAN PER JENIS SAMPAH',
                identitasLines,
                [['No', 'Jenis Sampah', 'Tarif', 'Volume', 'Total Nilai']],
                bodyRows,
                [['', 'Total Keseluruhan', '', volSummary.join(' + '), formatRupiah(totalNilai)]],
                {
                    0: { halign: 'center', cellWidth: 12 },
                    2: { halign: 'right' },
                    3: { halign: 'right' },
                    4: { halign: 'right' }
                }
            );
            await selesaikanUnduhPDF(spec, `Rekapan-Jenis-Sampah-${mode}.pdf`);
        }

        async function exportRekapanNasabahPDF() {
            if (state.role !== 'admin') {
                showToast('Unduh PDF khusus akses Simbah (Admin Utama).', 'warning');
                return;
            }
            const mode = document.getElementById('filter-cakupan-nasabah')?.value || 'semua-2026';
            const query = (document.getElementById('search-rekap-nasabah')?.value || '').trim();
            const aktifSaja = Boolean(document.getElementById('chk-nasabah-aktif-saja')?.checked);
            const cakupanLabel = getLabelCakupan(mode);

            const trxList = getTransaksiBerdasarkanCakupan(mode);
            const map = {};
            state.nasabahList.forEach(n => {
                map[n.nama] = { noInduk: n.noInduk || '-', nama: n.nama, berat: 0, setoran: 0, penarikan: 0, saldo: 0 };
            });
            trxList.forEach(t => {
                const nm = String(t.nasabah || '').trim();
                if (!nm) return;
                if (!map[nm]) map[nm] = { noInduk: '-', nama: nm, berat: 0, setoran: 0, penarikan: 0, saldo: 0 };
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
                const qLower = query.toLowerCase();
                rows = rows.filter(r => r.nama.toLowerCase().includes(qLower) || String(r.noInduk || '').toLowerCase().includes(qLower));
            }
            if (aktifSaja) {
                rows = rows.filter(r => r.setoran > 0 || r.penarikan > 0 || r.berat > 0);
            }

            let sumBerat = 0, sumSetor = 0, sumTarik = 0, sumSaldo = 0;
            const bodyRows = rows.map((r, i) => {
                sumBerat += r.berat;
                sumSetor += r.setoran;
                sumTarik += r.penarikan;
                sumSaldo += r.saldo;
                return [
                    String(i + 1),
                    `${r.nama}\n(${r.noInduk})`,
                    formatKg(r.berat, 'kg'),
                    formatRupiah(r.setoran),
                    formatRupiah(r.penarikan),
                    formatRupiah(r.saldo)
                ];
            });

            // Tambahkan baris Total Keseluruhan secara eksplisit di bagian bawah tabel PDF
            const totalRowStyle = {
                fillColor: [209, 250, 229],
                textColor: [6, 78, 59],
                fontStyle: 'bold'
            };
            bodyRows.push([
                { content: '', styles: totalRowStyle },
                { content: `TOTAL KESELURUHAN (${rows.length} Nasabah)`, styles: totalRowStyle },
                { content: formatKg(sumBerat, 'kg'), styles: { ...totalRowStyle, halign: 'right' } },
                { content: formatRupiah(sumSetor), styles: { ...totalRowStyle, halign: 'right' } },
                { content: formatRupiah(sumTarik), styles: { ...totalRowStyle, halign: 'right' } },
                { content: formatRupiah(sumSaldo), styles: { ...totalRowStyle, halign: 'right' } }
            ]);

            const filterParts = [
                aktifSaja ? 'Nasabah aktif saja' : 'Semua nasabah',
                query ? `Pencarian: "${query}"` : 'Tanpa kata kunci'
            ];

            const identitasLines = [
                `Identitas Data : Rekapan Saldo Tabungan Nasabah (${rows.length} nasabah)`,
                `Cakupan Data  : ${cakupanLabel} (Periode Aktif: ${formatPeriodeLabel(state.periodeAktif)})`,
                `Filter Aktif  : ${filterParts.join(' • ')}`
            ];

            const spec = buatDokumenPDFRekap(
                'REKAPAN SALDO TABUNGAN NASABAH',
                identitasLines,
                [['No', 'Nasabah & No. Induk', 'Total Berat', 'Setoran', 'Penarikan', 'Sisa Saldo']],
                bodyRows,
                [],
                {
                    0: { halign: 'center', cellWidth: 11 },
                    2: { halign: 'right' },
                    3: { halign: 'right' },
                    4: { halign: 'right' },
                    5: { halign: 'right' }
                }
            );
            await selesaikanUnduhPDF(spec, `Rekapan-Saldo-Nasabah-${mode}.pdf`);
        }

        async function exportPembagianHasilNasabahPDF() {
            if (state.role !== 'admin') {
                showToast('Unduh PDF khusus akses Simbah (Admin Utama).', 'warning');
                return;
            }
            const mode = document.getElementById('filter-cakupan-pembagian')?.value || 'periode-aktif';
            const hanyaAdaHasil = Boolean(document.getElementById('chk-pembagian-ada-hasil')?.checked);
            const cakupanLabel = getLabelCakupan(mode);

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

            let sumVol = 0, sumBruto = 0, sum70 = 0, sum20 = 0, sum10 = 0;
            const bodyRows = rows.map((r, i) => {
                sumVol += r.volume;
                sumBruto += r.bruto;
                sum70 += r.p70;
                sum20 += r.p20;
                sum10 += r.p10;
                return [
                    String(i + 1),
                    r.nama,
                    formatKg(r.volume, 'kg'),
                    formatRupiah(r.bruto),
                    formatRupiah(r.p70),
                    formatRupiah(r.p20),
                    formatRupiah(r.p10)
                ];
            });

            const identitasLines = [
                `Identitas Data : Rincian Pembagian Hasil Penimbangan 70% / 20% / 10% (${rows.length} nasabah)`,
                `Cakupan Data  : ${cakupanLabel} (Periode Aktif: ${formatPeriodeLabel(state.periodeAktif)})`,
                `Filter Aktif  : ${hanyaAdaHasil ? 'Hanya nasabah yang ada hasil' : 'Seluruh nasabah terdaftar'}`
            ];

            const spec = buatDokumenPDFRekap(
                'RINCIAN PEMBAGIAN HASIL (70% / 20% / 10%)',
                identitasLines,
                [['No', 'Nasabah', 'Volume', 'Bruto 100%', 'Nasabah 70%', 'Pengelola 20%', 'Kas RT 10%']],
                bodyRows,
                [['', 'Total Pembagian', formatKg(sumVol, 'kg'), formatRupiah(sumBruto), formatRupiah(sum70), formatRupiah(sum20), formatRupiah(sum10)]],
                {
                    0: { halign: 'center', cellWidth: 10 },
                    2: { halign: 'right' },
                    3: { halign: 'right' },
                    4: { halign: 'right' },
                    5: { halign: 'right' },
                    6: { halign: 'right' }
                }
            );
            return selesaikanUnduhPDF(spec, `Pembagian-Hasil-70-20-10-${mode}.pdf`);
        }

        async function exportBukuBesarPDF() {
            if (state.role !== 'admin') {
                showToast('Unduh PDF khusus akses Simbah (Admin Utama).', 'warning');
                return;
            }
            const mode = document.getElementById('filter-rekapan-periode')?.value || 'semua-2026';
            const tipeFilter = document.getElementById('filter-rekapan-tipe')?.value || 'semua';
            const search = (document.getElementById('search-rekapan')?.value || '').trim();
            const list = getTransaksiBerdasarkanCakupan(mode).filter(t => {
                if (tipeFilter !== 'semua' && t.tipe !== tipeFilter) return false;
                if (!search) return true;
                const q = search.toLowerCase();
                return (
                    String(t.nasabah || '').toLowerCase().includes(q) ||
                    String(t.jenisNama || '').toLowerCase().includes(q) ||
                    String(t.keterangan || '').toLowerCase().includes(q) ||
                    String(t.tanggal || '').toLowerCase().includes(q)
                );
            });

            // Kelompokkan setoran per tanggal + nama nasabah agar 1 nama cukup ditulis 1 baris transaksi
            const groupedEntries = [];
            const setoranGroupMap = {};
            let sumSetor = 0;
            let sumTarik = 0;

            list.forEach(t => {
                const nom = Number(t.nominal) || 0;
                if (t.tipe === 'setoran') {
                    sumSetor += nom;
                    const key = `${t.tanggal || '-'}__${String(t.nasabah || '').trim()}`;
                    if (!setoranGroupMap[key]) {
                        setoranGroupMap[key] = {
                            kind: 'setoran_group',
                            tanggal: t.tanggal || '-',
                            nasabah: t.nasabah || '-',
                            items: [],
                            nominal: 0
                        };
                        groupedEntries.push(setoranGroupMap[key]);
                    }
                    setoranGroupMap[key].items.push(t);
                    setoranGroupMap[key].nominal += nom;
                } else {
                    sumTarik += nom;
                    groupedEntries.push({
                        kind: 'penarikan',
                        trx: t
                    });
                }
            });

            const bodyRows = groupedEntries.map((entry, idx) => {
                if (entry.kind === 'setoran_group') {
                    const rincianText = entry.items
                        .map(it => `• ${it.jenisNama} (${formatKg(it.beratKg, it.satuan)}) = ${formatRupiah(it.nominal)}`)
                        .join('\n');
                    return [
                        String(idx + 1),
                        entry.tanggal,
                        entry.nasabah,
                        `Setoran (${entry.items.length} item):\n${rincianText}`,
                        '+' + formatRupiah(entry.nominal)
                    ];
                }

                const t = entry.trx;
                const nom = Number(t.nominal) || 0;
                return [
                    String(idx + 1),
                    t.tanggal || '-',
                    t.nasabah || '-',
                    `Penarikan: ${t.keterangan || 'Saldo'}`,
                    '-' + formatRupiah(nom)
                ];
            });

            const totalRowStyle = {
                fillColor: [209, 250, 229],
                textColor: [6, 78, 59],
                fontStyle: 'bold'
            };
            bodyRows.push([
                { content: '', styles: totalRowStyle },
                { content: '', styles: totalRowStyle },
                { content: `TOTAL (${groupedEntries.length} Transaksi)`, styles: totalRowStyle },
                { content: `Setoran: ${formatRupiah(sumSetor)} | Tarik: ${formatRupiah(sumTarik)}`, styles: totalRowStyle },
                { content: formatRupiah(sumSetor - sumTarik), styles: { ...totalRowStyle, halign: 'right' } }
            ]);

            const identitasLines = [
                `Identitas Data : Buku Besar Transaksi (${groupedEntries.length} baris transaksi / ${list.length} catatan)`,
                `Cakupan Data  : ${getLabelCakupan(mode)} (Periode Aktif: ${formatPeriodeLabel(state.periodeAktif)})`,
                `Filter Aktif  : Mutasi (${tipeFilter}) • Pencarian (${search || 'Semua'}) • Setoran: ${formatRupiah(sumSetor)} • Tarik: ${formatRupiah(sumTarik)}`
            ];

            const spec = buatDokumenPDFRekap(
                'BUKU BESAR TRANSAKSI BANK SAMPAH',
                identitasLines,
                [['No', 'Tanggal', 'Nasabah', 'Rincian Transaksi', 'Nominal']],
                bodyRows,
                [],
                {
                    0: { halign: 'center', cellWidth: 10 },
                    1: { cellWidth: 22 },
                    4: { halign: 'right' }
                }
            );
            return selesaikanUnduhPDF(spec, `Buku-Besar-Transaksi-${mode}.pdf`);
        }

        async function exportLaporanPDF() {
            if (state.role !== 'admin') {
                showToast('Unduh PDF khusus akses Simbah (Admin Utama).', 'warning');
                return;
            }
            const activeSubBtn = document.querySelector('[id^="subtab-btn-"].bg-emerald-600');
            const activeSub = activeSubBtn ? activeSubBtn.id.replace('subtab-btn-', '') : 'jenis';

            if (activeSub === 'nasabah') {
                return exportRekapanNasabahPDF();
            }
            if (activeSub === 'pembagian') {
                return exportPembagianHasilNasabahPDF();
            }
            if (activeSub === 'bukubesar') {
                return exportBukuBesarPDF();
            }

            return exportRekapanJenisPDF();
        }
