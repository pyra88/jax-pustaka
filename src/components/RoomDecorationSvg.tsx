export function RoomDecorationSvg({
  artworkKey,
  colorAccent = '#0284C7',
  className = 'w-20 h-20',
}: {
  artworkKey: string;
  colorAccent?: string;
  className?: string;
}) {
  switch (artworkKey) {
    case 'desk_oak':
      return (
        <svg viewBox="0 0 120 80" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="28" width="100" height="10" rx="3" fill={colorAccent} stroke="#6E4F32" strokeWidth="2" />
          <rect x="16" y="38" width="88" height="14" rx="2" fill="#D5B28B" stroke="#6E4F32" strokeWidth="1.5" />
          <rect x="24" y="42" width="28" height="6" rx="1.5" fill="#F3E5D0" stroke="#8C6743" />
          <rect x="68" y="42" width="28" height="6" rx="1.5" fill="#F3E5D0" stroke="#8C6743" />
          <circle cx="38" cy="45" r="1.6" fill="#6E4F32" />
          <circle cx="82" cy="45" r="1.6" fill="#6E4F32" />
          <rect x="18" y="52" width="8" height="22" rx="2" fill="#8C6743" />
          <rect x="94" y="52" width="8" height="22" rx="2" fill="#8C6743" />
          <rect x="28" y="20" width="22" height="8" rx="1.5" fill="#0369A1" />
          <rect x="30" y="15" width="18" height="5" rx="1" fill="#DC2626" />
          <rect x="76" y="18" width="16" height="10" rx="2" fill="#FAF6EE" stroke="#94A3B8" />
        </svg>
      );
    case 'chair_blue':
      return (
        <svg viewBox="0 0 90 95" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="18" y="16" width="54" height="38" rx="14" fill={colorAccent} stroke="#0369A1" strokeWidth="2" />
          <rect x="24" y="22" width="42" height="26" rx="9" fill="#BAE6FD" opacity="0.65" />
          <rect x="12" y="46" width="66" height="22" rx="8" fill="#0284C7" stroke="#0369A1" strokeWidth="2" />
          <rect x="20" y="50" width="50" height="10" rx="4" fill="#FAF6EE" opacity="0.9" />
          <rect x="20" y="68" width="7" height="19" rx="2" fill="#8C6743" />
          <rect x="63" y="68" width="7" height="19" rx="2" fill="#8C6743" />
        </svg>
      );
    case 'shelf_tall':
      return (
        <svg viewBox="0 0 100 130" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="12" y="8" width="76" height="114" rx="5" fill={colorAccent} stroke="#5F4329" strokeWidth="2.5" />
          {[22, 48, 74, 100].map((y, idx) => (
            <g key={y}>
              <rect x="18" y={y - 8} width="64" height="20" rx="1.5" fill="#4B3420" />
              <rect x="21" y={y - 5} width="8" height="17" rx="1" fill={['#0284C7', '#FAF6EE', '#DC2626', '#0EA5E9'][idx % 4]} />
              <rect x="30" y={y - 3} width="7" height="15" rx="1" fill="#FDE68A" />
              <rect x="38" y={y - 6} width="9" height="18" rx="1" fill="#38BDF8" />
              <rect x="49" y={y - 4} width="6" height="16" rx="1" fill="#B91C1C" />
              <rect x="57" y={y - 5} width="10" height="17" rx="1" fill="#E0F2FE" />
              <rect x="68" y={y - 2} width="8" height="14" rx="1" fill="#86EFAC" />
            </g>
          ))}
        </svg>
      );
    case 'window_arch':
      return (
        <svg viewBox="0 0 100 110" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 100V46C16 25 31 10 50 10C69 10 84 25 84 46V100H16Z" fill="#BAE6FD" stroke="#FAF6EE" strokeWidth="5" />
          <path d="M16 100V46C16 25 31 10 50 10C69 10 84 25 84 46V100H16Z" stroke="#94A3B8" strokeWidth="2" />
          <circle cx="64" cy="36" r="10" fill="#FEF08A" opacity="0.9" />
          <ellipse cx="38" cy="54" rx="12" ry="6" fill="white" opacity="0.85" />
          <ellipse cx="62" cy="70" rx="14" ry="5" fill="white" opacity="0.7" />
          <line x1="50" y1="10" x2="50" y2="100" stroke="#FAF6EE" strokeWidth="4" />
          <line x1="16" y1="58" x2="84" y2="58" stroke="#FAF6EE" strokeWidth="4" />
          <rect x="10" y="96" width="80" height="7" rx="2" fill="#D6C2A7" stroke="#8C6743" strokeWidth="1.5" />
        </svg>
      );
    case 'curtain_cream':
      return (
        <svg viewBox="0 0 90 115" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="6" y1="12" x2="84" y2="12" stroke="#8C6743" strokeWidth="4" strokeLinecap="round" />
          <path d="M12 14H34C32 45 28 70 14 106H10V14H12Z" fill={colorAccent} stroke="#D4C2A3" strokeWidth="1.5" />
          <path d="M78 14H56C58 45 62 70 76 106H80V14H78Z" fill={colorAccent} stroke="#D4C2A3" strokeWidth="1.5" />
          <path d="M14 55C20 55 24 57 26 60" stroke="#B91C1C" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M76 55C70 55 66 57 64 60" stroke="#B91C1C" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'plant_monstera':
      return (
        <svg viewBox="0 0 80 100" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M40 58C26 42 18 28 24 14C34 16 42 28 40 58Z" fill="#2F855A" />
          <path d="M40 58C54 40 62 26 56 12C46 16 38 30 40 58Z" fill={colorAccent} />
          <path d="M40 60C22 52 10 42 12 30C26 30 36 42 40 60Z" fill="#38A169" />
          <path d="M40 60C58 52 70 42 68 30C54 30 44 42 40 60Z" fill="#68D391" />
          <rect x="24" y="60" width="32" height="30" rx="6" fill="#FAF6EE" stroke="#CBD5E1" strokeWidth="2" />
          <rect x="20" y="56" width="40" height="7" rx="3" fill="#E2E8F0" />
        </svg>
      );
    case 'plant_bonsai':
      return (
        <svg viewBox="0 0 85 90" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M42 62C42 50 36 44 40 34" stroke="#6E4F32" strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="32" cy="30" rx="16" ry="11" fill="#16A34A" />
          <ellipse cx="52" cy="26" rx="18" ry="12" fill={colorAccent} />
          <ellipse cx="42" cy="18" rx="15" ry="10" fill="#22C55E" />
          <path d="M22 62H64L58 78H28L22 62Z" fill="#0369A1" stroke="#0F2740" strokeWidth="1.8" />
          <rect x="20" y="58" width="46" height="5" rx="2" fill="#38BDF8" />
        </svg>
      );
    case 'rug_sky':
      return (
        <svg viewBox="0 0 150 56" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="75" cy="28" rx="68" ry="22" fill={colorAccent} stroke="#0369A1" strokeWidth="2" />
          <ellipse cx="75" cy="28" rx="54" ry="15" fill="#E0F2FE" stroke="#FAF6EE" strokeWidth="2" strokeDasharray="6 4" />
          <ellipse cx="75" cy="28" rx="28" ry="7" fill="#BAE6FD" />
        </svg>
      );
    case 'rug_cream':
      return (
        <svg viewBox="0 0 160 60" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="8" width="140" height="44" rx="10" fill="#FAF6EE" stroke={colorAccent} strokeWidth="3" />
          <rect x="22" y="15" width="116" height="30" rx="5" fill="#F3ECDE" stroke="#0369A1" strokeWidth="1.5" />
          <polygon points="80,18 98,30 80,42 62,30" fill="#BAE6FD" stroke={colorAccent} strokeWidth="1.5" />
        </svg>
      );
    case 'lamp_warm':
      return (
        <svg viewBox="0 0 70 95" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="35" cy="44" rx="22" ry="18" fill="#FEF08A" opacity="0.45" />
          <path d="M18 42L26 16H44L52 42H18Z" fill={colorAccent} stroke="#B45309" strokeWidth="2" />
          <rect x="32" y="42" width="6" height="34" fill="#6E4F32" />
          <ellipse cx="35" cy="78" rx="16" ry="5" fill="#0F2740" />
        </svg>
      );
    case 'lamp_ceiling':
      return (
        <svg viewBox="0 0 80 95" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <line x1="40" y1="0" x2="40" y2="26" stroke="#475569" strokeWidth="2.5" />
          <circle cx="40" cy="54" r="26" fill="#E0F2FE" opacity="0.55" />
          <path d="M18 52C18 36 28 26 40 26C52 26 62 36 62 52H18Z" fill={colorAccent} stroke="#0F2740" strokeWidth="2" />
          <circle cx="40" cy="55" r="8" fill="#FEF08A" />
        </svg>
      );
    case 'painting_sky':
      return (
        <svg viewBox="0 0 96 76" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="6" y="6" width="84" height="64" rx="4" fill="#9A6F46" stroke="#5F4329" strokeWidth="2" />
          <rect x="13" y="13" width="70" height="50" fill="#E0F2FE" />
          <circle cx="66" cy="28" r="7" fill="#FDE68A" />
          <path d="M13 48Q32 34 50 46T83 42V63H13V48Z" fill={colorAccent} />
          <path d="M13 56Q38 46 60 56T83 52V63H13V56Z" fill="#0369A1" opacity="0.7" />
        </svg>
      );
    case 'clock_classic':
      return (
        <svg viewBox="0 0 76 76" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="38" cy="38" r="30" fill="#FAF6EE" stroke="#0F2740" strokeWidth="3.5" />
          <circle cx="38" cy="38" r="24" stroke="#CBE0EE" strokeWidth="1.5" />
          <line x1="38" y1="38" x2="38" y2="20" stroke="#0F2740" strokeWidth="3" strokeLinecap="round" />
          <line x1="38" y1="38" x2="52" y2="42" stroke={colorAccent} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="38" cy="38" r="3.5" fill={colorAccent} />
        </svg>
      );
    case 'ornament_books':
    default:
      return (
        <svg viewBox="0 0 80 70" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="42" width="44" height="10" rx="2" fill="#0369A1" stroke="#0F2740" strokeWidth="1.5" />
          <rect x="14" y="32" width="38" height="10" rx="2" fill="#FAF6EE" stroke="#94A3B8" strokeWidth="1.5" />
          <rect x="12" y="23" width="36" height="9" rx="2" fill={colorAccent} stroke="#7F1D1D" strokeWidth="1.5" />
          <rect x="50" y="34" width="18" height="18" rx="4" fill="#FAF6EE" stroke="#0369A1" strokeWidth="1.8" />
          <path d="M68 38H72C75 38 75 46 72 46H68" stroke="#0369A1" strokeWidth="2" />
          <ellipse cx="59" cy="36" rx="7" ry="2.2" fill="#D97706" opacity="0.65" />
        </svg>
      );
  }
}
