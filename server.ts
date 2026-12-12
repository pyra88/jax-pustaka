import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOAD_DIR = path.resolve(__dirname, 'uploads', 'pdfs');
const ADMIN_EMAIL = 'zhafirasamsir@gmail.com';
const MAX_PDF_BYTES = 25 * 1024 * 1024;

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) return null;
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (
      !parsed.projectId ||
      parsed.projectId === 'remixed-project-id' ||
      parsed.firestoreDatabaseId === 'remixed-firestore-database-id'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const firebaseConfig = loadFirebaseConfig();
const adminApp = firebaseConfig
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId })
  : null;

interface SeedPdfSpec {
  fileId: string;
  title: string;
  subtitle: string;
  author: string;
  category: string;
  isbn: string;
  year: number;
  chapters: { heading: string; paragraphs: string[] }[];
}

const SEED_PDFS: SeedPdfSpec[] = [
  {
    fileId: 'filosofi-nusantara.pdf',
    title: 'Jejak Pemikiran Nusantara',
    subtitle: 'Esai Kebudayaan, Ruang Maritim, dan Etika Sosial',
    author: 'Dr. Ratna Sari Dewi',
    category: 'Filsafat & Budaya',
    isbn: '978-602-8412-10-4',
    year: 2025,
    chapters: [
      {
        heading: 'Bab I. Laut sebagai Ruang Perjumpaan',
        paragraphs: [
          'Dalam imajinasi geografis kepulauan, laut bukanlah batas yang memisahkan pulau satu dengan lainnya, melainkan jalur penghubung utama yang mempertemukan gagasan, bahasa, dan teknologi navigasi lintas abad.',
          'Pelabuhan-pelabuhan tua di pesisir utara Jawa, Selat Malaka, hingga kepulauan rempah di timur membentuk jejaring kosmopolitan yang menumbuhkan tradisi literasi serta hukum adat maritim yang terstruktur rapi.',
          'Memahami pemikiran Nusantara berarti menelusuri bagaimana masyarakat pesisir dan pedalaman merumuskan keseimbangan antara keterbukaan terhadap dunia luar dan keteguhan menjaga kearifan lokal.',
        ],
      },
      {
        heading: 'Bab II. Aksara, Naskah, dan Memori Kolektif',
        paragraphs: [
          'Tradisi tulis di kepulauan berkembang melalui medium lontar, nipah, daluang, hingga kertas Eropa pada abad kedelapan belas. Setiap lembar naskah menyimpan bukan sekadar teks, melainkan tata nilai sosial penulisnya.',
          'Alih aksara dan digitalisasi manuskrip pada era modern membuka ruang bagi generasi peneliti baru untuk membaca ulang catatan sejarah, risalah pengobatan tradisional, serta syair-syair filosofis yang sempat tersembunyi di ruang arsip.',
        ],
      },
      {
        heading: 'Bab III. Gotong Royong dalam Lanskap Digital',
        paragraphs: [
          'Konsep resiprositas atau tolong-menolong tidak berhenti di ruang agraris. Di era pengetahuan terbuka, semangat serupa menjelma dalam repositori pustaka bersama, proyek penerjemahan kolaboratif, dan akses literatur publik.',
          'Perpustakaan digital hadir sebagai perpanjangan ruang baca warga: tempat di mana pengetahuan dirawat secara tertib melalui sirkulasi peminjaman yang adil dan dapat dipertanggungjawabkan.',
        ],
      },
      {
        heading: 'Bab IV. Etika Membaca dan Pengembalian Pengetahuan',
        paragraphs: [
          'Sebuah koleksi hanya tetap hidup apabila setiap pembaca turut menjaga hak akses pembaca berikutnya. Ketepatan waktu dalam mengembalikan pinjaman merupakan wujud solidaritas intelektual paling sederhana.',
          'Dengan tata kelola digital yang transparan, pengingat otomatis membantu menjaga siklus peminjaman tetap sehat tanpa mengurangi kenyamanan membaca di ruang daring.',
        ],
      },
    ],
  },
  {
    fileId: 'algoritma-klasik.pdf',
    title: 'Struktur Data & Algoritma Graf Modern',
    subtitle: 'Pendekatan Matematis untuk Sistem Jaringan Skala Besar',
    author: 'Prof. Hendra Wijaya',
    category: 'Ilmu Komputer',
    isbn: '978-602-8412-24-1',
    year: 2026,
    chapters: [
      {
        heading: 'Bab I. Representasi Graf dan Kompleksitas Memori',
        paragraphs: [
          'Pemodelan jaringan modern—mulai dari graf sitasi pustaka ilmiah hingga rute distribusi logistik—menuntut pemilihan struktur data yang presisi antara adjacency list, compressed sparse row, dan matriks ketetanggaan.',
          'Pada graf jarang (sparse graph) dengan jutaan simpul, efisiensi memori menjadi faktor penentu apakah penelusuran jalur terpendek dapat dieksekusi dalam hitungan milidetik di perangkat standar.',
        ],
      },
      {
        heading: 'Bab II. Penelusuran Jalur Terpendek dan Heuristik',
        paragraphs: [
          'Algoritma Dijkstra dan A* tetap menjadi fondasi komputasi rute. Dengan memadukan fungsi heuristik yang konsisten (admissible), ruang pencarian dapat dipangkas secara signifikan tanpa mengorbankan optimalitas solusi.',
          'Implementasi antrean prioritas berbasis binary heap maupun Fibonacci heap memperlihatkan bagaimana konstanta teoretis memengaruhi performa nyata di CPU modern yang sangat bergantung pada lokalitas cache.',
        ],
      },
      {
        heading: 'Bab III. Aliran Maksimum dan Pencocokan Bipartit',
        paragraphs: [
          'Masalah penjadwalan sumber daya, seperti alokasi salinan buku digital ke antrean peminjam serentak, dapat dimodelkan secara elegan sebagai graf bipartit antara himpunan koleksi dan himpunan pengguna.',
          'Melalui teorema aliran maksimum dan potongan minimum (max-flow min-cut), sistem dapat membuktikan keadilan distribusi tanpa kebuntuan alokasi.',
        ],
      },
      {
        heading: 'Bab IV. Indeks Pencarian dan Peringkat Relevansi',
        paragraphs: [
          'Dalam sistem katalog perpustakaan, inverted index digabungkan dengan pembobotan BM25 memastikan kueri kata kunci mengembalikan judul dan abstrak paling relevan secara instan.',
          'Penggabungan indeks leksikal dengan struktur pohon prefiks (trie) memungkinkan saran pencarian otomatis yang responsif bahkan pada koleksi puluhan ribu judul.',
        ],
      },
    ],
  },
  {
    fileId: 'arsitektur-tropis.pdf',
    title: 'Arsitektur Tropis Kontemporer',
    subtitle: 'Cahaya, Kayu, dan Ventilasi Alami di Iklim Khatulistiwa',
    author: 'Ir. Bagus Pratama',
    category: 'Arsitektur & Desain',
    isbn: '978-602-8412-38-8',
    year: 2025,
    chapters: [
      {
        heading: 'Bab I. Mengelola Terik dan Kelembapan',
        paragraphs: [
          'Arsitektur di wilayah khatulistiwa tidak seharusnya melawan iklim melalui selubung kaca tertutup yang bergantung penuh pada pendingin mekanis. Prinsip dasar bangunan tropis adalah bernapas bersama angin dan meneduhkan cahaya.',
          'Overstek atap yang lebar, kisi-kisi kayu terukur, serta orientasi massa bangunan terhadap lintasan matahari mengurangi beban panas sebelum menyentuh dinding ruang dalam.',
        ],
      },
      {
        heading: 'Bab II. Materialitas Kayu dan Batu Alam',
        paragraphs: [
          'Penggunaan material lokal seperti kayu ulin daur ulang, batu paras, dan bata ekspos memberikan kapasitas termal sekaligus patina visual yang menua secara anggun seiring waktu.',
          'Sambungan kayu tanpa paku besi berlebihan memfasilitasi pemuaian alami akibat perubahan kelembapan musiman serta memudahkan pembongkaran dan penggunaan ulang di masa depan.',
        ],
      },
      {
        heading: 'Bab III. Tipologi Ruang Baca Publik',
        paragraphs: [
          'Perpustakaan modern memerlukan keseimbangan antara pencahayaan alami yang merata bagi mata pembaca dan perlindungan koleksi fisik maupun perangkat digital dari silau berlebih.',
          'Kehadiran taman dalam (courtyard) di tengah bangunan menciptakan efek cerobong termal yang menarik udara segar secara pasif melintasi meja-meja baca.',
        ],
      },
      {
        heading: 'Bab IV. Dokumentasi Gambar Kerja dan Arsip',
        paragraphs: [
          'Setiap proyek arsitektur menghasilkan ratusan lembar gambar ukur, detail sambungan, dan catatan tapak. Penyimpanan dokumen teknik dalam format PDF terstandar menjaga presisi skala ketika ditelaah oleh mahasiswa maupun praktisi.',
        ],
      },
    ],
  },
  {
    fileId: 'ekonomi-hijau.pdf',
    title: 'Ekonomi Sirkular & Ekosistem Pesisir',
    subtitle: 'Strategi Restorasi Mangrove dan Ketahanan Iklim Wilayah',
    author: 'Nadia Kusuma, M.Sc.',
    category: 'Ekologi & Ekonomi',
    isbn: '978-602-8412-52-4',
    year: 2026,
    chapters: [
      {
        heading: 'Bab I. Nilai Jasa Ekosistem Pesisir',
        paragraphs: [
          'Hutan mangrove dan padang lamun menyimpan karbon biru dalam kerapatan yang jauh melampaui hutan daratan tropis. Namun nilai ekonominya sering terabaikan dalam neraca pembangunan konvensional.',
          'Mengintegrasikan perlindungan garis pantai ke dalam valuasi aset daerah membuktikan bahwa investasi restorasi ekologis menekan biaya mitigasi abrasi dan banjir rob secara berlipat.',
        ],
      },
      {
        heading: 'Bab II. Prinsip Ekonomi Sirkular Berbasis Komunitas',
        paragraphs: [
          'Model ekonomi linear ambil-pakai-buang tidak kompatibel dengan daya dukung wilayah kepulauan. Ekonomi sirkular menempatkan desain ulang rantai pasok dan pemulihan material sebagai inti produktivitas.',
          'Koperasi pesisir yang mengolah limbah organik kelautan menjadi bahan baku biopolimer menunjukkan bagaimana inovasi lokal mampu menciptakan nilai tambah tanpa merusak habitat.',
        ],
      },
      {
        heading: 'Bab III. Kebijakan Publik dan Pembiayaan Hijau',
        paragraphs: [
          'Instrumen obligasi hijau daerah dan skema imbal jasa lingkungan membuka akses modal jangka panjang bagi proyek infrastruktur ekologis yang sebelumnya sulit dibiayai anggaran tahunan.',
          'Transparansi data pemantauan hutan serta audit independen menjadi syarat mutlak agar kepercayaan investor dan masyarakat tetap terjaga.',
        ],
      },
      {
        heading: 'Bab IV. Pendidikan Ekologi Lintas Generasi',
        paragraphs: [
          'Perubahan paradigma ekonomi membutuhkan literasi sains dan kebijakan yang dapat diakses secara luas oleh pelajar, perencana kota, dan pelaku usaha di seluruh daerah melalui pustaka digital terbuka.',
        ],
      },
    ],
  },
];

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function generateSeedPdfIfMissing(spec: SeedPdfSpec): Promise<void> {
  const targetPath = path.resolve(UPLOAD_DIR, spec.fileId);
  if (fs.existsSync(targetPath)) return;

  const pdfDoc = await PDFDocument.create();
  const serifFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const sansFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Page 1: Cover / Title Page
  const coverPage = pdfDoc.addPage([595, 842]);
  coverPage.drawRectangle({
    x: 0,
    y: 0,
    width: 595,
    height: 842,
    color: rgb(0.985, 0.976, 0.96),
  });
  coverPage.drawRectangle({
    x: 48,
    y: 48,
    width: 499,
    height: 746,
    borderColor: rgb(0.75, 0.71, 0.65),
    borderWidth: 1,
  });
  coverPage.drawText('KOLEKSI RESMI PUSTAKA AKSARA', {
    x: 80,
    y: 720,
    size: 10,
    font: sansFont,
    color: rgb(0.45, 0.42, 0.38),
  });
  coverPage.drawText(spec.category.toUpperCase(), {
    x: 80,
    y: 698,
    size: 10,
    font: sansFont,
    color: rgb(0.6, 0.2, 0.07),
  });

  const titleLines = wrapText(spec.title, 26);
  let yTitle = 560;
  for (const line of titleLines) {
    coverPage.drawText(line, {
      x: 80,
      y: yTitle,
      size: 28,
      font: serifBold,
      color: rgb(0.11, 0.1, 0.09),
    });
    yTitle -= 36;
  }

  const subLines = wrapText(spec.subtitle, 52);
  let ySub = yTitle - 16;
  for (const line of subLines) {
    coverPage.drawText(line, {
      x: 80,
      y: ySub,
      size: 13,
      font: serifFont,
      color: rgb(0.32, 0.3, 0.28),
    });
    ySub -= 20;
  }

  coverPage.drawLine({
    start: { x: 80, y: 200 },
    end: { x: 515, y: 200 },
    thickness: 0.8,
    color: rgb(0.8, 0.76, 0.7),
  });
  coverPage.drawText(`Penulis: ${spec.author}`, {
    x: 80,
    y: 170,
    size: 12,
    font: serifBold,
    color: rgb(0.15, 0.14, 0.13),
  });
  coverPage.drawText(`ISBN ${spec.isbn}  |  Tahun Terbit ${spec.year}`, {
    x: 80,
    y: 146,
    size: 10,
    font: sansFont,
    color: rgb(0.42, 0.4, 0.37),
  });

  // Page 2: Table of Contents & Editorial Note
  const tocPage = pdfDoc.addPage([595, 842]);
  tocPage.drawRectangle({
    x: 0,
    y: 0,
    width: 595,
    height: 842,
    color: rgb(0.992, 0.988, 0.98),
  });
  tocPage.drawText('Daftar Isi & Catatan Redaksi', {
    x: 72,
    y: 750,
    size: 20,
    font: serifBold,
    color: rgb(0.11, 0.1, 0.09),
  });
  tocPage.drawLine({
    start: { x: 72, y: 734 },
    end: { x: 523, y: 734 },
    thickness: 0.75,
    color: rgb(0.82, 0.79, 0.74),
  });

  let tocY = 690;
  spec.chapters.forEach((ch, idx) => {
    tocPage.drawText(`${ch.heading}`, {
      x: 72,
      y: tocY,
      size: 12,
      font: serifBold,
      color: rgb(0.18, 0.16, 0.15),
    });
    tocPage.drawText(`Hal. ${idx + 3}`, {
      x: 485,
      y: tocY,
      size: 11,
      font: sansFont,
      color: rgb(0.45, 0.42, 0.38),
    });
    tocY -= 32;
  });

  const noteLines = wrapText(
    'Edisi digital ini disediakan oleh Pustaka Aksara untuk peminjaman daring dan pembacaan langsung melalui aplikasi. Mohon perhatikan tenggat waktu pengembalian agar salinan digital tetap tersedia bagi anggota perpustakaan lainnya.',
    68
  );
  let noteY = 460;
  tocPage.drawText('Ketentuan Sirkulasi Digital', {
    x: 72,
    y: noteY + 26,
    size: 12,
    font: sansFont,
    color: rgb(0.6, 0.2, 0.07),
  });
  for (const line of noteLines) {
    tocPage.drawText(line, {
      x: 72,
      y: noteY,
      size: 11,
      font: serifFont,
      color: rgb(0.28, 0.26, 0.24),
    });
    noteY -= 18;
  }
  tocPage.drawText('Halaman 2', {
    x: 270,
    y: 44,
    size: 9,
    font: sansFont,
    color: rgb(0.5, 0.47, 0.44),
  });

  // Pages 3..6: Chapter Pages
  spec.chapters.forEach((chapter, idx) => {
    const page = pdfDoc.addPage([595, 842]);
    page.drawRectangle({
      x: 0,
      y: 0,
      width: 595,
      height: 842,
      color: rgb(0.992, 0.988, 0.98),
    });

    page.drawText(`${spec.title}  —  ${spec.author}`, {
      x: 72,
      y: 785,
      size: 9,
      font: sansFont,
      color: rgb(0.5, 0.47, 0.44),
    });
    page.drawLine({
      start: { x: 72, y: 774 },
      end: { x: 523, y: 774 },
      thickness: 0.5,
      color: rgb(0.85, 0.82, 0.78),
    });

    const headLines = wrapText(chapter.heading, 42);
    let yCursor = 732;
    for (const hLine of headLines) {
      page.drawText(hLine, {
        x: 72,
        y: yCursor,
        size: 18,
        font: serifBold,
        color: rgb(0.11, 0.1, 0.09),
      });
      yCursor -= 26;
    }

    yCursor -= 14;
    for (const paragraph of chapter.paragraphs) {
      const pLines = wrapText(paragraph, 66);
      for (const pLine of pLines) {
        page.drawText(pLine, {
          x: 72,
          y: yCursor,
          size: 12,
          font: serifFont,
          color: rgb(0.18, 0.16, 0.15),
        });
        yCursor -= 20;
      }
      yCursor -= 14;
    }

    page.drawText(`Halaman ${idx + 3}`, {
      x: 270,
      y: 44,
      size: 9,
      font: sansFont,
      color: rgb(0.5, 0.47, 0.44),
    });
  });

  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(targetPath, pdfBytes);
}

async function ensureSeedPdfs(): Promise<void> {
  for (const spec of SEED_PDFS) {
    await generateSeedPdfIfMissing(spec);
  }
}

interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
}

async function verifyFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({ error: 'Konfigurasi autentikasi server belum siap.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token autentikasi tidak valid.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.authUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Sesi login tidak valid atau kedaluwarsa.' });
  }
}

function requireVerifiedAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = req.authUser;
  if (!user || user.email_verified !== true || user.email !== ADMIN_EMAIL) {
    res.status(403).json({ error: 'Akses ditolak. Hanya admin terverifikasi yang dapat mengunggah PDF.' });
    return;
  }
  next();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const isPdfMime = file.mimetype === 'application/pdf';
    const isPdfExt = file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdfMime && !isPdfExt) {
      cb(new Error('Hanya file berformat PDF yang diperbolehkan.'));
      return;
    }
    cb(null, true);
  },
});

async function startServer(): Promise<void> {
  await ensureSeedPdfs();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post(
    '/api/pdfs/upload',
    verifyFirebaseAuth,
    requireVerifiedAdmin,
    (req: Request, res: Response, next: NextFunction) => {
      upload.single('pdf')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({ error: 'Ukuran file PDF maksimal 25 MB.' });
            return;
          }
          res.status(400).json({ error: err.message });
          return;
        }
        if (err instanceof Error) {
          res.status(400).json({ error: err.message });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const file = req.file;
        if (!file || !file.buffer || file.buffer.length < 5) {
          res.status(400).json({ error: 'File PDF tidak ditemukan dalam permintaan.' });
          return;
        }

        const header = file.buffer.subarray(0, 5).toString('ascii');
        if (header !== '%PDF-') {
          res.status(400).json({ error: 'File yang diunggah bukan dokumen PDF yang valid.' });
          return;
        }

        const parsedPdf = await PDFDocument.load(file.buffer, { ignoreEncryption: true });
        const pageCount = Math.max(1, parsedPdf.getPageCount());

        const safeFileId = `pdf_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.pdf`;
        const resolvedPath = path.resolve(UPLOAD_DIR, safeFileId);
        if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
          res.status(400).json({ error: 'Nama berkas tidak valid.' });
          return;
        }

        fs.writeFileSync(resolvedPath, file.buffer);

        const cleanOriginalName = path.basename(file.originalname).replace(/[^a-zA-Z0-9_.\-\s]/g, '_').slice(0, 180) || safeFileId;
        res.status(201).json({
          pdfFileId: safeFileId,
          pdfFileName: cleanOriginalName,
          fileSizeBytes: file.buffer.length,
          pageCount,
        });
      } catch {
        res.status(400).json({ error: 'Gagal memproses file PDF. Pastikan berkas tidak rusak.' });
      }
    }
  );

  app.get('/api/pdfs/:fileId', verifyFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
    const rawParam = req.params.fileId;
    const fileId = Array.isArray(rawParam) ? rawParam[0] : rawParam;
    if (!fileId || !/^[a-zA-Z0-9_.\-]+\.pdf$/.test(fileId)) {
      res.status(400).json({ error: 'Identifier berkas PDF tidak valid.' });
      return;
    }

    const resolvedPath = path.resolve(UPLOAD_DIR, fileId);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(403).json({ error: 'Akses jalur berkas ditolak.' });
      return;
    }

    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Berkas PDF tidak ditemukan di server.' });
      return;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileId}"`);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.sendFile(resolvedPath);
  });

  app.delete(
    '/api/pdfs/:fileId',
    verifyFirebaseAuth,
    requireVerifiedAdmin,
    (req: AuthenticatedRequest, res: Response) => {
      const rawParam = req.params.fileId;
      const fileId = Array.isArray(rawParam) ? rawParam[0] : rawParam;
      if (!fileId || !/^[a-zA-Z0-9_.\-]+\.pdf$/.test(fileId)) {
        res.status(400).json({ error: 'Identifier berkas PDF tidak valid.' });
        return;
      }

      const isSeeded = SEED_PDFS.some((s) => s.fileId === fileId);
      if (isSeeded) {
        res.json({ deleted: false, reason: 'seeded_preserved' });
        return;
      }

      const resolvedPath = path.resolve(UPLOAD_DIR, fileId);
      if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(403).json({ error: 'Akses jalur berkas ditolak.' });
        return;
      }

      if (fs.existsSync(resolvedPath)) {
        fs.unlinkSync(resolvedPath);
      }
      res.json({ deleted: true });
    }
  );

  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Pustaka Aksara server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Pustaka Aksara server:', err);
  process.exit(1);
});
