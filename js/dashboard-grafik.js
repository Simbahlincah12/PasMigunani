        function renderCharts() {
            if (typeof Chart === 'undefined') return;
            const isDark = document.documentElement.classList.contains('dark');
            const textColor = isDark ? '#cbd5e1' : '#334155';
            const gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(148, 163, 184, 0.25)';

            const periodeAktif = clampPeriodeKe2026(state.periodeAktif);
            const tahunAktif = periodeAktif.slice(0, 4);
            const labelPeriodeAktif = formatPeriodeLabel(periodeAktif);

            const trxSetoranBulan = getTransaksiPeriodeAktif().filter(t => t.tipe === 'setoran');
            const trxSetoranTahun = state.transaksi.filter(t => {
                if (t.tipe !== 'setoran') return false;
                const per = clampPeriodeKe2026(t.tanggal ? t.tanggal.slice(0, 7) : t.periode);
                return per.startsWith(tahunAktif);
            });

            // 3A. GRAFIK JENIS SAMPAH — PER BULAN
            const judulJenisBln = document.getElementById('judul-grafik-jenis-bulan');
            const badgeJenisBln = document.getElementById('badge-grafik-jenis-bulan');
            if (judulJenisBln) judulJenisBln.textContent = `Grafik Jenis Sampah — ${labelPeriodeAktif}`;
            if (badgeJenisBln) badgeJenisBln.textContent = labelPeriodeAktif;

            const ctxJenisBulan = document.getElementById('chart-jenis-sampah-bulan');
            if (ctxJenisBulan) {
                const aggBulan = {};
                trxSetoranBulan.forEach(t => {
                    const nm = String(t.jenisNama || 'Lainnya').trim();
                    aggBulan[nm] = (aggBulan[nm] || 0) + (Number(t.nominal) || 0);
                });
                const entriesBln = Object.entries(aggBulan).sort((a, b) => b[1] - a[1]);
                const labelsBln = entriesBln.length ? entriesBln.map(e => e[0]) : ['Belum ada setoran'];
                const valuesBln = entriesBln.length ? entriesBln.map(e => e[1]) : [0];

                if (chartJenisBulanInstance) chartJenisBulanInstance.destroy();
                chartJenisBulanInstance = new Chart(ctxJenisBulan, {
                    type: 'bar',
                    data: {
                        labels: labelsBln,
                        datasets: [{
                            label: `Pendapatan ${labelPeriodeAktif} (Rp)`,
                            data: valuesBln,
                            backgroundColor: '#10b981',
                            borderRadius: 6
                        }]
                    },
                    options: {
                        indexAxis: 'y',
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false },
                            tooltip: {
                                callbacks: {
                                    label: ctx => ` ${formatRupiah(ctx.raw)}`
                                }
                            }
                        },
                        scales: {
                            x: {
                                ticks: {
                                    color: textColor,
                                    callback: val => 'Rp ' + Number(val).toLocaleString('id-ID')
                                },
                                grid: { color: gridColor }
                            },
                            y: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } }
                        }
                    }
                });
            }

            // 3B. GRAFIK JENIS SAMPAH — PER TAHUN
            const judulJenisThn = document.getElementById('judul-grafik-jenis-tahun');
            const badgeJenisThn = document.getElementById('badge-grafik-jenis-tahun');
            if (judulJenisThn) judulJenisThn.textContent = `Grafik Jenis Sampah — Tahun ${tahunAktif}`;
            if (badgeJenisThn) badgeJenisThn.textContent = `Tahun ${tahunAktif}`;

            const ctxJenisTahun = document.getElementById('chart-jenis-sampah-tahun');
            if (ctxJenisTahun) {
                const aggTahun = {};
                trxSetoranTahun.forEach(t => {
                    const nm = String(t.jenisNama || 'Lainnya').trim();
                    aggTahun[nm] = (aggTahun[nm] || 0) + (Number(t.nominal) || 0);
                });
                const entriesThn = Object.entries(aggTahun).sort((a, b) => b[1] - a[1]);
                const labelsThn = entriesThn.length ? entriesThn.map(e => e[0]) : ['Belum ada setoran'];
                const valuesThn = entriesThn.length ? entriesThn.map(e => e[1]) : [0];

                if (chartJenisTahunInstance) chartJenisTahunInstance.destroy();
                chartJenisTahunInstance = new Chart(ctxJenisTahun, {
                    type: 'bar',
                    data: {
                        labels: labelsThn,
                        datasets: [{
                            label: `Pendapatan Tahun ${tahunAktif} (Rp)`,
                            data: valuesThn,
                            backgroundColor: '#0d9488',
                            borderRadius: 6
                        }]
                    },
                    options: {
                        indexAxis: 'y',
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { display: false },
                            tooltip: {
                                callbacks: {
                                    label: ctx => ` ${formatRupiah(ctx.raw)}`
                                }
                            }
                        },
                        scales: {
                            x: {
                                ticks: {
                                    color: textColor,
                                    callback: val => 'Rp ' + Number(val).toLocaleString('id-ID')
                                },
                                grid: { color: gridColor }
                            },
                            y: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } }
                        }
                    }
                });
            }

            // 4A. GRAFIK KEHADIRAN — PER BULAN (NASABAH HADIR SETOR VS BELUM HADIR)
            const totalNasabahTerdaftar = state.nasabahList.length;
            const nasabahHadirBulanSet = new Set();
            trxSetoranBulan.forEach(t => {
                const nm = String(t.nasabah || '').trim();
                if (nm) nasabahHadirBulanSet.add(nm);
            });
            const jmlHadirBulan = nasabahHadirBulanSet.size;
            const jmlBelumHadirBulan = Math.max(0, totalNasabahTerdaftar - jmlHadirBulan);
            const persenHadirBulan = totalNasabahTerdaftar > 0
                ? ((jmlHadirBulan / totalNasabahTerdaftar) * 100).toFixed(1)
                : '0.0';

            const judulHadirBln = document.getElementById('judul-grafik-kehadiran-bulan');
            const badgeHadirBln = document.getElementById('badge-grafik-kehadiran-bulan');
            if (judulHadirBln) judulHadirBln.textContent = `Nasabah Menimbang — ${labelPeriodeAktif}`;
            if (badgeHadirBln) badgeHadirBln.textContent = `${jmlHadirBulan} dari ${totalNasabahTerdaftar} nasabah (${persenHadirBulan}%)`;

            const ctxHadirBulan = document.getElementById('chart-kehadiran-bulan');
            if (ctxHadirBulan) {
                if (chartKehadiranBulanInstance) chartKehadiranBulanInstance.destroy();
                const pluginNilaiBar = {
                    id: 'nilaiBarNasabah',
                    afterDatasetsDraw(chart) {
                        const { ctx } = chart;
                        ctx.save();
                        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
                        ctx.fillStyle = textColor;
                        ctx.textBaseline = 'middle';
                        chart.getDatasetMeta(0).data.forEach((bar, i) => {
                            const v = chart.data.datasets[0].data[i];
                            const extra = i === 1 && totalNasabahTerdaftar > 0 ? `  (${persenHadirBulan}%)` : '';
                            ctx.fillText(`${v} orang${extra}`, bar.x + 8, bar.y);
                        });
                        ctx.restore();
                    }
                };
                chartKehadiranBulanInstance = new Chart(ctxHadirBulan, {
                    type: 'bar',
                    data: {
                        labels: ['Seluruh nasabah', 'Nasabah menimbang'],
                        datasets: [{
                            data: [totalNasabahTerdaftar, jmlHadirBulan],
                            backgroundColor: [isDark ? '#3b4f45' : '#c9d6cb', '#1f6b4f'],
                            borderRadius: 8,
                            barThickness: 38
                        }]
                    },
                    options: {
                        indexAxis: 'y',
                        responsive: true,
                        maintainAspectRatio: false,
                        layout: { padding: { right: 110 } },
                        plugins: {
                            legend: { display: false },
                            tooltip: {
                                callbacks: {
                                    label: (c) => c.dataIndex === 1
                                        ? `${c.parsed.x} dari ${totalNasabahTerdaftar} nasabah menimbang (${persenHadirBulan}%)`
                                        : `${c.parsed.x} nasabah terdaftar`
                                }
                            }
                        },
                        scales: {
                            x: {
                                beginAtZero: true,
                                suggestedMax: Math.max(totalNasabahTerdaftar, 1),
                                ticks: { color: textColor, precision: 0 },
                                grid: { color: gridColor }
                            },
                            y: { ticks: { color: textColor, font: { size: 12, weight: '600' } }, grid: { display: false } }
                        }
                    },
                    plugins: [pluginNilaiBar]
                });
            }

            // 4B. GRAFIK KEHADIRAN — PER TAHUN (JAN–DES)
            const hadirPerBulanSet = Array.from({ length: 12 }, () => new Set());
            const kunjunganPerBulanSet = Array.from({ length: 12 }, () => new Set());

            trxSetoranTahun.forEach(t => {
                const per = clampPeriodeKe2026(t.tanggal ? t.tanggal.slice(0, 7) : t.periode);
                const mIdx = Math.max(0, Math.min(11, parseInt(per.slice(5, 7), 10) - 1));
                const nm = String(t.nasabah || '').trim();
                const tgl = String(t.tanggal || per).trim();
                if (nm) {
                    hadirPerBulanSet[mIdx].add(nm);
                    kunjunganPerBulanSet[mIdx].add(`${tgl}__${nm}`);
                }
            });

            const dataNasabahHadirTahun = hadirPerBulanSet.map(s => s.size);
            const dataTotalNasabahTahun = NAMA_BULAN.map(() => totalNasabahTerdaftar);
            const bulanAdaData = dataNasabahHadirTahun.filter(n => n > 0);
            const rataMenimbang = bulanAdaData.length
                ? bulanAdaData.reduce((x, y) => x + y, 0) / bulanAdaData.length
                : 0;
            const rataPersen = totalNasabahTerdaftar > 0
                ? ((rataMenimbang / totalNasabahTerdaftar) * 100).toFixed(1)
                : '0.0';

            const judulHadirThn = document.getElementById('judul-grafik-kehadiran-tahun');
            const badgeHadirThn = document.getElementById('badge-grafik-kehadiran-tahun');
            if (judulHadirThn) judulHadirThn.textContent = `Nasabah Menimbang per Bulan — Tahun ${tahunAktif}`;
            if (badgeHadirThn) badgeHadirThn.textContent = `Rata-rata ${rataPersen}% dari ${totalNasabahTerdaftar} nasabah`;

            const ctxHadirTahun = document.getElementById('chart-kehadiran-tahun');
            if (ctxHadirTahun) {
                if (chartKehadiranTahunInstance) chartKehadiranTahunInstance.destroy();
                chartKehadiranTahunInstance = new Chart(ctxHadirTahun, {
                    type: 'bar',
                    data: {
                        labels: NAMA_BULAN.map(b => b.slice(0, 3)),
                        datasets: [
                            {
                                type: 'bar',
                                label: 'Nasabah menimbang',
                                data: dataNasabahHadirTahun,
                                backgroundColor: '#1f6b4f',
                                borderRadius: 6,
                                order: 2
                            },
                            {
                                type: 'line',
                                label: 'Seluruh nasabah',
                                data: dataTotalNasabahTahun,
                                borderColor: isDark ? '#fbbf24' : '#b45309',
                                borderDash: [6, 4],
                                borderWidth: 2,
                                pointRadius: 0,
                                fill: false,
                                order: 1
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { mode: 'index', intersect: false },
                        plugins: {
                            legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12 } },
                            tooltip: {
                                callbacks: {
                                    label: (c) => {
                                        if (c.dataset.type === 'line') return `Seluruh nasabah: ${c.parsed.y} orang`;
                                        const pct = totalNasabahTerdaftar > 0
                                            ? ((c.parsed.y / totalNasabahTerdaftar) * 100).toFixed(1) : '0.0';
                                        return `Menimbang: ${c.parsed.y} orang (${pct}%)`;
                                    }
                                }
                            }
                        },
                        scales: {
                            x: { ticks: { color: textColor }, grid: { display: false } },
                            y: {
                                beginAtZero: true,
                                suggestedMax: Math.max(totalNasabahTerdaftar, 1),
                                ticks: { color: textColor, precision: 0 },
                                grid: { color: gridColor }
                            }
                        }
                    }
                });
            }
        }
