# Ziyo (Pantry)

## Kirish (login / parol)
| Rol            | Login      | Parol     |
|----------------|------------|-----------|
| **Superadmin** | `ilhom123` | `ilhom123` |
| **Admin**      | `admin`    | `ilhom123` |

- Superadmin: `index.html#/superadmin`
- Admin: `index.html#/admin`

Parollar ochiq matn ko'rinishida kodda saqlanmaydi — faqat hash (salt bilan) Pantry bulutida turadi.
Batafsil izoh: `js/data.js` faylida.

Parolni o'zgartirish: Superadmin panel → pastki "Superadmin sozlamalari".
Yangi admin qo'shish: Superadmin panel → "Adminlar".

Agar tizim hali sozlanmagan bo'lsa (`#/superadmin` ochilganda), o'zingiz yangi login/parol yaratasiz.

## Excel
Ustunlar: **maqola nomi**, **matn** (`.xlsx`, `.xls`, `.csv`; bir nechta fayl va bir nechta varaq mumkin).
- Yangi fayl eski maqolalarning **davomiga** qo'shiladi, eskilari o'chmaydi.
- Aynan bir xil (nomi va matni bir xil) maqola qayta qo'shilmaydi.
- Maqola raqami (ID) o'zgarmaydi va qayta ishlatilmaydi — havolalar buzilmaydi.
- Ma'lumot Pantry bulutida saqlanadi: hamma qurilmada ko'rinadi (~30 soniyada yangilanadi).

## Fayllar
`js/data.js` — sozlamalar (kirish ma'lumotlari izohda) · `js/store.js` — bulut ombori · `js/xlsx-lite.js` — Excel o'qish · `js/app.js` — sayt

## Cheklov
Bulut hajmi ~1.4 MB (matn siqiladi, odatda bir necha mingta maqolaga yetadi).
Sayt serversiz (statik) bo'lgani uchun `PANTRY_ID` ni biladigan odam omborga to'g'ridan-to'g'ri yozishi mumkin.
Maktab saytida bu odatda yetarli; to'liq himoya kerak bo'lsa, serverli (Vercel/Netlify funksiyalari) variantga o'tiladi.

## Yuklash
`sayt` papkasini Vercel / Netlify / GitHub Pages ga yuklang.
