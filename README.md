# Personal Knowledge Universe (PKU)

Shaxsiy bilimlar ilovasi. Asosiy nusxa qurilmangizda turadi, internetsiz ham ishlaydi.

**Holati:** 3-bosqich (bilim yadrosi) tayyor: mavzular, maqolalar, qidiruv, versiyalar tarixi, savat va zaxira nusxa.

> Yozuvlar faqat shu brauzerda va shu manzilda turadi. Boshqa brauzer yoki boshqa manzil ularni ko'rmaydi. Settings sahifasidan zaxira nusxani muntazam yuklab oling.

**Doimiy manzil:** https://pku-2hj.pages.dev (`main` ga tushgan har o'zgarish Cloudflare Pages orqali o'zi chiqadi)

## Ishga tushirish

Node.js 22 yoki yangiroq kerak.

```
cd web
npm install
npm run build
npm run preview
```

Keyin http://localhost:4173 ochiladi. Kod yozayotganda `npm run dev` qulayroq, lekin internetsiz ochilish faqat `build` va `preview` bilan ishlaydi.

## Tekshirish

| Buyruq | Nima qiladi |
|---|---|
| `npm run lint` | Kod qoidalari |
| `npm run typecheck` | TypeScript tiplari |
| `npm test` | Ma'lumot qatlami testlari |
| `npm run build && npm run e2e` | Haqiqiy brauzerda sinov (avval `npx playwright install chromium`) |

## Hujjatlar

- [Arxitektura](docs/architecture.md)
- [Qarorlar](docs/decisions.md)
- [O'zgarishlar](CHANGELOG.md)
