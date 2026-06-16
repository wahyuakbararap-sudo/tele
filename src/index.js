require('dotenv').config();
const { Telegraf } = require('telegraf');
const express = require('express');

// Setup Express untuk Webhook Payment Gateway
const app = express();
app.use(express.json());

// Setup Bot Telegram
const bot = new Telegraf(process.env.BOT_TOKEN);

// --- MOCK DATABASE STOK ---
// Sebagai contoh awal, kita pakai Array. Nanti bisa diganti database asli (SQLite/MySQL).
let stockDatabase = [
    "Akun01 | Pass01 | Masa Aktif 1 Bulan",
    "Akun02 | Pass02 | Masa Aktif 1 Bulan",
    "Akun03 | Pass03 | Masa Aktif 1 Bulan",
    "Akun04 | Pass04 | Masa Aktif 1 Bulan"
];

// --- LOGIKA BOT TELEGRAM ---
// Command /start
bot.start((ctx) => {
    ctx.reply('Halo! Pilih produk yang mau diorder:', {
        reply_markup: {
            inline_keyboard: [
                [{ text: '🛒 Beli Akses Premium', callback_data: 'buy_premium' }]
            ]
        }
    });
});

// Respon saat tombol dibeli
bot.action('buy_premium', (ctx) => {
    const telegramId = ctx.from.id;
    const orderId = "ORD-" + Date.now();
    
    // NANTI DI SINI: Logika panggil API Tripay/Duitku
    // Untuk contoh, kita anggap API merespon dengan link pembayaran ini:
    const paymentUrl = "https://tripay.co.id/checkout/CONTOH_LINK";

    ctx.reply(`Detail Pesanan: Akses Premium\nOrder ID: ${orderId}\n\nSilakan lakukan pembayaran melalui link berikut:\n👉 ${paymentUrl}\n\n(Sistem akan otomatis mengirim pesanan setelah pembayaran berhasil)`);
});

// --- LOGIKA WEBHOOK (OTOMATISASI SETELAH BAYAR) ---
// Payment gateway akan nge-POST ke URL ini kalau ada user yang sukses bayar
app.post('/webhook/payment', (req, res) => {
    const data = req.body;

    // Asumsi: Payment gateway mengirimkan status "PAID" dan "customer_id" berisi ID Telegram
    // Pada realitanya, sesuaikan dengan struktur JSON dari Tripay/Duitku
    const isPaid = true; // Ganti dengan logika verifikasi signature dari gateway
    const telegramId = data.customer_id || 123456789; // Ganti dengan ID dari payload
    const qtyBeli = 2; // Contoh: User beli 2 buah

    if (isPaid) {
        let itemsToSend = [];

        // Langsung eksekusi pengambilan stok dari baris teratas
        for (let i = 0; i < qtyBeli; i++) {
            if (stockDatabase.length > 0) {
                // .shift() otomatis mengambil data index paling atas (0) dan menghapusnya dari database
                itemsToSend.push(stockDatabase.shift());
            }
        }

        // Format output disusun menurun ke bawah agar rapi saat dibaca user
        const formattedOutput = itemsToSend.join('\n');

        // Kirim barangnya ke Telegram User
        if (itemsToSend.length > 0) {
            bot.telegram.sendMessage(telegramId, `✅ **PEMBAYARAN BERHASIL**\n\nTerima kasih, ini detail produk kamu:\n\n${formattedOutput}\n\nSimpan data ini baik-baik!`, { parse_mode: 'Markdown' });
        } else {
            bot.telegram.sendMessage(telegramId, `Pembayaran berhasil, tapi stok sedang kosong. Admin akan segera memprosesnya manual.`);
        }
    }

    // Wajib merespon 200 OK agar payment gateway tau webhook sudah diterima
    res.status(200).json({ success: true });
});

// --- JALANKAN SERVER & BOT ---
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server Webhook berjalan di port ${PORT}`);
    bot.launch();
    console.log("Bot Telegram berhasil aktif!");
});

// Graceful stop (Matiin bot dengan aman kalau script di-stop)
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));