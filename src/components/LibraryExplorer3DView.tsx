import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Compass, RotateCcw } from 'lucide-react';
import type { Book } from '../types';
import { BookCoverImage } from './BookCoverImage';

interface LibraryExplorer3DViewProps {
  books: Book[];
  onOpenBookDetail: (book: Book) => void;
  onVisited: () => void;
}

export function LibraryExplorer3DView({
  books,
  onOpenBookDetail,
  onVisited,
}: LibraryExplorer3DViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [tiltY, setTiltY] = useState(0);

  useEffect(() => {
    onVisited();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(books.map((b) => b.category)))],
    [books]
  );

  const visibleBooks = useMemo(
    () =>
      selectedCategory === 'Semua'
        ? books
        : books.filter((b) => b.category === selectedCategory),
    [books, selectedCategory]
  );

  return (
    <section className="space-y-6">
      <div className="border-b border-[#CBE0EE] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-[#0369A1]">
            Galeri Rak Spasial
          </p>
          <h2 className="text-2xl lg:text-3xl font-semibold text-[#0F2740] flex items-center gap-2">
            <Compass className="w-6 h-6 text-[#0284C7]" />
            Tatang Lib 3D Explorer
          </h2>
          <p className="text-sm text-slate-600">
            Jelajahi lorong rak buku berdasarkan kategori dengan sudut pandang perspektif 3D. Kunjungan Anda tercatat untuk Quest &amp; Badge Eksplorasi!
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-600">Sudut Lorong</span>
          <input
            type="range"
            min={-14}
            max={14}
            value={tiltY}
            onChange={(e) => setTiltY(Number(e.target.value))}
          />
          <button
            type="button"
            onClick={() => setTiltY(0)}
            className="p-1.5 rounded-lg border border-[#CBE0EE] bg-white hover:bg-[#EFF7FC]"
            title="Reset sudut"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
              selectedCategory === cat
                ? 'bg-[#0369A1] text-white border-[#0369A1]'
                : 'bg-white text-[#0F2740] border-[#CBE0EE] hover:bg-[#EFF7FC]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div
        className="rounded-3xl border border-[#CBE0EE] bg-gradient-to-b from-[#E0F2FE] via-[#FAF6EE] to-[#DFC7A7] p-8 sm:p-10 overflow-hidden"
        style={{ perspective: '1200px' }}
      >
        <div
          className="transition-transform duration-300 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-8"
          style={{ transform: `rotateY(${tiltY}deg)` }}
        >
          {visibleBooks.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onOpenBookDetail(book)}
              className="group text-left flex flex-col items-center gap-3 focus:outline-none cursor-pointer"
            >
              <div
                className="w-32 sm:w-36 aspect-[2/3] rounded-lg overflow-hidden shadow-xl border-2 border-white bg-white transition-transform duration-300 group-hover:scale-105 group-hover:-translate-y-2"
                style={{ transform: 'rotateY(-6deg)' }}
              >
                <BookCoverImage
                  src={book.coverUrl}
                  title={book.title}
                  author={book.author}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#9C754A] shadow-inner" />
              <div className="text-center space-y-0.5 max-w-[160px]">
                <p className="text-xs font-semibold text-[#0F2740] line-clamp-1">{book.title}</p>
                <p className="text-[11px] text-slate-600 line-clamp-1">{book.category}</p>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0369A1]">
                  <BookOpen className="w-3 h-3" />
                  Buka Buku
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
