# Приложение для App Store (Capacitor)

Нужно: Mac с Xcode 15+, Node 18+, аккаунт Apple Developer ($99/год).

```
cd ios-app
npm install
npx cap add ios      # один раз
npm run ios          # собирает www, синхронизирует и открывает Xcode
```
В Xcode: выберите Team, Bundle ID `com.teztezjonde.app`, добавьте иконку 1024x1024 (Assets → AppIcon), Product → Archive → Distribute → App Store Connect.

## Важно для ревью Apple
- Гайдлайн 4.2: чистая обёртка сайта часто отклоняется. Опирайтесь на функции: маркет с избранным и чатом, заявки, отслеживание, push (стоит добавить @capacitor/push-notifications).
- Гайдлайн 5.1.1(v): раз есть регистрация, нужна кнопка «Удалить аккаунт» в профиле.
- Нужны: ссылка на политику конфиденциальности (https://tez-tez-jonde.com/privacy), скриншоты 6.7", тестовый аккаунт для ревьюера.
- Оплаты цифровых товаров нет, поэтому In-App Purchase не нужен.
