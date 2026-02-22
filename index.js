const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { createClient } = require('@supabase/supabase-js');
const express = require('express');
const cron = require('node-cron');

// --- إعدادات السيرفر والداتا بيز ---
const app = express();
const port = process.env.PORT || 3000;
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
    }
});

const MY_NUMBER = '201279655223@c.us';

// دالة لجلب البيانات من Supabase
async function getDB() {
    const { data } = await supabase.from('bot_config').select('*').single();
    return data;
}

client.on('qr', qr => qrcode.generate(qr, { small: true }));

client.on('ready', () => console.log('✅ البوت شغال على السيرفر!'));

client.on('message_create', async (msg) => {
    const body = msg.body;
    const sender = msg.from;
    const config = await getDB();

    // 1. ربط الجروب
    if (sender.endsWith('@g.us') && body === 'ربط') {
        await supabase.from('bot_config').update({ group_id: sender }).eq('id', 1);
        await msg.reply('✅ تم ربط الجروب وحفظه في Supabase');
        return;
    }

    // 2. أوامر الإدارة
    if (sender === MY_NUMBER) {
        if (body.startsWith('تعديل 21:')) {
            const newPrice = body.split(':')[1].trim();
            let newPrices = config.prices;
            newPrices['21'] = newPrice;
            await supabase.from('bot_config').update({ prices: newPrices }).eq('id', 1);
            await msg.reply('✅ تم التعديل في الداتا بيز');
        }

        if (body === 'نشر') {
            if (config.group_id) {
                const report = `📌 *اسعار الذهب الأن*\n\n💍 عيار 21: ${config.prices['21']}ج`;
                await client.sendMessage(config.group_id, report);
                await msg.reply('🚀 تم النشر');
            }
        }
    }

    // 3. الرد البشري (Typing)
    if (!msg.fromMe && (body === '1' || body.includes('سعر'))) {
        const chat = await msg.getChat();
        await chat.sendStateTyping(); 
        setTimeout(async () => {
            const report = `📌 *اسعار الذهب الأن*\n\n💍 عيار 21: ${config.prices['21']}ج`;
            await msg.reply(report);
        }, 3000);
    }
});

// تنشيط السيرفر
app.get('/', (req, res) => res.send('Bot is Alive!'));
app.listen(port, () => console.log('Server Active'));

client.initialize();
