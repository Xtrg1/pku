# Arxitektura (hozirgi holat)

To'liq reja taklif hujjatida. Bu yerda faqat kodda bor narsa yoziladi.

- `web/src/app` qobiq, navigatsiya, xato ekranlari, yangilanish xabari.
- `web/src/ui` umumiy komponentlar. Ranglar va shriftlar `web/src/styles.css` da.
- `web/src/data` ma'lumot qatlami. Sahifalar bazaga faqat `data/repos` orqali yozadi.
- `web/src/features` modullar, har biri o'z papkasida.
- `web/src/strings` interfeys matnlari.

## Lokal baza (2-versiya)

| Jadval | Vazifasi |
|---|---|
| `topics` | Mavzular. `parentId` bo'sh bo'lsa, bu fan |
| `articles` | Maqolalar. `linkIds` matndan hisoblanadi va teskari havolalarni beradi |
| `tags`, `taggings` | Teglar va ularning maqolalarga bog'lanishi |
| `revisions` | Maqolaning oldingi matnlari |
| `outbox` | Bulutga hali yuborilmagan yozuvlar, har yozuvga bitta qator |
| `settings` | Shu qurilma sozlamalari, sinxronlanmaydi |

Yozuv va uning `outbox` belgisi bitta tranzaksiyada saqlanadi. Chiqarilgan baza versiyasi o'zgartirilmaydi, yangi versiya qo'shiladi.

## Maqola matni qanday saqlanadi

1. `data/article-draft.ts` yozilayotgan matnni ushlab turadi va pauzadan 0,5 soniya keyin saqlaydi. Sahifadan chiqishda ham saqlaydi.
2. `articles.saveText` matnni faqat u asos olgan matn ustiga yozadi. Boshqa oyna o'sha maydonni o'zgartirgan bo'lsa, xato qaytadi va foydalanuvchi tanlaydi. Tanlanmagan matn tarixga tushadi.
3. Tahrir boshlanishidan oldin eski matn tarixga yoziladi, ko'pi bilan 10 daqiqada bir marta.

## Zaxira nusxa

ZIP ichida hamma jadval JSON ko'rinishida va har maqolaning o'qiladigan Markdown nusxasi bor. Tiklashda fayl to'liq tekshiriladi, keyin bitta tranzaksiyada qo'shiladi: yangiroq yozuv qoladi, yutqazgan maqola matni tarixga tushadi. Hech narsa o'chirilmaydi.

## Xavfsizlik

Maqola ichidagi HTML ishlamaydi, matn sifatida ko'rinadi. Internetdagi rasmlar yuklanmaydi, havola bo'lib turadi.
