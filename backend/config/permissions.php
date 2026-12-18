<?php

return [
    'bidang' => [
        'sekretaris' => 'Sekretaris',
        'bendahara' => 'Bendahara',
        'humas' => 'Humas',
        'acara' => 'Acara',
        'kesenian_olahraga' => 'Kesenian & Olahraga',
        'usaha' => 'Kewirausahaan Dana & Usaha',
        'logistik' => 'Logistik',
    ],

    'permissions' => [
        'profile.manage' => 'Kelola Profil & Pengurus',
        'agenda.manage' => 'Kelola Agenda Kegiatan',
        'gallery.manage' => 'Kelola Galeri Dokumentasi',
        'aspiration.manage' => 'Kelola Aspirasi Warga',
        'finance.view' => 'Lihat & Ekspor Keuangan',
        'finance.draft' => 'Buat & Ubah Draf Keuangan',
        'finance.publish' => 'Terbitkan & Koreksi Keuangan',
        'finance.settings' => 'Pengaturan Saldo, Kategori & Mode Keuangan',
    ],

    'presets' => [
        'sekretaris' => ['profile.manage', 'agenda.manage', 'aspiration.manage'],
        'bendahara' => ['finance.view', 'finance.draft', 'finance.publish', 'finance.settings'],
        'usaha' => ['finance.view', 'finance.draft'],
        'humas' => ['aspiration.manage', 'gallery.manage'],
        'acara' => ['agenda.manage', 'gallery.manage'],
        'kesenian_olahraga' => ['agenda.manage', 'gallery.manage'],
        'logistik' => ['agenda.manage'],
    ],
];
