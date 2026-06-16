const express = require('express');
const router = express.Router();
const initDB = require('../database/db');

module.exports = (bot) => {
    router.post('/payment-callback', async (req, res) => {
        const data = req.body;
        
        // Simulasi webhook Tripay (Ganti dengan signature verification asli nantinya)
        const isPaid = true; 
        const telegramId = data.customer_id || 123456789;
        const qtyBeli = 1; // Sesuaikan dengan jumlah beli dari payload Tripay

        if (isPaid) {
            try {
                const doc = await initDB();
                // Asumsi Sheet pertama (index 0) adalah tabel "Stock"
                // Header GSheet harus persis: id | product_code | item_data | status
                const sheet = doc.sheetsByIndex[0]; 
                
                const rows = await sheet.getRows();
                
                let itemsToSend = [];
                let rowsToUpdate = [];

                // Filter dan ambil stok murni dari urutan paling atas
                for (const row of rows) {
                    if (row.get('status') === 'AVAILABLE') {
                        itemsToSend.push(row.get('item_data'));
                        row.set('status', 'SOLD');
                        rowsToUpdate.push(row);
                        
                        // Hentikan pencarian jika jumlah barang sudah sesuai dengan pesanan
                        if (itemsToSend.length === qtyBeli) break;
                    }
                }

                if (itemsToSend.length > 0) {
                    // Simpan perubahan status ke Google Sheets
                    for (const row of rowsToUpdate) {
                        await row.save();
                    }

                    // Format output disusun menurun secara vertikal agar rapi
                    const formattedOutput = itemsToSend.join('\n');

                    bot.telegram.sendMessage(
                        telegramId, 
                        `✅ **PEMBAYARAN BERHASIL**\n\nIni detail pesanan kamu:\n\n${formattedOutput}\n\nTerima kasih!`, 
                        { parse_mode: 'Markdown' }
                    );
                } else {
                    bot.telegram.sendMessage(telegramId, `Pembayaran berhasil, tapi stok sedang kosong. Admin akan cek secara manual.`);
                }

            } catch (error) {
                console.error("Gagal memproses GSheets:", error);
                bot.telegram.sendMessage(telegramId, `Terjadi kesalahan sistem saat mengambil data pesanan. Mohon hubungi admin.`);
            }
        }

        res.status(200).json({ success: true });
    });

    return router;
};