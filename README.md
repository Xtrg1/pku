# Personal Knowledge Universe (PKU)

Shaxsiy bilimlar ilovasi. Asosiy nusxa qurilmangizda turadi, internetsiz ham ishlaydi.

**Holati:** 2-bosqich (poydevor) tayyor. Maqola va mavzular 3-bosqichda qo'shiladi.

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
