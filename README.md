# Shashka Telegram Mini App

## 1. AdsGram reklamasini ulash (`index.html`)
- `index.html` faylini oching va 178-qatordagi `YOUR_BLOCK_ID` o'rniga AdsGram kabinetingizdan olingan **Block ID** raqamini yozing:
  ```js
  const ADSGRAM_BLOCK_ID = "12345";
  ```
- Reklama faqat **Bot bilan** tugmasi bosilganda ko'rsatiladi. **Yurishni qaytarish** tugmasi reklamasiz ishlaydi.
- Yangilangan `index.html` faylini GitHub'dagi `rr3996652-maker/shashka` repositoriyasiga yuklang.

## 2. Onlayn o'yin serverini ishga tushirish (`server.js`)
- `server.js` va `package.json` fayllarini alohida GitHub repositoriyaga yuklab, **Render.com** yoki **Railway.app** orqali bepul Web Service qilib deploy qiling.
- Olingan `wss://...` manzilini `index.html` ichidagi `WS_SERVER_URL` o'zgaruvchisiga yozing.
