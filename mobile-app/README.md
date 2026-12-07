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

## Сборка для телефона и магазинов (EAS)
Нужен бесплатный аккаунт на https://expo.dev.
```
npm install -g eas-cli
eas login
eas build:configure                      # один раз
eas build -p android --profile preview   # APK: ссылка на скачивание, ставится прямо на Android
eas build -p android --profile production  # AAB для Google Play ($25 разово)
eas build -p ios --profile production      # для App Store (Apple Developer, $99/год)
eas submit -p ios      # / -p android — отправка в магазин
```
Приложение открывает https://tez-tez-jonde.com/app внутри оболочки.
