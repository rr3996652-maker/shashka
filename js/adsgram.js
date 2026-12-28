/**
 * AdsGram SDK integratsiyasi (Interstitial + Rewarded formatlar).
 *
 * Rasmiy hujjat: https://docs.adsgram.ai/publisher/reward-interstitial-integration
 * - 3 ta rejim tugmasi ("Bot bilan", "Ikki kishi", "Do'st bilan onlayn"):
 *   Interstitial reklama (blockId: "int-...") -> showModeAd()
 * - "Yurishni qaytarish" (Undo) tugmasi:
 *   Rewarded reklama (rewardBlockId: faqat raqamlar, "int-" siz) -> showRewardedAd()
 */
window.AdsgramManager = (function () {
  const cfg = (window.APP_CONFIG && window.APP_CONFIG.adsgram) || {};
  let interstitialController = null;
  let rewardController = null;
  let lastShownAt = 0;
  let showing = false;
  let lastRewardEvent = null;

  function isDebugMode() {
    return Boolean(cfg.debug);
  }

  function isTelegramEnvironment() {
    const tg = window.Telegram && window.Telegram.WebApp;
    const hashOrSearch = (window.location && ((window.location.hash || "") + (window.location.search || ""))) || "";
    return Boolean(
      (tg && tg.initData && tg.initData.length > 0) ||
        /tgWebApp(Data|Platform|Version)=/.test(hashOrSearch)
    );
  }

  function initInterstitial() {
    if (interstitialController) return interstitialController;
    if (!window.Adsgram || typeof window.Adsgram.init !== "function") {
      return null;
    }
    if (!isTelegramEnvironment() && !isDebugMode()) {
      console.info("[AdsGram][Interstitial] Telegram muhiti aniqlanmadi (brauzerda reklama o'tkazib yuboriladi).");
      return null;
    }
    const blockId = String(cfg.blockId || "").trim();
    if (!blockId || blockId.includes("YOUR_BLOCK_ID")) {
      console.warn("[AdsGram] Haqiqiy Interstitial blockId kiritilmagan (js/config.js).");
      return null;
    }

    try {
      const opts = { blockId: blockId, debug: isDebugMode() };
      if (opts.debug) {
        opts.debugConsole = Boolean(cfg.debugConsole);
        opts.debugBannerType = cfg.debugBannerType || "FullscreenMedia";
      }
      interstitialController = window.Adsgram.init(opts);

      // Standart alert o'rniga konsolga xabar (o'yinni to'xtatmaslik uchun)
      if (interstitialController && typeof interstitialController.addEventListener === "function") {
        interstitialController.addEventListener("onBannerNotFound", () => {
          console.info("[AdsGram][Interstitial] Hozircha ko'rsatish uchun banner topilmadi.");
        });
        interstitialController.addEventListener("onNonStopShow", () => {
          console.info("[AdsGram][Interstitial] Ketma-ket reklama limiti.");
        });
        interstitialController.addEventListener("onTooLongSession", () => {
          console.info("[AdsGram][Interstitial] Sessiya juda uzoq davom etdi.");
        });
        interstitialController.addEventListener("onError", (err) => {
          console.warn("[AdsGram][Interstitial] Xatolik:", err);
        });
      }
      return interstitialController;
    } catch (e) {
      console.warn("[AdsGram][Interstitial] init xatolik:", e);
      return null;
    }
  }

  function initRewarded() {
    if (rewardController) return { controller: rewardController, reason: null };
    if (!window.Adsgram || typeof window.Adsgram.init !== "function") {
      console.warn("[AdsGram][Rewarded] SDK yuklanmagan.");
      return { controller: null, reason: "sdk_missing" };
    }
    if (!isTelegramEnvironment() && !isDebugMode()) {
      console.info("[AdsGram][Rewarded] Telegram muhiti aniqlanmadi.");
      return { controller: null, reason: "not_telegram" };
    }
    const rewardBlockId = String(cfg.rewardBlockId || "").trim();
    if (!rewardBlockId || rewardBlockId.includes("YOUR_BLOCK_ID")) {
      console.warn("[AdsGram][Rewarded] rewardBlockId kiritilmagan (js/config.js).");
      return { controller: null, reason: "missing_block_id" };
    }
    if (!/^\d+$/.test(rewardBlockId)) {
      console.warn(
        "[AdsGram][Rewarded] Noto'g'ri rewardBlockId! Reward blok faqat raqamlardan iborat bo'lishi kerak (masalan '12345', 'int-' siz)."
      );
      return { controller: null, reason: "invalid_block_id" };
    }

    try {
      const opts = { blockId: rewardBlockId, debug: isDebugMode() };
      if (opts.debug) {
        opts.debugConsole = Boolean(cfg.debugConsole);
        opts.debugBannerType = "RewardedVideo";
      }
      rewardController = window.Adsgram.init(opts);

      // Standart alert o'rniga konsol + holatni saqlash
      if (rewardController && typeof rewardController.addEventListener === "function") {
        rewardController.addEventListener("onBannerNotFound", () => {
          lastRewardEvent = "banner_not_found";
          console.info("[AdsGram][Rewarded] Hozircha reklama topilmadi.");
        });
        rewardController.addEventListener("onNonStopShow", () => {
          lastRewardEvent = "non_stop";
          console.info("[AdsGram][Rewarded] Ketma-ket reklama limiti.");
        });
        rewardController.addEventListener("onTooLongSession", () => {
          lastRewardEvent = "too_long_session";
          console.info("[AdsGram][Rewarded] Sessiya juda uzoq davom etdi.");
        });
        rewardController.addEventListener("onError", (err) => {
          lastRewardEvent = "error";
          console.warn("[AdsGram][Rewarded] Xatolik:", err);
        });
      }
      return { controller: rewardController, reason: null };
    } catch (e) {
      console.warn("[AdsGram][Rewarded] init xatolik:", e);
      return { controller: null, reason: "error", error: e };
    }
  }

  function initAll() {
    initInterstitial();
    const rewardBlockId = String(cfg.rewardBlockId || "").trim();
    if (rewardBlockId && /^\d+$/.test(rewardBlockId)) {
      initRewarded();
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
      const ctrl = initInterstitial();
      if (ctrl) {
        await ctrl.show();
        lastShownAt = Date.now();
      }
    } catch (err) {
      // Banner bo'lmasa ham foydalanuvchi o'yinga kiradi
      console.warn("[AdsGram][Interstitial] show() xatolik:", err);
    } finally {
      showing = false;
    }
  }

  /**
   * Rewarded reklama ko'rsatadi.
   * Faqat foydalanuvchi reklamani oxirigacha ko'rganda { rewarded: true } qaytaradi.
   */
  async function showRewardedAd() {
    if (showing) {
      return { rewarded: false, reason: "busy" };
    }

    const initRes = initRewarded();
    if (!initRes.controller) {
      return { rewarded: false, reason: initRes.reason || "error", error: initRes.error };
    }

    showing = true;
    lastRewardEvent = null;
    try {
      const result = await initRes.controller.show();
      if (result && result.done === true && !result.error) {
        return { rewarded: true, reason: "completed", result };
      }
      return { rewarded: false, reason: "skipped", result };
    } catch (err) {
      console.warn("[AdsGram][Rewarded] show() xatolik:", err);
      const reason = lastRewardEvent || (err && err.done === false && !err.error ? "skipped" : "error");
      return { rewarded: false, reason, error: err };
    } finally {
      showing = false;
    }
  }

  return {
    init: initAll,
    showModeAd,
    showRewardedAd,
    isTelegramEnvironment,
    isShowing: () => showing
  };
})();
