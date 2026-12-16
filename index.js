const AYARLAR = {
    kayitKanalID: '1582834787977265366',
    genelSohbetID: '1578089378411188412',
    kayitsizRolID: '1582836798210572348',
    uyeRolID: '1578089377282662490',
    sunucuTagi: 'TROY',
    durumMetni: 'discord.gg/troy',
    reklamEngel: true,
    kufurEngel: true
};


const express = require('express');
const { 
    Client, 
    GatewayIntentBits, 
    PermissionsBitField, 
    EmbedBuilder 
} = require('discord.js');

const app = express();
const port = process.env.PORT || 3000;
app.get('/', (req, res) => res.send('Bot 7/24 Aktif ve Göreve Hazır!'));
app.listen(port, () => console.log(`Web sunucusu ${port} portunda çalışıyor.`));

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates
    ]
});

const PREFIX = '!';
const TOKEN = process.env.TOKEN;

const AYARLAR = {
    kayitKanalID: 'KAYIT_KANAL_ID',
    genelSohbetID: 'GENEL_SOHBET_ID',
    kayitsizRolID: 'KAYITSIZ_ROL_ID',
    uyeRolID: 'UYE_ROL_ID',
    sunucuTagi: 'TAGINIZ',
    durumMetni: 'discord.gg/sunucunuz',
    reklamEngel: true,
    kufurEngel: true
};

const YASAKLI_KELIMELER = ['küfür1', 'küfür2'];
const mesajVerisi = new Map();
const sesVerisi = new Map();
const sesGirisZamani = new Map();

client.once('ready', () => {
    console.log(`${client.user.tag} başarıyla giriş yaptı!`);
    client.user.setActivity('!kayıt | !yardım');

    setInterval(() => {
        const sohbet = client.channels.cache.get(AYARLAR.genelSohbetID);
        if (sohbet) {
            const hatirlatma = new EmbedBuilder()
                .setColor('#f1c40f')
                .setTitle('📌 Küçük Bir Hatırlatma!')
                .setDescription(`Sunucumuza destek olmak için isminize **${AYARLAR.sunucuTagi}** tagımızı almayı, profil durumunuza **${AYARLAR.durumMetni}** yazmayı ve sunucu **Guild** rozetimizi kullanmayı unutmayın!`);
            sohbet.send({ embeds: [hatirlatma] }).catch(() => {});
        }
    }, 45 * 60 * 1000);
});

client.on('guildMemberAdd', async (member) => {
    const kayitsizRol = member.guild.roles.cache.get(AYARLAR.kayitsizRolID);
    if (kayitsizRol) await member.roles.add(kayitsizRol).catch(() => {});

    const kayitKanal = member.guild.channels.cache.get(AYARLAR.kayitKanalID);
    if (kayitKanal) {
        kayitKanal.send(`👋 Hoş geldin ${member}! Sunucudaki kanalları görebilmek için lütfen buraya sadece **\`!kayıt\`** yaz.`);
    }
});

client.on('voiceStateUpdate', (oldState, newState) => {
    const userId = newState.id;
    if (newState.member?.user.bot) return;

    if (!oldState.channelId && newState.channelId) {
        sesGirisZamani.set(userId, Date.now());
    } else if (oldState.channelId && !newState.channelId) {
        const giris = sesGirisZamani.get(userId);
        if (giris) {
            const gecenDakika = Math.floor((Date.now() - giris) / 60000);
            if (gecenDakika > 0) {
                sesVerisi.set(userId, (sesVerisi.get(userId) || 0) + gecenDakika);
            }
            sesGirisZamani.delete(userId);
        }
    }
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;

    mesajVerisi.set(message.author.id, (mesajVerisi.get(message.author.id) || 0) + 1);

    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
        const content = message.content.toLowerCase();
        if (AYARLAR.reklamEngel && (content.includes('discord.gg/') || content.includes('http://') || content.includes('https://'))) {
            await message.delete().catch(() => {});
            const w = await message.channel.send(`🚫 ${message.author}, link paylaşmak yasaktır!`);
            return setTimeout(() => w.delete().catch(() => {}), 3000);
        }
        if (AYARLAR.kufurEngel && YASAKLI_KELIMELER.some(k => content.includes(k))) {
            await message.delete().catch(() => {});
            const w = await message.channel.send(`🤬 ${message.author}, argo kelime kullanma!`);
            return setTimeout(() => w.delete().catch(() => {}), 3000);
        }
    }

    if (!message.content.startsWith(PREFIX)) return;
    const args = message.content.slice(PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'kayıt' || command === 'kayit') {
        if (message.channel.id !== AYARLAR.kayitKanalID) {
            return message.reply(`⚠️ Bu komut sadece <#${AYARLAR.kayitKanalID}> kanalında kullanılabilir.`);
        }
        if (message.member.roles.cache.has(AYARLAR.uyeRolID)) {
            return message.reply('✅ Zaten kayıtlısın!');
        }

        try {
            await message.member.roles.remove(AYARLAR.kayitsizRolID).catch(() => {});
            await message.member.roles.add(AYARLAR.uyeRolID);

            await message.reply('✅ Kaydın tamamlandı! Tüm kanallar açıldı, iyi sohbetler.');

            const genelKanal = message.guild.channels.cache.get(AYARLAR.genelSohbetID);
            if (genelKanal) {
                const hgEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle('🎉 Yeni Bir Üye Aramıza Katıldı!')
                    .setDescription(`Hoş geldin ${message.author}! Seninle birlikte **${message.guild.memberCount}** kişi olduk.\n\n📢 **Unutma:** Sunucu **Guild** rozetimizi almayı, profil durumuna **${AYARLAR.durumMetni}** eklemeyi ve **${AYARLAR.sunucuTagi}** tagımızı kullanmayı unutma!`)
                    .setThumbnail(message.author.displayAvatarURL())
                    .setTimestamp();
                genelKanal.send({ embeds: [hgEmbed] });
            }
        } catch (err) {
            message.reply('❌ Kayıt sırasında hata oluştu. Botun rolünün üye rolünden yukarıda olduğundan emin olun.');
        }
    }
    else if (command === 'sıralama' || command === 'top') {
        const topMesaj = [...mesajVerisi.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([id, count], i) => `**${i + 1}.** <@${id}> — \`${count} mesaj\``)
            .join('\n') || 'Henüz veri yok.';

        const topSes = [...sesVerisi.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([id, mins], i) => `**${i + 1}.** <@${id}> — \`${mins} dakika\``)
            .join('\n') || 'Henüz ses verisi yok.';

        const topEmbed = new EmbedBuilder()
            .setColor('#9b59b6')
            .setTitle(`🏆 ${message.guild.name} Aktiflik Sıralaması`)
            .addFields(
                { name: '💬 En Çok Mesaj Atanlar (Top 5)', value: topMesaj, inline: false },
                { name: '🎙️ Seste En Çok Duranlar (Top 5)', value: topSes, inline: false }
            )
            .setTimestamp();
        message.channel.send({ embeds: [topEmbed] });
    }

    else if (command === 'profil' || command === 'istatistik') {
        const target = message.mentions.users.first() || message.author;
        const mCount = mesajVerisi.get(target.id) || 0;
        const vMins = sesVerisi.get(target.id) || 0;

        const pEmbed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle(`📊 ${target.username} İstatistikleri`)
            .setThumbnail(target.displayAvatarURL())
            .addFields(
                { name: '💬 Toplam Mesaj', value: `${mCount} mesaj`, inline: true },
                { name: '🎙️ Toplam Ses Süresi', value: `${vMins} dakika`, inline: true }
            );
        message.channel.send({ embeds: [pEmbed] });
    }

    else if (command === 'say') {
        const toplam = message.guild.memberCount;
        const seste = message.guild.members.cache.filter(m => m.voice.channel).size;
        const sayEmbed = new EmbedBuilder()
            .setColor('#e67e22')
            .setTitle(`📈 ${message.guild.name} Anlık Veriler`)
            .setDescription(`👥 **Toplam Üye:** ${toplam}\n🎙️ **Ses Kanallarındaki Üye:** ${seste}`);
        message.channel.send({ embeds: [sayEmbed] });
    }

    else if (command === 'çek') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.MoveMembers)) return message.reply('❌ Yetkiniz yok.');
        const member = message.mentions.members.first();
        if (!member || !member.voice.channel) return message.reply('⚠️ Kullanıcı bir ses kanalında değil.');
        if (!message.member.voice.channel) return message.reply('⚠️ Önce siz bir ses kanalına girin.');
        await member.voice.setChannel(message.member.voice.channel);
        message.channel.send(`✅ **${member.user.tag}** yanınıza çekildi.`);
    }

    else if (command === 'nuke') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return message.reply('❌ Yetkiniz yok.');
        const pos = message.channel.position;
        const newChannel = await message.channel.clone();
        await message.channel.delete();
        await newChannel.setPosition(pos);
        newChannel.send('💥 **Kanal sıfırlandı!**');
    }

    else if (command === 'at') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) return;
        const member = message.mentions.members.first();
        if (!member || !member.kickable) return message.reply('⚠️ Kullanıcı etiketleyin.');
        await member.kick(args.slice(1).join(' ') || 'Sebep yok');
        message.channel.send(`✅ **${member.user.tag}** atıldı.`);
    }

    else if (command === 'engelle' || command === 'ban') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return;
        const member = message.mentions.members.first();
        if (!member || !member.bannable) return message.reply('⚠️ Kullanıcı etiketleyin.');
        await member.ban({ reason: args.slice(1).join(' ') || 'Sebep yok' });
        message.channel.send(`🔨 **${member.user.tag}** yasaklandı.`);
    }

    else if (command === 'zamanaşımı' || command === 'sustur') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
        const member = message.mentions.members.first();
        const dk = parseInt(args[1]);
        if (!member || isNaN(dk) || !member.moderatable) return message.reply('⚠️ Kullanım: `!zamanaşımı @üye <dakika>`');
        await member.timeout(dk * 60 * 1000);
        message.channel.send(`⏳ **${member.user.tag}** ${dk} dakika susturuldu.`);
    }

    else if (command === 'rolver') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) return;
        const member = message.mentions.members.first();
        const role = message.mentions.roles.first();
        if (!member || !role) return;
        await member.roles.add(role).catch(() => {});
        message.channel.send(`✅ **${role.name}** rolü verildi.`);
    }

    else if (command === 'rolal') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) return;
        const member = message.mentions.members.first();
        const role = message.mentions.roles.first();
        if (!member || !role) return;
        await member.roles.remove(role).catch(() => {});
        message.channel.send(`✅ **${role.name}** rolü alındı.`);
    }

    else if (command === 'sil' || command === 'temizle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return;
        const amount = parseInt(args[0]);
        if (isNaN(amount) || amount < 1 || amount > 100) return;
        await message.channel.bulkDelete(amount, true);
        const m = await message.channel.send(`🧹 **${amount}** mesaj silindi.`);
        setTimeout(() => m.delete().catch(() => {}), 3000);
    }

    else if (command === 'kilitle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false });
        message.channel.send('🔒 Kanal kilitlendi.');
    }

    else if (command === 'kilitaç') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: true });
        message.channel.send('🔓 Kanal kilidi açıldı.');
    }

    else if (command === 'yardım') {
        const helpEmbed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle('🛡️ Sunucu Yönetim & Kayıt Botu Komutları')
            .addFields(
                { name: '📝 Kayıt & Sıralama', value: '`!kayıt` • `!sıralama` • `!profil` • `!say`' },
                { name: '🔨 Moderasyon', value: '`!at` • `!engelle` • `!zamanaşımı` • `!rolver` • `!rolal`' },
                { name: '⚙️ Kanal & Ses', value: '`!sil` • `!kilitle` • `!kilitaç` • `!nuke` • `!çek`' }
            );
        message.channel.send({ embeds: [helpEmbed] });
    }
});

client.login(TOKEN);
