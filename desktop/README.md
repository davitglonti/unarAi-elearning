# UnarAi Desktop (Windows)

UnarAi-ის ოფიციალური Windows დესკტოპ აპლიკაცია Electron-ზე.

## ძირითადი შესაძლებლობები

- **იყენებს არსებულ React + Vite აპლიკაციას** (`dist/`) სრული SPA როუტინგით (clean URLs)
- **3 მუშაობის რეჟიმი:**
  - `dev` — უკავშირდება ლოკალურ Vite dev სერვერს (`http://localhost:5173`)
  - `bundled` — ჩაშენებული ლოკალური HTTP სერვერით უშვებს შეფუთულ React აპლიკაციას და `/api` + `/uploads` მოთხოვნებს პროქსირებს სერვერზე (`UNARAI_API_TARGET`, ნაგულისხმევი `https://unarai.com`)
  - `remote` — პირდაპირ ტვირთავს `https://unarai.com`-ს (Google Sign-In და მყისიერი განახლებები)
- **Windows-ის ნატიური UX:** ბრენდირებული Splash Screen, ფანჯრის ზომის/პოზიციის დამახსოვრება, System Tray, ქართული მენიუ (`Alt`), კონტექსტური მენიუ, `unarai://` deep link-ები და ოფლაინ ეკრანი
- **უსაფრთხოება:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, OAuth/გადახდის popup-ების კონტროლი

## გაშვება (Development)

1. მთავარ საქაღალდეში გაუშვით Vite dev სერვერი:
   ```powershell
   npm run dev
   ```
2. მეორე ტერმინალში გაუშვით Electron:
   ```powershell
   cd desktop
   npm run dev
   ```
   *(ან მთავარი საქაღალდიდან: `npm run desktop:dev`)*

## Windows `.exe` ინსტალერის აწყობა

```powershell
cd desktop
npm run build:win
```

ბილდი ავტომატურად:
1. აგენერირებს Windows `.ico` აიქონს `public/assets/unarai-app-icon.png`-დან
2. აწყობს React + Vite ფრონტენდს (`npm run build`) და აკოპირებს `desktop/web-dist/`-ში
3. ქმნის `desktop/release/` საქაღალდეში:
   - **NSIS ინსტალერს:** `UnarAi-1.0.0-x64-nsis.exe`
   - **Portable ვერსიას:** `UnarAi-Portable-1.0.0.exe`

მხოლოდ unpacked საქაღალდის სწრაფი აწყობა (ტესტირებისთვის):
```powershell
cd desktop
npm run build:win:dir
```

## კონფიგურაცია (`.env`)

დააკოპირეთ `.env.example` → `.env` საჭიროების შემთხვევაში:
- `UNARAI_APP_MODE` — `bundled` | `remote` | `dev`
- `UNARAI_APP_URL` — `https://unarai.com`
- `UNARAI_API_TARGET` — `https://unarai.com` (ან `http://localhost:5000` ლოკალური ბექენდისთვის)
- `UNARAI_DEV_URL` — `http://localhost:5173`
