import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { UnarFox } from '../components/UnarFox';
import { useSettings } from '../context/SettingsContext';
import { resolveBackendUrl } from '../services/api';

const GITHUB_REPO = 'davitglonti/unarAi-elearning';
const FALLBACK_ANDROID_URL =
  import.meta.env.VITE_ANDROID_APP_URL ||
  `https://github.com/${GITHUB_REPO}/releases/latest/download/unarai-student.apk`;
const FALLBACK_WIN_SETUP_URL =
  import.meta.env.VITE_WINDOWS_SETUP_URL ||
  `https://github.com/${GITHUB_REPO}/releases/download/desktop-v1.0.0/UnarAi-Setup-1.0.0-x64.exe`;
const FALLBACK_WIN_PORTABLE_URL =
  import.meta.env.VITE_WINDOWS_PORTABLE_URL ||
  `https://github.com/${GITHUB_REPO}/releases/download/desktop-v1.0.0/UnarAi-Portable-1.0.0-x64.exe`;

function detectPlatform() {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = (navigator.userAgent || '').toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) return 'ios';
  if (ua.includes('mac os') || ua.includes('macintosh')) return 'mac';
  return 'windows';
}

function formatSizeMb(bytes) {
  if (!bytes || !Number.isFinite(bytes)) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DownloadsPage({ setActivePage }) {
  const { settings } = useSettings();
  const windowsIconSrc = settings?.windowsAppIconUrl ? resolveBackendUrl(settings.windowsAppIconUrl) : '';
  const mobileIconSrc = settings?.mobileAppIconUrl ? resolveBackendUrl(settings.mobileAppIconUrl) : '';
  const detectedPlatform = useMemo(() => detectPlatform(), []);
  const [releaseInfo, setReleaseInfo] = useState({
    android: { url: FALLBACK_ANDROID_URL, version: 'v1.0.6', size: '35.7 MB', found: true },
    winSetup: { url: FALLBACK_WIN_SETUP_URL, version: 'v1.0.0', size: '78.9 MB', found: true },
    winPortable: { url: FALLBACK_WIN_PORTABLE_URL, version: 'v1.0.0', size: '78.5 MB', found: true },
    releasesUrl: `https://github.com/${GITHUB_REPO}/releases`,
  });

  // Automatically pick up the newest Android APK & Windows EXE assets from GitHub Releases
  useEffect(() => {
    let mounted = true;
    fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=30`)
      .then((res) => (res.ok ? res.json() : []))
      .then((releases) => {
        if (!mounted || !Array.isArray(releases)) return;
        let androidAsset = null;
        let winSetupAsset = null;
        let winPortableAsset = null;

        for (const rel of releases) {
          const assets = Array.isArray(rel?.assets) ? rel.assets : [];
          for (const a of assets) {
            const name = String(a?.name || '').toLowerCase();
            if (!androidAsset && name.endsWith('.apk')) {
              androidAsset = {
                url: a.browser_download_url,
                version: rel.tag_name || 'latest',
                size: formatSizeMb(a.size),
                found: true,
              };
            }
            if (!winSetupAsset && name.endsWith('.exe') && name.includes('setup')) {
              winSetupAsset = {
                url: a.browser_download_url,
                version: String(rel.tag_name || 'v1.0.0').replace(/^desktop-/i, ''),
                size: formatSizeMb(a.size),
                found: true,
              };
            }
            if (!winPortableAsset && name.endsWith('.exe') && name.includes('portable')) {
              winPortableAsset = {
                url: a.browser_download_url,
                version: String(rel.tag_name || 'v1.0.0').replace(/^desktop-/i, ''),
                size: formatSizeMb(a.size),
                found: true,
              };
            }
          }
        }

        setReleaseInfo((prev) => ({
          ...prev,
          android: androidAsset || prev.android,
          winSetup: winSetupAsset || prev.winSetup,
          winPortable: winPortableAsset || prev.winPortable,
        }));
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const isAndroidRec = detectedPlatform === 'android';
  const isWindowsRec = detectedPlatform === 'windows';

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-[#0B0719]">
      {/* Obsidian-Violet Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B0719] via-[#170D36] to-[#3B148A] text-white pt-24 pb-20 px-6">
        <div className="pointer-events-none absolute -top-24 right-1/4 w-[420px] h-[420px] rounded-full bg-[#7C3AED]/25 blur-[120px]" />
        <div className="relative max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-10">
          <div className="max-w-2xl space-y-5 text-center lg:text-left">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-wider text-[#6FFBBE]">
              <Sparkles className="w-3.5 h-3.5" />
              UnarAi აპლიკაციები
            </span>
            <h1 className="font-poppins font-extrabold text-3xl sm:text-5xl leading-tight">
              ისწავლე ყველგან — ტელეფონსა და კომპიუტერზე
            </h1>
            <p className="text-white/75 text-base sm:text-lg leading-relaxed">
              აირჩიე შენი მოწყობილობა და გადმოწერე UnarAi-ს ოფიციალური აპლიკაცია: HD ვიდეო პლეერი, AI მენტორი, ტესტები, Dark Mode და სინქრონიზებული პროგრესი.
            </p>
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1 text-xs text-white/80">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 border border-white/10">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                უსაფრთხო ოფიციალური ბილდი
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/8 border border-white/10">
                <Wifi className="w-4 h-4 text-[#C084FC]" />
                ავტომატური OTA განახლებები
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <UnarFox variant="welcome" size={160} />
          </div>
        </div>
      </section>

      {/* Download Platform Cards */}
      <section className="max-w-6xl mx-auto px-6 -mt-10 pb-20 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 1. Windows Desktop Card */}
          <div
            className={`bg-white rounded-[26px] p-7 border shadow-lg flex flex-col justify-between transition-all ${
              isWindowsRec
                ? 'border-[#6C2BFF] ring-2 ring-[#6C2BFF]/20'
                : 'border-[#E4E4E7]'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="w-12 h-12 rounded-2xl bg-[#F5F2FF] text-[#6C2BFF] flex items-center justify-center overflow-hidden border border-[#E9E4FF]">
                  {windowsIconSrc ? (
                    <img
                      src={windowsIconSrc}
                      alt="Windows App Icon"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Monitor className="w-6 h-6" />
                  )}
                </div>
                {isWindowsRec && (
                  <span className="px-3 py-1 rounded-full bg-[#6C2BFF] text-white text-[11px] font-bold">
                    რეკომენდებული
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-poppins font-extrabold text-xl text-[#0B0719]">
                  Windows აპლიკაცია
                </h2>
                <p className="text-xs font-semibold text-[#52525B] mt-1">
                  Windows 10 / 11 (64-bit) • {releaseInfo.winSetup.version}
                  {releaseInfo.winSetup.size ? ` • ${releaseInfo.winSetup.size}` : ''}
                </p>
              </div>

              <p className="text-sm text-[#52525B] leading-relaxed">
                სრულფასოვანი დესკტოპ აპლიკაცია სტუდენტებისთვის, ინსტრუქტორებისა და UnarHire ინტერვიუებისთვის — სწრაფი გაშვებითა და დესკტოპ შორთქათით.
              </p>

              <ul className="space-y-2 text-xs text-[#27272A] pt-1">
                {[
                  'სრული პლატფორმა ბრაუზერის ტაბების გარეშე',
                  'ინსტალერი (Setup) ან პორტატული ვერსია (Portable)',
                  'UnarHire ხმოვანი AI ინტერვიუები და AI Study Studio',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-6 space-y-2.5">
              <a
                href={releaseInfo.winSetup.found ? releaseInfo.winSetup.url : releaseInfo.releasesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-[#6C2BFF] to-[#5218E5] hover:brightness-110 text-white font-bold text-sm shadow-md transition-all"
              >
                <Download className="w-4 h-4" />
                <span>
                  {releaseInfo.winSetup.found
                    ? 'გადმოწერე Windows Setup (.exe)'
                    : 'Windows ვერსია (Releases)'}
                </span>
              </a>

              {releaseInfo.winPortable.found && (
                <a
                  href={releaseInfo.winPortable.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4F4F6] hover:bg-[#ECECEF] text-[#0B0719] font-semibold text-xs transition-colors"
                >
                  <Laptop className="w-3.5 h-3.5 text-[#6C2BFF]" />
                  <span>
                    Portable ვერსია ინსტალაციის გარეშე
                    {releaseInfo.winPortable.size ? ` (${releaseInfo.winPortable.size})` : ''}
                  </span>
                </a>
              )}
            </div>
          </div>

          {/* 2. Android Mobile App Card */}
          <div
            className={`bg-white rounded-[26px] p-7 border shadow-lg flex flex-col justify-between transition-all ${
              isAndroidRec
                ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                : 'border-[#E4E4E7]'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center overflow-hidden border border-emerald-100">
                  {mobileIconSrc ? (
                    <img
                      src={mobileIconSrc}
                      alt="Mobile App Icon"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Smartphone className="w-6 h-6" />
                  )}
                </div>
                {isAndroidRec ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold">
                    რეკომენდებული
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                    ახალი • {releaseInfo.android.version}
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-poppins font-extrabold text-xl text-[#0B0719]">
                  Android აპლიკაცია
                </h2>
                <p className="text-xs font-semibold text-[#52525B] mt-1">
                  Android 8.0+ (APK) • {releaseInfo.android.version}
                  {releaseInfo.android.size ? ` • ${releaseInfo.android.size}` : ''}
                </p>
              </div>

              <p className="text-sm text-[#52525B] leading-relaxed">
                სწრაფი ნეითივ სტუდენტის აპი Android ტელეფონებისთვის — ისწავლე გზაში, გამოიყენე AI ახსნა ვიდეოში და დააგროვე სტრიქი ყოველდღე.
              </p>

              <ul className="space-y-2 text-xs text-[#27272A] pt-1">
                {[
                  'ვიდეო პლეერი Landscape Fullscreen-ით და „AI ახსნა“ ღილაკით',
                  'Google-ით შესვლა, Dark Mode, შეტყობინებები და ტესტები',
                  'მსუბუქი ზომა (~35 MB) და ავტომატური OTA განახლებები',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-6 space-y-2.5">
              <a
                href={releaseInfo.android.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-110 text-white font-bold text-sm shadow-md transition-all"
              >
                <Download className="w-4 h-4" />
                <span>გადმოწერე Android APK</span>
              </a>
              <p className="text-[11px] text-center text-[#71717A]">
                პირველ დაყენებაზე დაუშვი „Install unknown apps“
              </p>
            </div>
          </div>

          {/* 3. iOS / Web App Card */}
          <div className="bg-white rounded-[26px] p-7 border border-[#E4E4E7] shadow-lg flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="w-12 h-12 rounded-2xl bg-[#F4F4F6] text-[#0B0719] flex items-center justify-center">
                  <Smartphone className="w-6 h-6" />
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold">
                  მალე App Store-ზე
                </span>
              </div>

              <div>
                <h2 className="font-poppins font-extrabold text-xl text-[#0B0719]">
                  iPhone / iPad (iOS)
                </h2>
                <p className="text-xs font-semibold text-[#52525B] mt-1">
                  Safari Web App (PWA) • უფასო
                </p>
              </div>

              <p className="text-sm text-[#52525B] leading-relaxed">
                iOS აპლიკაცია App Store-ზე გამოსაქვეყნებლად მზადდება. მანამდე შეგიძლია UnarAi დაამატო iPhone-ის მთავარ ეკრანზე სრულეკრანიანი აპივით:
              </p>

              <ol className="space-y-2 text-xs text-[#27272A] pt-1 list-decimal list-inside">
                <li>გახსენი <strong>unarai.com</strong> Safari-ში</li>
                <li>დააჭირე ქვედა <strong>Share</strong> ღილაკს</li>
                <li>აირჩიე <strong>Add to Home Screen</strong></li>
              </ol>
            </div>

            <div className="pt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => setActivePage?.('courses')}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-[#0B0719] hover:bg-[#1E163A] text-white font-bold text-sm transition-colors cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>გაგრძელება ბრაუზერში</span>
              </button>
            </div>
          </div>
        </div>

        {/* Installation Quick Help */}
        <div className="mt-10 bg-white rounded-[24px] p-6 sm:p-8 border border-[#E4E4E7] grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h3 className="font-bold text-base text-[#0B0719]">
              Windows-ზე დაყენებისას თუ SmartScreen გამოჩნდა
            </h3>
            <p className="text-sm text-[#52525B] leading-relaxed">
              ახალ ციფრულ ინსტალერებზე Windows Defender-მა შეიძლება გაჩვენოს „Windows protected your PC“. დააჭირე <strong>More info</strong> → <strong>Run anyway</strong> — ფაილი სრულად უსაფრთხოა და ოფიციალური GitHub Releases-დან იწერება.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-bold text-base text-[#0B0719]">
              Android-ზე დაყენებისას თუ გაფრთხილება გამოჩნდა
            </h3>
            <p className="text-sm text-[#52525B] leading-relaxed">
              რადგან APK ფაილს პირდაპირ საიტიდან იწერ, Android ერთჯერადად გთხოვს ბრაუზერისთვის <strong>„Allow from this source“</strong> ჩართვას. დაყენების შემდეგ აპი ავტომატურად მიიღებს განახლებებს.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
