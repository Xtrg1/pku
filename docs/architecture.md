# Arxitektura (hozirgi holat)

To'liq reja taklif hujjatida. Bu yerda faqat kodda bor narsa yoziladi.

- `web/src/app` qobiq, navigatsiya, xato ekranlari, yangilanish xabari.
- `web/src/ui` umumiy komponentlar. Ranglar va shriftlar `web/src/styles.css` da.
- `web/src/data` ma'lumot qatlami. Sahifalar bazaga faqat `data/repos` orqali yozadi.
- `web/src/features` modullar, har biri o'z papkasida.
- `web/src/strings` interfeys matnlari.

## Lokal baza (1-versiya)

| Jadval | Vazifasi |
|---|---|
| `topics` | Mavzular. `parentId` bo'sh bo'lsa, bu fan |
| `outbox` | Bulutga hali yuborilmagan yozuvlar, har yozuvga bitta qator |
| `settings` | Shu qurilma sozlamalari, sinxronlanmaydi |

Yozuv va uning `outbox` belgisi bitta tranzaksiyada saqlanadi. Chiqarilgan baza versiyasi o'zgartirilmaydi, yangi versiya qo'shiladi.
