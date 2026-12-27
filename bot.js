const TOKEN = process.env.BOT_TOKEN;
const URL_GAME = process.env.GAME_URL || process.env.RENDER_EXTERNAL_URL;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const call = (method, body) => fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
}).then(r => r.json());

async function run() {
  if (!TOKEN || !URL_GAME) return console.log('BOT: BOT_TOKEN ёки GAME_URL йўқ');
  let offset = 0, ready = false;
  while (true) {
    try {
      if (!ready) ready = (await call('deleteWebhook', {})).ok;
      const data = await call('getUpdates', { offset, timeout: 30 });
      if (!data.ok) { console.log('BOT:', data.description); await sleep(5000); continue; }
      for (const u of data.result) {
        offset = u.update_id + 1;
        if (u.message?.text?.startsWith('/start')) {
          const res = await call('sendMessage', {
            chat_id: u.message.chat.id,
            text: 'Шашка ўйинига хуш келибсиз! Бошлаш учун тугмани босинг.',
            reply_markup: { inline_keyboard: [[{ text: '♟ Ўйнаш', web_app: { url: URL_GAME } }]] }
          });
          if (!res.ok) console.log('BOT:', res.description);
        }
      }
    } catch (e) {
      console.log('BOT:', e.message);
      await sleep(5000);
    }
  }
}
run();
