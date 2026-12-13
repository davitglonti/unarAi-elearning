import React, { useId } from 'react';

/**
 * UnarAi — 5-დონიანი პრემიუმ სტატიკური ავატარის ჩარჩოები (100% SVG)
 * 0 ანიმაცია • 0 @keyframes • იუველირული მეტალის გრადიენტები და სიღრმე
 * მუშაობს იდეალურად როგორც ღია (#FFFFFF / #F8F9FC), ისე მუქ (#0B0719) ფონზე.
 */
export const AVATAR_FRAME_LEVELS = [
  {
    level: 1,
    name: 'დამწყები მკვლევარი',
    material: 'მარგალიტის ვერცხლი და ლავანდა',
    tasks: 10,
    desc: 'დავარცხნილი ვერცხლის მეტალის რგოლი, ნაზი ლავანდის შიდა კანტი და ზედა ბრილიანტის წერტილი',
    badgeBg: 'linear-gradient(135deg, #E2E8F0 0%, #94A3B8 48%, #7C3AED 100%)',
    badgeText: '#FFFFFF',
    accent: '#7C3AED',
  },
  {
    level: 2,
    name: 'აქტიური სტუდენტი',
    material: 'საფირონი და ინდიგო ფოლადი',
    tasks: 12,
    desc: 'გაპრიალებული ტიტანის კანტი, კობალტ-ინდიგოს ბირთვი, გვერდითი შევრონები და საფირონის ქვა',
    badgeBg: 'linear-gradient(135deg, #60A5FA 0%, #2563EB 50%, #4F46E5 100%)',
    badgeText: '#FFFFFF',
    accent: '#2563EB',
  },
  {
    level: 3,
    name: 'პრაქტიკოსი',
    material: 'პლატინა და ზურმუხტი',
    tasks: 12,
    desc: 'პლატინისა და ზურმუხტის ორფენიანი ჩარჩო, ზედა შკალა, დაფნის რტოები და ზურმუხტის ფარი',
    badgeBg: 'linear-gradient(135deg, #34D399 0%, #059669 50%, #0284C7 100%)',
    badgeText: '#FFFFFF',
    accent: '#059669',
  },
  {
    level: 4,
    name: 'პროფესიონალი',
    material: 'სამეფო ოქრო და ამეთვისტო',
    tasks: 14,
    desc: '24-კარატიანი თბილი ოქროს მოცულობითი ჩარჩო, Unar ამეთვისტოს ღარი, ფრთები და 4-ქიმიანი ვარსკვლავი',
    badgeBg: 'linear-gradient(135deg, #FDE68A 0%, #D97706 52%, #6D28D9 100%)',
    badgeText: '#FFFFFF',
    accent: '#D97706',
  },
  {
    level: 5,
    name: 'UnarAi ექსპერტი',
    material: 'ობსიდიანი, ოქრო და მელას ქარვა',
    tasks: 15,
    desc: 'ფლაგმანური ემბლემა ობსიდიან-იასამნისფერი ბირთვით, ოქროს დაფნით, ქარვის წახნაგებითა და გვირგვინით',
    badgeBg: 'linear-gradient(135deg, #7C3AED 0%, #EA580C 52%, #F59E0B 100%)',
    badgeText: '#FFFFFF',
    accent: '#EA580C',
  },
];

export function getAvatarFrameMeta(level = 1) {
  const lvl = Math.min(5, Math.max(1, Number(level) || 1));
  return AVATAR_FRAME_LEVELS[lvl - 1];
}

function getInitials(name = 'U') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/**
 * <UnarAvatarFrame /> — 5-დონიანი ავატარის ჩარჩო ემბლემა (სურვილისამებრ PRO გვირგვინით).
 */
export function UnarAvatarFrame({
  level = 1,
  size = 112,
  src = '',
  name = 'მომხმარებელი',
  showBadge = true,
  isPro = false,
  dark = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const lvl = Math.min(5, Math.max(1, Number(level) || 1));
  const meta = AVATAR_FRAME_LEVELS[lvl - 1];
  const initials = getInitials(name);

  const isSmall = size <= 44;
  const badgeHeight = Math.max(14, Math.round(size * 0.24));
  const badgeMinWidth = Math.max(18, Math.round(size * 0.34));
  const badgeFont = Math.max(9, Math.round(badgeHeight * 0.58));
  const badgeBorder = dark ? '#0B0719' : '#FFFFFF';
  const crownSize = Math.max(15, Math.round(size * 0.28));

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${name} — დონე ${lvl}: ${meta.name}`}
    >
      {/* შიდა მრგვალი ავატარი */}
      <div
        className="relative w-full h-full rounded-full overflow-hidden flex items-center justify-center"
        style={{
          background: dark
            ? 'linear-gradient(145deg, #271252 0%, #4C1D95 100%)'
            : 'linear-gradient(145deg, #F3E8FF 0%, #DDD6FE 100%)',
          boxShadow: isPro
            ? '0 0 0 1.5px rgba(245, 158, 11, 0.45), 0 0 14px rgba(245, 158, 11, 0.24)'
            : undefined,
        }}
      >
        {src ? (
          <img
            src={src}
            alt={name}
            className="w-full h-full object-cover"
            draggable={false}
          />
        ) : (
          <span
            className="font-extrabold tracking-tight"
            style={{
              fontSize: Math.max(11, Math.round(size * 0.34)),
              color: dark ? '#F5F3FF' : '#5B21B6',
            }}
          >
            {initials}
          </span>
        )}
      </div>

      {/* გარე იუველირული/მეტალის SVG ჩარჩო */}
      <svg
        viewBox="0 0 160 160"
        className="absolute pointer-events-none overflow-visible"
        style={{ inset: '-16%', width: '132%', height: '132%' }}
        aria-hidden="true"
      >
        <defs>
          <filter id={`sh-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="2.2"
              stdDeviation="2.4"
              floodColor={dark ? '#000000' : '#1E1B4B'}
              floodOpacity={dark ? '0.55' : '0.22'}
            />
          </filter>

          {/* დონე 1: ვერცხლი და ლავანდა */}
          <linearGradient id={`l1-silver-${uid}`} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="22%" stopColor="#E2E8F0" />
            <stop offset="50%" stopColor="#94A3B8" />
            <stop offset="78%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id={`l1-lav-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#DDD6FE" />
            <stop offset="50%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>

          {/* დონე 2: საფირონი და ინდიგო ფოლადი */}
          <linearGradient id={`l2-steel-${uid}`} x1="10%" y1="5%" x2="90%" y2="95%">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="28%" stopColor="#94A3B8" />
            <stop offset="55%" stopColor="#475569" />
            <stop offset="82%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id={`l2-sapphire-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="30%" stopColor="#3B82F6" />
            <stop offset="68%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>

          {/* დონე 3: პლატინა და ზურმუხტი */}
          <linearGradient id={`l3-plat-${uid}`} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="25%" stopColor="#E2E8F0" />
            <stop offset="52%" stopColor="#64748B" />
            <stop offset="78%" stopColor="#F1F5F9" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
          <linearGradient id={`l3-em-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#6EE7B7" />
            <stop offset="32%" stopColor="#10B981" />
            <stop offset="68%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#064E3B" />
          </linearGradient>

          {/* დონე 4: სამეფო ოქრო და ამეთვისტო */}
          <linearGradient id={`l4-gold-${uid}`} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="22%" stopColor="#F59E0B" />
            <stop offset="48%" stopColor="#B45309" />
            <stop offset="72%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>
          <linearGradient id={`l4-gold-hi-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="50%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id={`l4-amethyst-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C4B5FD" />
            <stop offset="45%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#3B0764" />
          </linearGradient>

          {/* დონე 5: ობსიდიანი, ოქრო და მელას ქარვა */}
          <linearGradient id={`l5-gold-${uid}`} x1="10%" y1="5%" x2="90%" y2="95%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="24%" stopColor="#F59E0B" />
            <stop offset="48%" stopColor="#9A3412" />
            <stop offset="74%" stopColor="#FCD34D" />
            <stop offset="100%" stopColor="#7C2D12" />
          </linearGradient>
          <linearGradient id={`l5-obsidian-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4C1D95" />
            <stop offset="50%" stopColor="#1E103C" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
          <linearGradient id={`l5-amber-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="50%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#C2410C" />
          </linearGradient>
          <radialGradient id={`l5-gem-${uid}`} cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#F5F3FF" />
            <stop offset="35%" stopColor="#A78BFA" />
            <stop offset="75%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#3B0764" />
          </radialGradient>
        </defs>

        {lvl === 1 && (
          <g filter={`url(#sh-${uid})`}>
            <circle cx="80" cy="80" r="63.5" fill="none" stroke={`url(#l1-silver-${uid})`} strokeWidth="5.4" />
            <circle cx="80" cy="80" r="67.2" fill="none" stroke={dark ? '#CBD5E1' : '#94A3B8'} strokeWidth="0.9" strokeOpacity="0.55" />
            <circle cx="80" cy="80" r="60.4" fill="none" stroke={`url(#l1-lav-${uid})`} strokeWidth="1.9" />
            <path d="M36 36 A62 62 0 0 1 112 27" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.85" />
            <g>
              <polygon points="80,8.5 85.5,15.5 80,22.5 74.5,15.5" fill={`url(#l1-lav-${uid})`} stroke="#FFFFFF" strokeWidth="1.3" strokeLinejoin="round" />
              <polygon points="80,10.5 83,15.5 80,15.5" fill="#FFFFFF" fillOpacity="0.6" />
            </g>
          </g>
        )}

        {lvl === 2 && (
          <g filter={`url(#sh-${uid})`}>
            <circle cx="80" cy="80" r="66.5" fill="none" stroke={`url(#l2-steel-${uid})`} strokeWidth="2.4" />
            <circle cx="80" cy="80" r="62.8" fill="none" stroke={`url(#l2-sapphire-${uid})`} strokeWidth="5.4" />
            <circle cx="80" cy="80" r="59.8" fill="none" stroke={`url(#l2-steel-${uid})`} strokeWidth="1.4" />
            <path d="M34 38 A63 63 0 0 1 116 29" fill="none" stroke="#E0F2FE" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.8" />
            <path d="M15.5 68 L7.5 80 L15.5 92" fill="none" stroke={`url(#l2-steel-${uid})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M19 73 L13.5 80 L19 87" fill="none" stroke="#60A5FA" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M144.5 68 L152.5 80 L144.5 92" fill="none" stroke={`url(#l2-steel-${uid})`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M141 73 L146.5 80 L141 87" fill="none" stroke="#60A5FA" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <g>
              <polygon points="80,7 88,15.5 80,24 72,15.5" fill={`url(#l2-steel-${uid})`} stroke="#1E293B" strokeWidth="0.9" strokeLinejoin="round" />
              <polygon points="80,9.8 85,15.5 80,21.2 75,15.5" fill={`url(#l2-sapphire-${uid})`} />
              <polygon points="80,9.8 83.2,15.5 80,15.5" fill="#FFFFFF" fillOpacity="0.55" />
            </g>
          </g>
        )}

        {lvl === 3 && (
          <g filter={`url(#sh-${uid})`}>
            <circle cx="80" cy="80" r="67.5" fill="none" stroke={`url(#l3-plat-${uid})`} strokeWidth="2.4" />
            <path d="M28 40 A66 66 0 0 1 66 15.5" fill="none" stroke="#6EE7B7" strokeWidth="1.5" strokeDasharray="2 5" strokeOpacity="0.85" />
            <path d="M94 15.5 A66 66 0 0 1 132 40" fill="none" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="2 5" strokeOpacity="0.85" />
            <circle cx="80" cy="80" r="63.2" fill="none" stroke={`url(#l3-em-${uid})`} strokeWidth="5.8" />
            <circle cx="80" cy="80" r="59.8" fill="none" stroke={`url(#l3-plat-${uid})`} strokeWidth="1.6" />
            <path d="M35 37 A63 63 0 0 1 115 28" fill="none" stroke="#ECFDF5" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.75" />
            <g fill={`url(#l3-plat-${uid})`} stroke="#064E3B" strokeWidth="0.7">
              <path d="M22 104 C21 113, 27 121, 35 123 C33 115, 29 108, 22 104 Z" />
              <path d="M31 118 C33 127, 42 134, 51 135 C47 128, 40 121, 31 118 Z" />
              <path d="M44 130 C49 138, 59 143, 68 143 C62 137, 54 132, 44 130 Z" />
              <path d="M138 104 C139 113, 133 121, 125 123 C127 115, 131 108, 138 104 Z" />
              <path d="M129 118 C127 127, 118 134, 109 135 C113 128, 120 121, 129 118 Z" />
              <path d="M116 130 C111 138, 101 143, 92 143 C98 137, 106 132, 116 130 Z" />
            </g>
            <polygon points="11.5,75.5 16,80 11.5,84.5 7,80" fill={`url(#l3-plat-${uid})`} stroke="#065F46" strokeWidth="0.8" />
            <polygon points="148.5,75.5 153,80 148.5,84.5 144,80" fill={`url(#l3-plat-${uid})`} stroke="#065F46" strokeWidth="0.8" />
            <g>
              <path d="M80 5.5 L90 12.5 L86.5 23.5 L80 27 L73.5 23.5 L70 12.5 Z" fill={`url(#l3-plat-${uid})`} stroke="#064E3B" strokeWidth="1" strokeLinejoin="round" />
              <path d="M80 8.5 L87 13.5 L84.5 21.5 L80 24 L75.5 21.5 L73 13.5 Z" fill={`url(#l3-em-${uid})`} />
              <path d="M80 8.5 L85 13.5 L80 16.5 Z" fill="#FFFFFF" fillOpacity="0.55" />
            </g>
          </g>
        )}

        {lvl === 4 && (
          <g filter={`url(#sh-${uid})`}>
            <circle cx="80" cy="80" r="68.5" fill="none" stroke={`url(#l4-gold-hi-${uid})`} strokeWidth="1.4" strokeOpacity="0.8" />
            <circle cx="80" cy="80" r="64.2" fill="none" stroke={`url(#l4-gold-${uid})`} strokeWidth="6.6" />
            <circle cx="80" cy="80" r="61.2" fill="none" stroke={`url(#l4-amethyst-${uid})`} strokeWidth="2.4" />
            <circle cx="80" cy="80" r="59.4" fill="none" stroke="#FEF08A" strokeWidth="1.1" />
            <path d="M32 38 A64 64 0 0 1 118 28" fill="none" stroke="#FFFBEB" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.85" />
            <g fill={`url(#l4-gold-${uid})`} stroke="#78350F" strokeWidth="0.9" strokeLinejoin="round">
              <path d="M13 62 C5 68, 4 76, 4 80 C4 84, 5 92, 13 98 L16 88 C13 84, 13 76, 16 72 Z" />
              <path d="M147 62 C155 68, 156 76, 156 80 C156 84, 155 92, 147 98 L144 88 C147 84, 147 76, 144 72 Z" />
            </g>
            <g>
              <path d="M80 2.5 L84.8 11.5 L94.5 15 L84.8 18.5 L80 27.5 L75.2 18.5 L65.5 15 L75.2 11.5 Z" fill={`url(#l4-gold-hi-${uid})`} stroke="#78350F" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="80,9.2 84.5,15 80,20.8 75.5,15" fill={`url(#l4-amethyst-${uid})`} />
              <circle cx="79" cy="13.8" r="1.6" fill="#FFFFFF" fillOpacity="0.85" />
            </g>
          </g>
        )}

        {lvl === 5 && (
          <g filter={`url(#sh-${uid})`}>
            <circle cx="80" cy="80" r="69.2" fill="none" stroke={`url(#l5-gold-${uid})`} strokeWidth="1.5" strokeOpacity="0.85" />
            <circle cx="80" cy="80" r="64.6" fill="none" stroke={`url(#l5-gold-${uid})`} strokeWidth="6.8" />
            <circle cx="80" cy="80" r="61.2" fill="none" stroke={`url(#l5-obsidian-${uid})`} strokeWidth="2.8" />
            <circle cx="80" cy="80" r="59.2" fill="none" stroke="#FEF08A" strokeWidth="1.2" />
            <path d="M32 36 A65 65 0 0 1 120 28" fill="none" stroke="#FFFBEB" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.85" />
            <g fill={`url(#l5-gold-${uid})`} stroke="#7C2D12" strokeWidth="0.7" strokeLinejoin="round">
              <path d="M16 96 C12 106, 17 117, 27 121 C25 112, 22 103, 16 96 Z" />
              <path d="M25 114 C26 125, 35 134, 46 136 C42 128, 35 120, 25 114 Z" />
              <path d="M40 129 C45 138, 56 144, 67 145 C61 138, 51 132, 40 129 Z" />
              <path d="M144 96 C148 106, 143 117, 133 121 C135 112, 138 103, 144 96 Z" />
              <path d="M135 114 C134 125, 125 134, 114 136 C118 128, 125 120, 135 114 Z" />
              <path d="M120 129 C115 138, 104 144, 93 145 C99 138, 109 132, 120 129 Z" />
            </g>
            <g>
              <polygon points="11,69 17.5,80 11,91 4.5,80" fill={`url(#l5-amber-${uid})`} stroke="#FEF08A" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="11,72 14.5,80 11,80" fill="#FFFFFF" fillOpacity="0.45" />
              <polygon points="149,69 155.5,80 149,91 142.5,80" fill={`url(#l5-amber-${uid})`} stroke="#FEF08A" strokeWidth="1.1" strokeLinejoin="round" />
              <polygon points="149,72 152.5,80 149,80" fill="#FFFFFF" fillOpacity="0.45" />
            </g>
            <g>
              <path d="M57 20 L61 6.5 L71 14 L80 3.5 L89 14 L99 6.5 L103 20 Z" fill={`url(#l5-gold-${uid})`} stroke="#4C1D95" strokeWidth="1.4" strokeLinejoin="round" />
              <rect x="59" y="19" width="42" height="4.6" rx="2.3" fill={`url(#l5-obsidian-${uid})`} stroke="#FEF08A" strokeWidth="1" />
              <polygon points="80,8.5 84.5,14.5 80,20.5 75.5,14.5" fill={`url(#l5-gem-${uid})`} stroke="#FEF08A" strokeWidth="0.9" strokeLinejoin="round" />
              <circle cx="79" cy="13.2" r="1.4" fill="#FFFFFF" fillOpacity="0.9" />
            </g>
          </g>
        )}
      </svg>

      {/* PRO ოქროს გვირგვინის მიკრო-ემბლემა (ზედა მარჯვენა კუთხე) */}
      {isPro && (
        <span
          title="UnarAi PRO წევრი"
          className="absolute flex items-center justify-center rounded-full shadow-md"
          style={{
            top: isSmall ? '-14%' : '-8%',
            right: isSmall ? '-14%' : '-8%',
            width: crownSize,
            height: crownSize,
            background: 'linear-gradient(135deg, #0B0719 0%, #271252 55%, #B45309 100%)',
            border: `1.8px solid #FBBF24`,
            boxShadow: '0 2px 8px rgba(245, 158, 11, 0.45)',
          }}
        >
          <svg
            viewBox="0 0 24 24"
            style={{ width: '62%', height: '62%' }}
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3.5 17.5L2.5 7.5L7.8 11.5L12 5L16.2 11.5L21.5 7.5L20.5 17.5H3.5Z"
              fill="#FDE047"
              stroke="#F59E0B"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <rect x="4" y="18.5" width="16" height="2" rx="1" fill="#FBBF24" />
          </svg>
        </span>
      )}

      {/* ქვედა ცენტრალური მეტალის ბეჯი */}
      {showBadge && (
        <span
          className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center rounded-full font-extrabold shadow-md"
          style={{
            bottom: isSmall ? '-16%' : '-11%',
            height: badgeHeight,
            minWidth: badgeMinWidth,
            padding: '0 5px',
            fontSize: badgeFont,
            background: meta.badgeBg,
            color: meta.badgeText,
            border: `2px solid ${badgeBorder}`,
            lineHeight: 1,
          }}
        >
          {lvl}
        </span>
      )}
    </div>
  );
}
