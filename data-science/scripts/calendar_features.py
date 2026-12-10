# -*- coding: utf-8 -*-
"""
calendar_features.py
====================
Fungsi kalender yang dipakai BERSAMA oleh generator (menanam pola) dan pipeline fitur
(menurunkan fitur dari tanggal). Satu sumber definisi supaya keduanya tidak berbeda.

Tanggal 1 Syawal mengikuti SKB 3 Menteri (lihat kalender_event.csv untuk sumber).
Semua fitur di sini bisa dihitung HANYA dari tanggal, jadi layanan model (FastAPI) dapat
memakainya tanpa data tambahan dari aplikasi.
"""
from __future__ import annotations

from datetime import date, timedelta

LEBARAN = {2025: date(2025, 3, 31), 2026: date(2026, 3, 21)}


def daterange(a: date, b: date):
    for i in range((b - a).days + 1):
        yield a + timedelta(days=i)


def phase_info(d: date):
    """Return (fase, pengali_generator, is_ramadan, closed).

    Pengali hanya dipakai generator (ASUMSI). Pipeline fitur hanya memakai fase, is_ramadan, closed.
    """
    for h in LEBARAN.values():
        k = (d - h).days
        if 0 <= k <= 2:
            return "tutup_lebaran", 0.0, False, True
        if -29 <= k <= -15:
            return "ramadan_awal", 1.15, True, False
        if -14 <= k <= -1:
            # naik linear 1.30 -> 1.80 menjelang Lebaran (konservatif vs. lonjakan 2-4x ritel baju baru)
            return "pra_lebaran", 1.30 + 0.50 * (k + 14) / 13.0, True, False
        if 3 <= k <= 9:
            return "pasca_lebaran", 0.75, False, False
    return "normal", 1.0, False, False


def is_payday_window(d: date) -> bool:
    return d.day >= 25 or d.day <= 3


def is_twin_date(d: date) -> bool:
    return (d.month, d.day) in {(11, 11), (12, 12)}


def is_libur_utama(d: date) -> bool:
    if (d.month, d.day) in {(1, 1), (12, 25)}:
        return True
    for h in LEBARAN.values():
        if 0 <= (d - h).days <= 1:
            return True
    return False


def calendar_row(d: date) -> dict:
    """Fitur kalender satu hari (hanya dari tanggal)."""
    fase, _, is_ram, closed = phase_info(d)
    dow = d.weekday()
    return dict(
        hari_minggu=dow, is_weekend=int(dow >= 5), is_payday_window=int(is_payday_window(d)),
        fase_lebaran=fase, is_ramadan=int(is_ram), is_twin_date=int(is_twin_date(d)),
        is_libur_utama=int(is_libur_utama(d)), toko_buka=0 if closed else 1,
    )
