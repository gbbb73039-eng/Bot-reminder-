const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const express = require('express');
const fs = require('fs');

const app = express();
app.get('/', (req, res) => res.send('Bot Aktif!'));
app.listen(8000, () => console.log('Server jalan'));

let reminders = [];
if (fs.existsSync('reminders.json')) {
  reminders = JSON.parse(fs.readFileSync('reminders.json'));
}
function save() {
  fs.writeFileSync('reminders.json', JSON.stringify(reminders));
}

const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] }
});

client.on('qr', qr => {
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('Bot udah siap!');
  check();
});

async function check() {
  const now = Date.now();
  for (let i = reminders.length - 1; i >= 0; i--) {
    if (reminders[i].waktu <= now) {
      try {
        const chat = await client.getChatById(reminders[i].chatId);
        await chat.sendMessage(`⏰ REMINDER!\n\n${reminders[i].pesan}`);
        reminders.splice(i, 1);
      } catch (e) {}
    }
  }
  save();
}
setInterval(check, 30000);

client.on('message', async msg => {
  const body = msg.body;
  const lower = body.toLowerCase();

  if (lower.startsWith('#reminder')) {
    const match = body.match(/\((\d+)\s*(hari|jam|menit|detik)\)/i);
    if (!match) return msg.reply('Contoh: #reminder tugas MTK (6hari)');
    
    const angka = parseInt(match[1]);
    const satuan = match[2].toLowerCase();
    const pesan = body.replace(/#reminder/i, '').replace(match[0], '').trim();

    let ms = 0;
    if (satuan.includes('hari')) ms = angka * 24 * 60 * 60 * 1000;
    if (satuan.includes('jam')) ms = angka * 60 * 60 * 1000;
    if (satuan.includes('menit')) ms = angka * 60 * 1000;
    if (satuan.includes('detik')) ms = angka * 1000;

    const chat = await msg.getChat();
    reminders.push({
      chatId: chat.id._serialized,
      pesan: pesan,
      waktu: Date.now() + ms
    });
    save();
    return msg.reply(`✅ Oke! Reminder "${pesan}" akan dikirim lagi dalam ${angka} ${satuan}`);
  }

  if (lower.trim() === '#listreminder') {
    if (reminders.length === 0) return msg.reply('Ga ada reminder aktif.');
    let teks = '📋 LIST REMINDER:\n\n';
    reminders.forEach((r, i) => {
      teks += `${i+1}. ${r.pesan}\n`;
    });
    return msg.reply(teks);
  }
});

client.initialize();
