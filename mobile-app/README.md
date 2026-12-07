# Мобильное приложение (Expo) — открыть на iPhone через QR

1. На компьютере (Windows/Mac) установите Node.js: https://nodejs.org (LTS).
2. На iPhone установите бесплатное приложение **Expo Go** из App Store.
3. В терминале:
   ```
   cd mobile-app
   npm install
   npx expo start
   ```
   (если iPhone и компьютер в разных сетях: `npx expo start --tunnel`)
4. В терминале появится QR-код. Откройте на iPhone **Камеру**, наведите на QR, нажмите «Открыть в Expo Go» — приложение запустится.

Если Expo Go пишет про несовпадение версий SDK: `npx expo install --fix`.

Приложение открывает сайт https://tez-tez-jonde.com/ внутри нативной оболочки, поэтому все обновления сайта видны сразу, без переустановки.
Для App Store потом: `npx eas build -p ios` (нужен аккаунт Apple Developer).
