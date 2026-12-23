# Qarorlar

- **Lokal baza 2-bosqichdan boshlanadi.** Aks holda 3-5-bosqichlar kodi 6-bosqichda qayta yozilardi.
- **Menyuda faqat ishlaydigan modullar bor.** Yangi modul `web/src/app/navigation.ts` ga tayyor bo'lganda qo'shiladi.
- **Boshlang'ich fanlarning `id` si doimiy.** Ikki qurilma alohida boshlansa ham, sinxrondan keyin fanlar ikkilanmaydi.
- **`outbox` da har yozuvga bitta qator.** Ko'p tahrir navbatni shishirmaydi.
- **ESLint o'rniga oxlint.** `typescript-eslint` hali TypeScript 7 ni qo'llamaydi.
- **Binafsha tanlangan va asosiy elementlar uchun, ko'k havolalar uchun.**
- **Commissioner va Literata shriftlari** lotin va kirill yozuvini qo'llaydi va ilova bilan birga keladi.
- **Havolalar oddiy Markdown (`[Nom](/article/id)`).** Maqola nomi o'zgarsa ham havola buzilmaydi. Muharrir manzilni yashiradi.
- **Bitta `$` formula emas.** Matnda narxlar ko'p uchraydi, formula uchun `$$` ishlatiladi.
- **Qidiruv indeksi xotirada quriladi.** 2000 maqolada birinchi qidiruv taxminan 2 soniya, keyingilari 0,2 soniya.
- **`npm run preview` saytdagi xavfsizlik qoidalarini qo'llaydi** (`web/public/_headers`). Shunda qoidaga zid narsa testlarda yiqiladi, saytda emas.

## Ma'lum cheklov

`npm audit` `vite-plugin-pwa` ichidagi `glob` va `minimatch` uchun 4 ta o'rtacha ogohlantirish beradi. Ular faqat yig'ish paytida ishlaydi, ilovaga kirmaydi.
