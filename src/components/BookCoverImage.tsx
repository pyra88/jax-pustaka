import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { isSafeAssetUrl } from '../utils/formatters';

interface BookCoverImageProps {
  src: string;
  title: string;
  author: string;
  className?: string;
}

export function BookCoverImage({ src, title, author, className = '' }: BookCoverImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = isSafeAssetUrl(src) ? src : '';

  if (!validSrc || failed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#EFECE4] via-[#E5DFD2] to-[#D6CEBE] flex flex-col justify-between p-5 border border-stone-200/80 ${className}`}
      >
        <div className="flex items-center justify-between text-stone-500">
          <span className="text-[11px] font-mono tracking-wider uppercase">Pustaka Aksara</span>
          <BookOpen className="w-4 h-4 text-[#9A3412]" />
        </div>
        <div className="space-y-2">
          <p className="font-serif text-base font-semibold text-stone-900 leading-snug line-clamp-3">
            {title}
          </p>
          <p className="text-xs text-stone-600 truncate">{author}</p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={`Sampul buku ${title} karya ${author}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
