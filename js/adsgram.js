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
    // Placeholder ID bo'lsa va debug=false bo'lsa, SDK ni xato bilan bezovta qilmaymiz
    if (!blockId || (blockId.includes("YOUR_BLOCK_ID") && !cfg.debug)) {
      console.warn("[AdsGram] Haqiqiy blockId kiritilmagan (js/config.js).");
      return null;
    }

    try {
      const options = {
        blockId: blockId.includes("YOUR_BLOCK_ID") ? "int-0" : blockId,
        debug: !!cfg.debug,
        debugConsole: cfg.debugConsole !== false
      };
      if (cfg.debug && cfg.debugBannerType) {
        options.debugBannerType = cfg.debugBannerType;
      }

      controller = window.Adsgram.init(options);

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

  /**
   * Agar local/offline sinov paytida AdsGram SDK yuklanmasa va debug=true bo'lsa,
   * foydalanuvchi reklama oqimini ko'rishi uchun test modal ko'rsatadi.
   */
  function showFallbackOverlay(modeLabel) {
    return new Promise((resolve) => {
      const overlay = document.getElementById("adFallbackOverlay");
      const skipBtn = document.getElementById("btnAdSkip");
      const modeText = document.getElementById("adModeLabel");
      if (!overlay || !skipBtn) {
        resolve({ done: false, fallback: true });
        return;
      }

      if (modeText) {
        modeText.textContent =
          "«" + modeLabel + "» rejimi ochilishidan oldin shu yerda haqiqiy AdsGram reklamasi chiqadi.";
      }

      let left = Math.max(1, Number(cfg.fallbackCountdownSeconds) || 3);
      skipBtn.disabled = true;
      skipBtn.textContent = "Yopish (" + left + "s)";
      overlay.classList.remove("hidden");

      const timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(timer);
          skipBtn.disabled = false;
          skipBtn.textContent = "Yopish ✕";
        } else {
          skipBtn.textContent = "Yopish (" + left + "s)";
        }
      }, 1000);

      const closeHandler = () => {
        clearInterval(timer);
        skipBtn.removeEventListener("click", closeHandler);
        overlay.classList.add("hidden");
        resolve({ done: true, fallback: true });
      };

      skipBtn.addEventListener("click", closeHandler);
    });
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
      // Agar placeholder ID bilan debug rejimda bo'lsak, darhol vizual test oynani ko'rsatamiz
      const isPlaceholder = String(cfg.blockId || "").includes("YOUR_BLOCK_ID");

      if (ctrl && !isPlaceholder) {
        await ctrl.show();
        lastShownAt = Date.now();
      } else if (cfg.debug && cfg.showFallbackInDebug) {
        await showFallbackOverlay(modeLabel);
        lastShownAt = Date.now();
      } else if (ctrl) {
        await ctrl.show();
        lastShownAt = Date.now();
      }
    } catch (err) {
      // Interstitial xatolik bo'lsa yoki banner yo'q bo'lsa ham foydalanuvchi o'yinga kiradi
      console.warn("[AdsGram] show() xatolik yoki bekor qilindi:", err);
      if (cfg.debug && cfg.showFallbackInDebug) {
        await showFallbackOverlay(modeLabel);
        lastShownAt = Date.now();
      }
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
