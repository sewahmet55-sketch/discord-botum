const express = require('express');
const { 
    Client, 
    GatewayIntentBits, 
    PermissionsBitField, 
    EmbedBuilder 
} = require('discord.js');

// --- 7/24 AKTİFLİK İÇİN WEB SUNUCUSU ---
const app = express();
const port = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.send('Bot 7/24 Aktif ve Göreve Hazır!');
});

app.listen(port, () => {
    console.log(`Web sunucusu ${port} portunda çalışıyor.`);
});

// --- DİSCORD BOT AYARLARI ---
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

const PREFIX = '!'; // Komut ön eki
// Render'a yüklerken token'ı gizli tutmak için process.env.TOKEN kullanıyoruz.
// Kendi bilgisayarınızda test ederken 'TOKENINIZ' kısmına yapıştırabilirsiniz.
const TOKEN = process.env.TOKEN || 'BURAYA_BOT_TOKENINIZI_YAZIN';

client.once('ready', () => {
    console.log(`${client.user.tag} başarıyla giriş yaptı!`);
    client.user.setActivity('!yardım | Sunucuyu Koruyor');
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild || !message.content.startsWith(PREFIX)) return;

    const args = message.content.slice(PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    // 1. ÜYE ATMA: !at @kullanıcı sebep
    if (command === 'at') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) {
            return message.reply('❌ Bu komutu kullanmak için **Üyeleri At** yetkisine sahip olmalısınız.');
        }
        const member = message.mentions.members.first();
        if (!member) return message.reply('⚠️ Lütfen atılacak kullanıcıyı etiketleyin.');
        if (!member.kickable) return message.reply('❌ Bu kullanıcıyı atamıyorum (yetkisi benden yüksek olabilir).');

        const reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';
        await member.kick(reason);
        message.channel.send(`✅ **${member.user.tag}** sunucudan atıldı. | Sebep: *${reason}*`);
    }

    // 2. ÜYE YASAKLAMA: !engelle @kullanıcı sebep
    else if (command === 'engelle' || command === 'ban') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return message.reply('❌ Bu komutu kullanmak için **Üyeleri Yasakla** yetkisine sahip olmalısınız.');
        }
        const member = message.mentions.members.first();
        if (!member) return message.reply('⚠️ Lütfen yasaklanacak kullanıcıyı etiketleyin.');
        if (!member.bannable) return message.reply('❌ Bu kullanıcıyı yasaklayamıyorum.');

        const reason = args.slice(1).join(' ') || 'Sebep belirtilmedi';
        await member.ban({ reason });
        message.channel.send(`🔨 **${member.user.tag}** sunucudan kalıcı olarak yasaklandı. | Sebep: *${reason}*`);
    }

    // 3. YASAK KALDIRMA: !engelkaldir KULLANICI_ID
    else if (command === 'engelkaldir' || command === 'unban') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return message.reply('❌ Yetkiniz yetersiz.');
        }
        const userId = args[0];
        if (!userId) return message.reply('⚠️ Lütfen yasağı kaldırılacak kişinin ID numarasını yazın.');

        try {
            await message.guild.members.unban(userId);
            message.channel.send(`✅ **${userId}** ID'li kullanıcının yasağı kaldırıldı.`);
        } catch {
            message.reply('❌ Kullanıcı bulunamadı veya zaten yasaklı değil.');
        }
    }

    // 4. ZAMAN AŞIMI (SUSTURMA): !zamanaşımı @kullanıcı dakika sebep
    else if (command === 'zamanaşımı' || command === 'sustur') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
            return message.reply('❌ Bu komutu kullanmak için **Üyelere Zaman Aşımı Uygula** yetkiniz olmalı.');
        }
        const member = message.mentions.members.first();
        const minutes = parseInt(args[1]);
        if (!member || isNaN(minutes)) {
            return message.reply('⚠️ Doğru kullanım: `!zamanaşımı @kullanıcı <dakika> [sebep]`');
        }
        if (!member.moderatable) return message.reply('❌ Bu kullanıcıya zaman aşımı uygulayamıyorum.');

        const reason = args.slice(2).join(' ') || 'Sebep belirtilmedi';
        await member.timeout(minutes * 60 * 1000, reason);
        message.channel.send(`⏳ **${member.user.tag}** kullanıcısına **${minutes} dakika** zaman aşımı uygulandı.`);
    }

    // 5. ZAMAN AŞIMI KALDIRMA: !susturmakaldir @kullanıcı
    else if (command === 'susturmakaldir') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
            return message.reply('❌ Yetkiniz yetersiz.');
        }
        const member = message.mentions.members.first();
        if (!member) return message.reply('⚠️ Lütfen bir kullanıcı etiketleyin.');

        await member.timeout(null);
        message.channel.send(`🔊 **${member.user.tag}** kullanıcısının susturması kaldırıldı.`);
    }

    // 6. ROL VERME: !rolver @kullanıcı @rol
    else if (command === 'rolver') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
            return message.reply('❌ **Rolleri Yönet** yetkiniz yok.');
        }
        const member = message.mentions.members.first();
        const role = message.mentions.roles.first();
        if (!member || !role) return message.reply('⚠️ Doğru kullanım: `!rolver @kullanıcı @rol`');

        try {
            await member.roles.add(role);
            message.channel.send(`✅ **${member.user.tag}** kullanıcısına **${role.name}** rolü verildi.`);
        } catch {
            message.reply('❌ Rol verilemedi. Sunucu ayarlarından botun rolünü verilecek rolün üstüne taşıyın.');
        }
    }

    // 7. ROL ALMA: !rolal @kullanıcı @rol
    else if (command === 'rolal') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
            return message.reply('❌ **Rolleri Yönet** yetkiniz yok.');
        }
        const member = message.mentions.members.first();
        const role = message.mentions.roles.first();
        if (!member || !role) return message.reply('⚠️ Doğru kullanım: `!rolal @kullanıcı @rol`');

        try {
            await member.roles.remove(role);
            message.channel.send(`✅ **${member.user.tag}** kullanıcısından **${role.name}** rolü alındı.`);
        } catch {
            message.reply('❌ Rol alınamadı. Botun rol sırasını kontrol edin.');
        }
    }

    // 8. TOPLU MESAJ SİLME: !sil 25
    else if (command === 'sil' || command === 'temizle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
            return message.reply('❌ **Mesajları Yönet** yetkiniz yok.');
        }
        const amount = parseInt(args[0]);
        if (isNaN(amount) || amount < 1 || amount > 100) {
            return message.reply('⚠️ 1 ile 100 arasında bir sayı girmelisiniz.');
        }

        await message.channel.bulkDelete(amount, true);
        const msg = await message.channel.send(`🧹 **${amount}** adet mesaj temizlendi.`);
        setTimeout(() => msg.delete().catch(() => {}), 3000);
    }

    // 9. KANAL KİLİTLEME / AÇMA: !kilitle ve !kilitaç
    else if (command === 'kilitle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false });
        message.channel.send('🔒 Kanal mesaj gönderimine kapatıldı.');
    }
    else if (command === 'kilitaç') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: true });
        message.channel.send('🔓 Kanal tekrar mesaj gönderimine açıldı.');
    }

    // 10. YAVAŞ MOD: !yavaşmod 5
    else if (command === 'yavaşmod') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const seconds = parseInt(args[0]);
        if (isNaN(seconds) || seconds < 0) return message.reply('⚠️ Geçerli bir saniye girin (Kapatmak için 0).');

        await message.channel.setRateLimitPerUser(seconds);
        message.channel.send(`⏱️ Kanal yavaş modu **${seconds} saniye** olarak ayarlandı.`);
    }

    // 11. YARDIM MENÜSÜ: !yardım
    else if (command === 'yardım') {
        const helpEmbed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle('🛡️ Moderasyon Botu Komut Listesi')
            .setDescription('Sunucu yönetimi için kullanabileceğiniz tüm komutlar:')
            .addFields(
                { name: '👤 Üye İşlemleri', value: '`!at @üye [sebep]`\n`!engelle @üye [sebep]`\n`!engelkaldir <ID>`\n`!zamanaşımı @üye <dk>`\n`!susturmakaldir @üye`' },
                { name: '🎭 Rol İşlemleri', value: '`!rolver @üye @rol`\n`!rolal @üye @rol`' },
                { name: '💬 Kanal İşlemleri', value: '`!sil <1-100>`\n`!kilitle` / `!kilitaç`\n`!yavaşmod <saniye>`' }
            )
            .setFooter({ text: '7/24 Aktif Moderasyon Sistemi' });
        message.channel.send({ embeds: [helpEmbed] });
    }
});

client.login('MTU4MjgyNDI0MzU5NzU0OTY4OQ.G2wOda.v_XvNaJa0utIQkbBhos_e4NXWZVYaMwyA_ofwQ');


