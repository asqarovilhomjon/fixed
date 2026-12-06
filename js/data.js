// ====== SOZLAMALAR ======
// PANTRY_ID  — getpantry.cloud dagi hisobingiz identifikatori (barcha qurilmalar uchun umumiy ombor).
// BASKET     — yangi ombor nomi. LEGACY_BASKET — eski versiya ombori (ma'lumotlar avtomatik ko'chiriladi).
//
// ========== KIRISH (LOGIN / PAROL) ==========
// Superadmin:  login = ilhom123   |   parol = ilhom123
// Admin:       login = admin      |   parol = ilhom123
//
// Bu qiymatlar bulut omborida (Pantry) saqlangan. Kod ichida ochiq matn ko'rinishida YO'Q —
// faqat sha256-hash (salt bilan) saqlanadi. Birinchi marta #/superadmin ochilganda
// tizim sozlanmagan bo'lsa, setup oynasi chiqadi.
//
// Parolni o'zgartirish: Superadmin panel → "Superadmin sozlamalari" bo'limidan.
// Admin qo'shish/o'zgartirish: Superadmin panel → "Adminlar" bo'limidan.
//
window.CONFIG = {
  PANTRY_ID: "274864d1-79d8-4a0b-8e1f-b2e28ef8e231",
  BASKET: "ziyo_v3",
  LEGACY_BASKET: "ziyo_v2",   // qo'shimcha: eski "ziyo" ham o'qiladi (store.js da)
  REFRESH_SEC: 30
};
