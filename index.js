const express = require('express');
const { 
    Client, 
    GatewayIntentBits, 
    PermissionsBitField, 
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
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
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessageReactions
    ]
});

// ==================================================
// ⚙️ SUNUCU AYARLARI (Kendi ID'lerinizi buraya girin)
// ==================================================
const PREFIX = '!';
const TOKEN = process.env.TOKEN;

const AYARLAR = {
    kayitKanalID: '1582834787977265366',
    genelSohbetID: 'GENEL_SOHBET_ID',
    kayitsizRolID: '1582836798210572348',
    uyeRolID: '1578089377282662490',
    sunucuTagi: 'TAGINIZ',
    durumMetni: 'discord.gg/troy',
    bannerGif: 'https://imgur.com',
    reklamEngel: true,
    kufurEngel: true
};

const YASAKLI_KELIMELER = ['küfür1', 'küfür2'];
const mesajVerisi = new Map();
const sesVerisi = new Map();
const sesGirisZamani = new Map();
const uyarilar = new Map();

client.once('ready', () => {
    console.log(`${client.user.tag} başarıyla giriş yaptı!`);
    client.user.setActivity('!kayıt | !yardım');
});

// SUNUCUYA YENİ KATILANA 1 KEZ ÖZEL MESAJ (DM) VE OTO-ROL
client.on('guildMemberAdd', async (member) => {
    const kayitsizRol = member.guild.roles.cache.get(AYARLAR.kayitsizRolID);
    if (kayitsizRol) await member.roles.add(kayitsizRol).catch(() => {});

    const kayitKanal = member.guild.channels.cache.get(AYARLAR.kayitKanalID);
    if (kayitKanal) {
        kayitKanal.send(`👋 Hoş geldin ${member}! Kanalları görebilmek için lütfen buraya sadece **\`!kayıt\`** yaz.`);
    }

    const dmEmbed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`👋 ${member.guild.name} Sunucusuna Hoş Geldin!`)
        .setDescription(
            `Sunucumuza katıldığın için teşekkürler! Tüm kanalları açmak için <#${AYARLAR.kayitKanalID}> kanalına **\`!kayıt\`** yazman yeterli.\n\n` +
            `📌 **Küçük Bir Hatırlatma:**\n` +
            `• İsminin başına **${AYARLAR.sunucuTagi}** tagımızı almayı,\n` +
            `• Profil durumuna **${AYARLAR.durumMetni}** eklemeyi,\n` +
            `• Sunucu **Guild** rozetimizi kullanmayı unutma!`
        )
        .setThumbnail(member.guild.iconURL({ dynamic: true }))
        .setTimestamp();

    await member.send({ embeds: [dmEmbed] }).catch(() => {});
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
                    .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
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
            .setThumbnail(target.displayAvatarURL({ dynamic: true }))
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

    else if (command === 'avatar') {
        const target = message.mentions.users.first() || message.author;
        const avEmbed = new EmbedBuilder()
            .setColor('#1abc9c')
            .setTitle(`🖼️ ${target.username} Profil Fotoğrafı`)
            .setImage(target.displayAvatarURL({ dynamic: true, size: 1024 }));
        message.channel.send({ embeds: [avEmbed] });
    }

    else if (command === 'sunucubilgi') {
        const sbEmbed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`🏰 ${message.guild.name} Bilgileri`)
            .setThumbnail(message.guild.iconURL({ dynamic: true }))
            .addFields(
                { name: '👑 Kurucu', value: `<@${message.guild.ownerId}>`, inline: true },
                { name: '👥 Üye Sayısı', value: `${message.guild.memberCount}`, inline: true },
                { name: '📅 Kuruluş', value: `<t:${Math.floor(message.guild.createdTimestamp / 1000)}:D>`, inline: true }
            );
        message.channel.send({ embeds: [sbEmbed] });
    }

    else if (command === 'duyuru') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return message.reply('❌ Yetkiniz yok.');
        const text = args.join(' ');
        if (!text) return message.reply('⚠️ Duyuru metnini yazın.');
        await message.delete().catch(() => {});
        const dEmbed = new EmbedBuilder()
            .setColor('#ffaa00')
            .setTitle('📢 Sunucu Duyurusu')
            .setDescription(text)
            .setFooter({ text: `Duyuran: ${message.author.tag}` })
            .setTimestamp();
        message.channel.send({ embeds: [dEmbed] });
    }

    else if (command === 'oylama') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return message.reply('❌ Yetkiniz yok.');
        const soru = args.join(' ');
        if (!soru) return message.reply('⚠️ Oylama sorusunu yazın. Örnek: `!oylama Turnuva yapılsın mı?`');
        await message.delete().catch(() => {});
        const oyEmbed = new EmbedBuilder()
            .setColor('#f39c12')
            .setTitle('📊 Yeni Oylama')
            .setDescription(soru)
            .setFooter({ text: `Başlatan: ${message.author.tag}` });
        const oyMsg = await message.channel.send({ embeds: [oyEmbed] });
        await oyMsg.react('✅');
        await oyMsg.react('❌');
    }

    else if (command === 'çekiliş') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return message.reply('❌ Yetkiniz yok.');
        const dakika = parseInt(args[0]);
        const odul = args.slice(1).join(' ');
        if (isNaN(dakika) || !odul) return message.reply('⚠️ Kullanım: `!çekiliş <dakika> <ödül>`');

        const cekilisEmbed = new EmbedBuilder()
            .setColor('#e91e63')
            .setTitle('🎉 ÇEKİLİŞ BAŞLADI!')
            .setDescription(`**Ödül:** ${odul}\n**Süre:** ${dakika} dakika\n\nKatılmak için aşağıdaki 🎉 tepkisine tıklayın!`)
            .setTimestamp(Date.now() + dakika * 60000);

        const cMsg = await message.channel.send({ embeds: [cekilisEmbed] });
        await cMsg.react('🎉');

        setTimeout(async () => {
            const guncelMsg = await message.channel.messages.fetch(cMsg.id).catch(() => null);
            if (!guncelMsg) return;
            const tepki = guncelMsg.reactions.cache.get('🎉');
            const kullanicilar = await tepki.users.fetch();
            const adaylar = kullanicilar.filter(u => !u.bot);

            if (adaylar.size === 0) return message.channel.send('❌ Çekilişe kimse katılmadığı için iptal edildi.');
            const kazanan = adaylar.random();
            message.channel.send(`🎊 Tebrikler ${kazanan}! **${odul}** çekilişini kazandın!`);
        }, dakika * 60000);
    }

    else if (command === 'uyar') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return message.reply('❌ Yetkiniz yok.');
        const member = message.mentions.members.first();
        if (!member) return message.reply('⚠️ Uyarılacak üyeyi etiketleyin.');
        const count = (uyarilar.get(member.id) || 0) + 1;
        uyarilar.set(member.id, count);
        message.channel.send(`⚠️ **${member.user.tag}** uyarıldı! (**${count}/3**)`);
        if (count >= 3 && member.moderatable) {
            await member.timeout(10 * 60 * 1000, '3 Uyarı');
            uyarilar.set(member.id, 0);
            message.channel.send(`🔇 **${member.user.tag}** 3 uyarıya ulaştığı için 10 dakika susturuldu!`);
        }
    }

    else if (command === 'at') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) return;
        const member = message.mentions.members.first();
        if (!member || !member.kickable) return message.reply('⚠️ Geçerli bir kullanıcı etiketleyin.');
        await member.kick(args.slice(1).join(' ') || 'Sebep yok');
        message.channel.send(`✅ **${member.user.tag}** sunucudan atıldı.`);
    }

    else if (command === 'engelle' || command === 'ban') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return;
        const member = message.mentions.members.first();
        if (!member || !member.bannable) return message.reply('⚠️ Geçerli bir kullanıcı etiketleyin.');
        await member.ban({ reason: args.slice(1).join(' ') || 'Sebep yok' });
        message.channel.send(`🔨 **${member.user.tag}** yasaklandı.`);
    }

    else if (command === 'engelkaldir') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return;
        if (!args[0]) return message.reply('⚠️ Kullanıcı ID girin.');
        await message.guild.members.unban(args[0]).then(() => message.channel.send(`✅ **${args[0]}** yasağı kaldırıldı.`)).catch(() => message.reply('❌ Bulunamadı.'));
    }

    else if (command === 'zamanaşımı' || command === 'sustur') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
        const member = message.mentions.members.first();
        const dk = parseInt(args[1]);
        if (!member || isNaN(dk) || !member.moderatable) return message.reply('⚠️ Kullanım: `!zamanaşımı @üye <dakika>`');
        await member.timeout(dk * 60 * 1000);
        message.channel.send(`⏳ **${member.user.tag}** ${dk} dakika susturuldu.`);
    }

    else if (command === 'susturmakaldir') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
        const member = message.mentions.members.first();
        if (!member) return;
        await member.timeout(null);
        message.channel.send(`🔊 **${member.user.tag}** susturması kaldırıldı.`);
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

    else if (command === 'kanalkurulum') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ Bu komutu sadece **Yönetici** yetkisine sahip kişiler kullanabilir.');
        }

        const bekle = await message.channel.send('⏳ Tüm kanallar rolü olmayanlara gizleniyor, lütfen bekleyin...');

        try {
            for (const [, channel] of message.guild.channels.cache) {
                if (channel.id === AYARLAR.kayitKanalID) {
                    await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
                        ViewChannel: true,
                        SendMessages: true
                    }).catch(() => {});

                    if (AYARLAR.uyeRolID && AYARLAR.uyeRolID !== 'UYE_ROL_ID') {
                        await channel.permissionOverwrites.edit(AYARLAR.uyeRolID, {
                            ViewChannel: false
                        }).catch(() => {});
                    }
                } else {
                    await channel.permissionOverwrites.edit(message.guild.roles.everyone, {
                        ViewChannel: false
                    }).catch(() => {});

                    if (AYARLAR.kayitsizRolID && AYARLAR.kayitsizRolID !== 'KAYITSIZ_ROL_ID') {
                        await channel.permissionOverwrites.edit(AYARLAR.kayitsizRolID, {
                            ViewChannel: false
                        }).catch(() => {});
                    }

                    if (AYARLAR.uyeRolID && AYARLAR.uyeRolID !== 'UYE_ROL_ID') {
                        await channel.permissionOverwrites.edit(AYARLAR.uyeRolID, {
                            ViewChannel: true
                        }).catch(() => {});
                    }
                }
            }

            await bekle.edit('✅ **Kurulum tamamlandı!** Artık rolü olmayan veya kayıtsız olan hiç kimse `#kayıt` kanalı dışındaki kanalları göremeyecek.');
        } catch (err) {
            await bekle.edit('❌ İzinler ayarlanırken bir hata oluştu. Botun rolünü en üste taşıdığınızdan emin olun.');
        }
    }

    else if (command === 'yavaşmod') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const sec = parseInt(args[0]);
        if (isNaN(sec) || sec < 0) return;
        await message.channel.setRateLimitPerUser(sec);
        message.channel.send(`⏱️ Yavaş mod **${sec} saniye** ayarlandı.`);
    }

    else if (command === 'nuke') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const pos = message.channel.position;
        const newChannel = await message.channel.clone();
        await message.channel.delete();
        await newChannel.setPosition(pos);
        newChannel.send('💥 **Kanal sıfırlandı!**');
    }

    else if (command === 'çek') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.MoveMembers)) return;
        const member = message.mentions.members.first();
        if (!member || !member.voice.channel || !message.member.voice.channel) return message.reply('⚠️ İkiniz de ses kanalında olmalısınız.');
        await member.voice.setChannel(message.member.voice.channel);
        message.channel.send(`✅ **${member.user.tag}** yanınıza çekildi.`);
    }
    else if (command === 'yardım') {
        const anaEmbed = new EmbedBuilder()
            .setColor('#5865F2')
            .setAuthor({ 
                name: `${message.guild.name} • Yönetim & Kayıt Merkezi`, 
                iconURL: message.guild.iconURL({ dynamic: true }) 
            })
            .setThumbnail(client.user.displayAvatarURL({ dynamic: true }))
            .setDescription(
                `Merhaba ${message.author}! 👋 Sunucudaki tüm sistemleri yönetmek için aşağıdaki **renkli butonlara** tıklayarak komutları inceleyebilirsin.\n\n` +
                `> 🛡️ **Aktif Sistemler:** Oto-Rol, Kayıt, Mesaj/Ses Sıralaması, Reklam & Küfür Koruması\n` +
                `> ⚡ **Durum:** \`7/24 Aktif\` • **Ön Ek:** \`${PREFIX}\``
            )
            .setImage(AYARLAR.bannerGif)
            .setFooter({ text: `${message.author.tag} tarafından istendi`, iconURL: message.author.displayAvatarURL({ dynamic: true }) })
            .setTimestamp();

        const butonlar = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('y_kayit').setLabel('Kayıt & Sıralama').setEmoji('🏆').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('y_mod').setLabel('Moderasyon').setEmoji('🔨').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('y_kanal').setLabel('Kanal & Ses').setEmoji('⚙️').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('y_etkinlik').setLabel('Etkinlik & Genel').setEmoji('🎉').setStyle(ButtonStyle.Secondary)
        );

        const mesaj = await message.channel.send({ embeds: [anaEmbed], components: [butonlar] });
        const collector = mesaj.createMessageComponentCollector({ time: 60000 });

        collector.on('collect', async (i) => {
            if (i.user.id !== message.author.id) {
                return i.reply({ content: '❌ Bu butonları sadece komutu yazan kişi kullanabilir!', ephemeral: true });
            }

            if (i.customId === 'y_kayit') {
                const e = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle('🏆 Kayıt & Aktiflik Sıralaması')
                    .addFields(
                        { name: '📝 `!kayıt`', value: 'Kayıt kanalında üyeliğinizi onaylar ve tüm kanalları açar.' },
                        { name: '🥇 `!sıralama` (veya `!top`)', value: 'En çok mesaj atan ve seste duran ilk 5 üyeyi listeler.' },
                        { name: '📊 `!profil [@üye]`', value: 'Mesaj ve ses kanalı sürenizi gösterir.' },
                        { name: '📈 `!say`', value: 'Sunucudaki toplam ve seste olan üye sayısını gösterir.' }
                    );
                await i.update({ embeds: [e] });
            } 
            else if (i.customId === 'y_mod') {
                const e = new EmbedBuilder()
                    .setColor('#e74c3c')
                    .setTitle('🔨 Yetkili & Moderasyon Komutları')
                    .addFields(
                        { name: '⚠️ `!uyar @üye`', value: 'Üyeye uyarı verir (3 uyarıda 10 dk otomatik susturur).' },
                        { name: '👢 `!at` / 🚫 `!engelle` / 🔓 `!engelkaldir <ID>`', value: 'Üye atma, yasaklama ve yasak kaldırma.' },
                        { name: '⏳ `!zamanaşımı @üye <dk>` / 🔊 `!susturmakaldir`', value: 'Üyeyi susturma ve susturmasını açma.' },
                        { name: '🎭 `!rolver` / `!rolal @üye @rol`', value: 'Üyeye rol verir veya üzerindeki rolü alır.' }
                    );
                await i.update({ embeds: [e] });
            } 
            else if (i.customId === 'y_kanal') {
                const e = new EmbedBuilder()
                    .setColor('#3498db')
                    .setTitle('⚙️ Kanal & Ses Yönetimi')
                    .addFields(
                        { name: '🔐 `!kanalkurulum`', value: 'Rolü olmayanlara tüm kanalları gizler, sadece kayıt kanalını açar.' },
                        { name: '🧹 `!sil <1-100>`', value: 'Belirtilen sayıda mesajı topluca siler.' },
                        { name: '🔒 `!kilitle` / 🔓 `!kilitaç`', value: 'Kanalı mesajlara kapatır veya tekrar açar.' },
                        { name: '💥 `!nuke` / 🎙️ `!çek @üye`', value: 'Kanalı sıfırlar veya üyeyi ses odanıza çeker.' }
                    );
                await i.update({ embeds: [e] });
            }
            else if (i.customId === 'y_etkinlik') {
                const e = new EmbedBuilder()
                    .setColor('#9b59b6')
                    .setTitle('🎉 Etkinlik & Genel Komutlar')
                    .addFields(
                        { name: '🎁 `!çekiliş <dakika> <ödül>`', value: 'Tepkili otomatik çekiliş başlatır.' },
                        { name: '📊 `!oylama <soru>`', value: 'Evet/Hayır tepkili oylama kutusu oluşturur.' },
                        { name: '📢 `!duyuru <metin>`', value: 'Şık kutu içinde sunucu duyurusu yayınlar.' },
                        { name: '🖼️ `!avatar [@üye]` / 🏰 `!sunucubilgi`', value: 'Profil fotoğrafını büyütür ve sunucu bilgilerini gösterir.' }
                    );
                await i.update({ embeds: [e] });
            }
        });
    }
});

client.login(TOKEN);
