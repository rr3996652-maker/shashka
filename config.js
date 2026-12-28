/**
 * Asosiy sozlamalar fayli (Shashka Telegram Mini App)
 *
 * AdsGram'ga ulash uchun:
 * 1. https://partner.adsgram.ai saytida ro'yxatdan o'ting.
 * 2. Platforma yarating va Telegram bot / Mini App havolasini qo'shing.
 * 3. "Interstitial" formatida reklama blok yarating (ID si "int-12345" ko'rinishida bo'ladi).
 * 4. "Yurishni qaytarish" (Undo) uchun alohida "Reward" formatida reklama blok yarating
 *    (ID si FAQAT RAQAMLARDAN iborat bo'ladi, masalan "12345", "int-" prefiksisiz!).
 * 5. Quyidagi blockId va rewardBlockId ga o'z ID laringizni yozing va debug ni false qiling.
 */
window.APP_CONFIG = {
  adsgram: {
    // O'zingizning AdsGram Interstitial block ID ingiz (rejim tugmalari uchun):
    blockId: "int-68624",
    // O'zingizning AdsGram Rewarded block ID ingiz ("Yurishni qaytarish" tugmasi uchun):
    // DIQQAT: Reward blok ID si faqat raqamlar bo'ladi ("int-" SIZ!), masalan: "68901"
    rewardBlockId: "",
    // Test rejim: true bo'lsa test reklama chiqadi.
    // Haqiqiy reklama va daromad uchun production'da FALSE qiling!
    debug: false,
    debugConsole: false,
    // Test rejimda banner turi: "FullscreenMedia" (Interstitial)
    debugBannerType: "FullscreenMedia",
    // Bir xil Interstitial reklama ketma-ket juda ko'p chiqmasligi uchun minimal kutish (soniya).
    // 0 qilsangiz, 3 ta tugmaning har bosishida reklama so'raladi.
    cooldownSeconds: 0,
    // Rewarded reklama topilmasa (no fill / xato) ham yurishni qaytarishga ruxsat berishmi?
    // false = faqat reklama oxirigacha ko'rilganda yurish qaytadi (tavsiya etiladi)
    // true = reklama topilmasa/xato bo'lsa ham yurish qaytadi
    allowUndoWhenAdUnavailable: false,
    // SDK yuklanmay qolganda (masalan oddiy brauzerda offline sinov paytida)
    // debug=true bo'lsa chiroyli test reklama oynasini ko'rsatish:
    showFallbackInDebug: false,
    fallbackCountdownSeconds: 3
  },

  telegram: {
    // Do'stga onlayn taklif havolasi uchun bot username (@ belgisisiz)
    botUsername: "mening_shashka_bot",
    // BotFather'dagi Mini App qisqa nomi (Direct Link uchun: t.me/bot/short_name)
    appShortName: "app"
  },

  online: {
    // Onlayn WebSocket server manzili.
    // Bo'sh qoldirilsa, avtomatik ravishda joriy domen (ws:// yoki wss://) ishlatiladi.
    // Agar frontend va backend alohida joylashgan bo'lsa, masalan:
    // wsUrl: "wss://shashka-server.onrender.com"
    wsUrl: "wss://shashka-xes5.onrender.com"
  }
};
