/**
 * AdsGram SDK integratsiyasi (Interstitial format).
 *
 * Rasmiy hujjat: https://docs.adsgram.ai/publisher/reward-interstitial-integration
 * 3 ta rejim tugmasi ("Bot bilan", "Ikki kishi", "Do'st bilan onlayn")
 * bosilganda showModeAd(modeName) chaqiriladi va reklama tugagach/yopilgach
 * o'sha rejim ishga tushadi.
 */
window.AdsgramManager = (function () {
  const cfg = (window.APP_CONFIG && window.APP_CONFIG.adsgram) || {};
  let controller = null;
  let lastShownAt = 0;
  let showing = false;

  function initController() {
    if (controller) return controller;
    if (!window.Adsgram || typeof window.Adsgram.init !== "function") {
      return null;
    }
    const blockId = String(cfg.blockId || "").trim();
    if (!blockId || blockId.includes("YOUR_BLOCK_ID")) {
      console.warn("[AdsGram] Haqiqiy blockId kiritilmagan (js/config.js).");
      return null;
    }

    try {
      controller = window.Adsgram.init({ blockId: blockId, debug: false });

      // Standart alert o'rniga konsolga xabar (o'yinni to'xtatmaslik uchun)
      if (controller && typeof controller.addEventListener === "function") {
        controller.addEventListener("onBannerNotFound", () => {
          console.info("[AdsGram] Hozircha ko'rsatish uchun banner topilmadi.");
        });
        controller.addEventListener("onNonStopShow", () => {
          console.info("[AdsGram] Ketma-ket reklama limiti.");
        });
        controller.addEventListener("onTooLongSession", () => {
          console.info("[AdsGram] Sessiya juda uzoq davom etdi.");
        });
        controller.addEventListener("onError", (err) => {
          console.warn("[AdsGram] Xatolik:", err);
        });
      }
      return controller;
    } catch (e) {
      console.warn("[AdsGram] init xatolik:", e);
      return null;
    }
  }

  async function showModeAd(modeLabel) {
    if (showing) return;

    const cooldownMs = Math.max(0, Number(cfg.cooldownSeconds) || 0) * 1000;
    if (cooldownMs > 0 && Date.now() - lastShownAt < cooldownMs) {
      return;
    }

    showing = true;
    try {
      const ctrl = initController();
      if (ctrl) {
        await ctrl.show();
        lastShownAt = Date.now();
      }
    } catch (err) {
      // Banner bo'lmasa ham foydalanuvchi o'yinga kiradi
      console.warn("[AdsGram] show() xatolik:", err);
    } finally {
      showing = false;
    }
  }

  return {
    init: initController,
    showModeAd,
    isShowing: () => showing
  };
})();
