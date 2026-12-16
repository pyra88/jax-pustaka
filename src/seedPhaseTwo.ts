import type {
  BadgeDefinition,
  BookOfTheWeek,
  DailyQuote,
  ReadingChallenge,
} from './types';

function addDaysIso(baseDate: Date, deltaDays: number): string {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDefaultDateWindow(): {
  today: string;
  monthStart: string;
  monthEnd: string;
  weekStart: string;
  weekEnd: string;
} {
  const now = new Date();
  const today = addDaysIso(now, 0);
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const monthEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const dayOfWeek = now.getDay(); // 0 = Sun
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = addDaysIso(now, diffToMonday);
  const weekEnd = addDaysIso(now, diffToMonday + 6);

  return { today, monthStart, monthEnd, weekStart, weekEnd };
}

export function buildDefaultChallenges(): Omit<ReadingChallenge, 'createdAt' | 'updatedAt'>[] {
  const { monthStart, monthEnd, weekStart, weekEnd } = getDefaultDateWindow();
  return [
    {
      id: 'chal_book_starter',
      title: 'Book Starter',
      description: 'Membaca dan menyelesaikan 3 buku dari katalog Tatang Lib dalam satu bulan.',
      coverUrl: '/src/assets/images/cover_filosofi_nusantara_1795677957741.jpg',
      challengeType: 'books_completed',
      targetValue: 3,
      startDate: monthStart,
      endDate: monthEnd,
      rewardType: 'xp',
      rewardLabel: '150 XP & Lencana Pembaca Pemula',
      rewardXp: 150,
      rewardBadgeId: 'badge_first_book',
      requiresClaim: true,
      eligibilityNote: 'Terbuka untuk seluruh anggota aktif Tatang Lib.',
      isActive: true,
      isArchived: false,
      createdBy: 'system_curator',
    },
    {
      id: 'chal_weekly_reader',
      title: 'Weekly Reader',
      description: 'Membaca minimal 100 halaman dan mencatat sesi membaca dalam satu minggu.',
      coverUrl: '/src/assets/images/cover_algoritma_klasik_1795677958935.jpg',
      challengeType: 'pages_read',
      targetValue: 100,
      startDate: weekStart,
      endDate: weekEnd,
      rewardType: 'xp',
      rewardLabel: '100 XP Pembaca Mingguan',
      rewardXp: 100,
      requiresClaim: true,
      eligibilityNote: 'Berdasarkan log sesi membaca yang tercatat pada periode minggu ini.',
      isActive: true,
      isArchived: false,
      createdBy: 'system_curator',
    },
    {
      id: 'chal_genre_explorer',
      title: 'Genre Explorer',
      description: 'Membaca buku dari minimal 3 kategori berbeda untuk memperluas wawasan lintas disiplin.',
      coverUrl: '/src/assets/images/cover_arsitektur_tropis_1795677959632.jpg',
      challengeType: 'distinct_categories',
      targetValue: 3,
      startDate: monthStart,
      endDate: monthEnd,
      rewardType: 'badge',
      rewardLabel: '120 XP & Progres Badge Genre Explorer',
      rewardXp: 120,
      rewardBadgeId: 'badge_genre_explorer',
      requiresClaim: true,
      eligibilityNote: 'Terhitung otomatis dari kategori buku pada daftar baca dan log sesi Anda.',
      isActive: true,
      isArchived: false,
      createdBy: 'system_curator',
    },
    {
      id: 'chal_consistent_reader',
      title: 'Consistent Reader',
      description: 'Melakukan aktivitas membaca selama 7 hari berbeda dalam periode tantangan ini.',
      coverUrl: '/src/assets/images/cover_ekonomi_hijau_1795677958819.jpg',
      challengeType: 'reading_days',
      targetValue: 7,
      startDate: monthStart,
      endDate: monthEnd,
      rewardType: 'decor',
      rewardLabel: '180 XP & Bingkai Penanda Konsisten',
      rewardXp: 180,
      rewardBadgeId: 'badge_consistent_reader',
      requiresClaim: true,
      eligibilityNote: 'Setiap tanggal sesi membaca yang berbeda dihitung sebagai 1 hari aktif.',
      isActive: true,
      isArchived: false,
      createdBy: 'system_curator',
    },
    {
      id: 'chal_knowledge_hunter',
      title: 'Knowledge Hunter',
      description: 'Membaca dan menyelesaikan 5 buku bertema pengetahuan atau ilmu komputer.',
      coverUrl: '/src/assets/images/cover_algoritma_klasik_1795677958935.jpg',
      challengeType: 'category_books',
      targetValue: 5,
      targetCategory: 'Ilmu Komputer',
      startDate: monthStart,
      endDate: monthEnd,
      rewardType: 'xp',
      rewardLabel: '250 XP Pemburu Pengetahuan',
      rewardXp: 250,
      requiresClaim: true,
      eligibilityNote: 'Khusus buku kategori Ilmu Komputer yang ditandai selesai atau dicatat di log.',
      isActive: true,
      isArchived: false,
      createdBy: 'system_curator',
    },
  ];
}

export const DEFAULT_BADGES: Omit<BadgeDefinition, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'badge_first_book',
    code: 'first_book',
    name: 'First Book',
    description: 'Langkah pertama yang bermakna! Diperoleh setelah menyelesaikan buku pertama Anda.',
    iconName: 'book',
    colorTone: 'blue',
    category: 'reading',
    ruleType: 'books_completed',
    targetValue: 1,
    rewardXp: 50,
    isActive: true,
    createdBy: 'system_curator',
  },
  {
    id: 'badge_bookworm',
    code: 'bookworm',
    name: 'Bookworm',
    description: 'Dedikasi membaca luar biasa. Diperoleh setelah menyelesaikan 10 buku.',
    iconName: 'crown',
    colorTone: 'amber',
    category: 'reading',
    ruleType: 'books_completed',
    targetValue: 10,
    rewardXp: 300,
    isActive: true,
    createdBy: 'system_curator',
  },
  {
    id: 'badge_challenge_master',
    code: 'challenge_master',
    name: 'Challenge Master',
    description: 'Berhasil menaklukkan 5 Reading Challenge di Tatang Lib.',
    iconName: 'trophy',
    colorTone: 'red',
    category: 'challenge',
    ruleType: 'challenges_completed',
    targetValue: 5,
    rewardXp: 250,
    isActive: true,
    createdBy: 'system_curator',
  },
  {
    id: 'badge_consistent_reader',
    code: 'consistent_reader',
    name: 'Consistent Reader',
    description: 'Kebiasaan membaca yang kuat: aktif mencatat sesi membaca 7 hari berturut-turut.',
    iconName: 'flame',
    colorTone: 'red',
    category: 'activity',
    ruleType: 'reading_streak',
    targetValue: 7,
    rewardXp: 150,
    isActive: true,
    createdBy: 'system_curator',
  },
  {
    id: 'badge_genre_explorer',
    code: 'genre_explorer',
    name: 'Genre Explorer',
    description: 'Pembaca terbuka lintas bidang. Membaca buku dari 5 kategori berbeda.',
    iconName: 'compass',
    colorTone: 'emerald',
    category: 'exploration',
    ruleType: 'distinct_categories',
    targetValue: 5,
    rewardXp: 180,
    isActive: true,
    createdBy: 'system_curator',
  },
  {
    id: 'badge_review_writer',
    code: 'review_writer',
    name: 'Review Writer',
    description: 'Berbagi perspektif dengan komunitas lewat 5 ulasan buku yang konstruktif.',
    iconName: 'pen',
    colorTone: 'cream',
    category: 'activity',
    ruleType: 'reviews_written',
    targetValue: 5,
    rewardXp: 120,
    isActive: true,
    createdBy: 'system_curator',
  },
  {
    id: 'badge_library_explorer',
    code: 'library_explorer',
    name: 'Library Explorer',
    description: 'Menjelajahi minimal 6 area fitur utama di platform Tatang Lib.',
    iconName: 'sparkles',
    colorTone: 'blue',
    category: 'special',
    ruleType: 'exploration_visits',
    targetValue: 6,
    rewardXp: 100,
    isActive: true,
    createdBy: 'system_curator',
  },
];

export const DEFAULT_QUOTES: Omit<DailyQuote, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'quote_literasi_1',
    text: 'Buku adalah jendela kecil yang mampu membuka hamparan dunia yang paling luas di dalam pikiran kita.',
    author: 'Tim Kurator Tatang Lib',
    sourceRef: 'Catatan Editorial Ruang Baca Tatang Lib',
    category: 'Literasi',
    isActive: true,
    isFeatured: true,
    likeCount: 0,
    createdBy: 'system_curator',
  },
  {
    id: 'quote_literasi_2',
    text: 'Membaca dengan tenang bukan sekadar menyerap kalimat, melainkan berdialog dengan gagasan dari lintas zaman.',
    author: 'Tim Kurator Tatang Lib',
    sourceRef: 'Catatan Editorial Ruang Baca Tatang Lib',
    category: 'Membaca',
    isActive: true,
    isFeatured: false,
    likeCount: 0,
    createdBy: 'system_curator',
  },
  {
    id: 'quote_literasi_3',
    text: 'Struktur pengetahuan yang rapi selalu berawal dari rasa ingin tahu yang konsisten setiap hari.',
    author: 'Tim Kurator Tatang Lib',
    sourceRef: 'Catatan Editorial Ruang Baca Tatang Lib',
    category: 'Pengetahuan',
    isActive: true,
    isFeatured: false,
    likeCount: 0,
    createdBy: 'system_curator',
  },
  {
    id: 'quote_literasi_4',
    text: 'Pendidikan sejati melatih kita untuk terus bertanya, menguji gagasan, dan belajar dari setiap bacaan baru.',
    author: 'Tim Kurator Tatang Lib',
    sourceRef: 'Catatan Editorial Ruang Baca Tatang Lib',
    category: 'Pendidikan',
    isActive: true,
    isFeatured: false,
    likeCount: 0,
    createdBy: 'system_curator',
  },
  {
    id: 'quote_literasi_5',
    text: 'Satu halaman setiap malam jauh lebih berharga daripada rencana membaca seratus buku yang tak pernah dimulai.',
    author: 'Tim Kurator Tatang Lib',
    sourceRef: 'Catatan Editorial Ruang Baca Tatang Lib',
    category: 'Motivasi',
    isActive: true,
    isFeatured: false,
    likeCount: 0,
    createdBy: 'system_curator',
  },
  {
    id: 'quote_literasi_6',
    text: 'Perpustakaan yang hidup bukan hanya menyimpan buku, tetapi merawat percakapan antara penulis dan pembacanya.',
    author: 'Tim Kurator Tatang Lib',
    sourceRef: 'Catatan Editorial Ruang Baca Tatang Lib',
    category: 'Literasi',
    isActive: true,
    isFeatured: false,
    likeCount: 0,
    createdBy: 'system_curator',
  },
  {
    id: 'quote_literasi_7',
    text: 'Keberanian berpikir jernih lahir dari kesediaan membaca sudut pandang yang berbeda dari kebiasaan kita.',
    author: 'Tim Kurator Tatang Lib',
    sourceRef: 'Catatan Editorial Ruang Baca Tatang Lib',
    category: 'Pengembangan Diri',
    isActive: true,
    isFeatured: false,
    likeCount: 0,
    createdBy: 'system_curator',
  },
];

export function buildDefaultBookOfWeek(): Omit<BookOfTheWeek, 'createdAt' | 'updatedAt'> {
  const { weekStart, weekEnd } = getDefaultDateWindow();
  return {
    id: 'bow_filosofi_nusantara',
    bookId: 'book_filosofi_nusantara',
    weekStartDate: weekStart,
    weekEndDate: weekEnd,
    headline: 'Menelusuri Jejak Literasi Maritim & Etika Pengetahuan Nusantara',
    curatorNote:
      'Pilihan redaksi Tatang Lib minggu ini menyoroti bagaimana tradisi naskah kuno dan ruang pengetahuan publik di kepulauan membentuk cara kita berbagi ilmu hingga era digital.',
    highlightPoints: [
      'Menyajikan sejarah jejaring literasi maritim di Indonesia',
      'Membahas etika gotong royong dalam pengelolaan pengetahuan publik',
      'Cocok untuk pembaca umum, mahasiswa budaya, dan peneliti sejarah',
    ],
    isActive: true,
    viewCount: 0,
    createdBy: 'system_curator',
  };
}
