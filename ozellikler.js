const { 
    EmbedBuilder, 
    ChannelType, 
    PermissionsBitField 
} = require('discord.js');

// ==================================================
// 🌟 EK ÖZELLİK AYARLARI (ID'leri buraya girin)
// ==================================================
const EK_AYARLAR = {
    odaOlusturKanalID: '1586398523254116413', // "➕ Oda Oluştur" ses kanalının ID'si
    logKanalID: '1586398640900149419',        // Silinen mesaj/logların gideceği gizli kanal ID
    seviye5RolID: '1586398742569816204',                // 5. seviyeye ulaşana verilecek ödül rolü (İsteğe bağlı)
    seviye10RolID: '1586398871293272226'                // 10. seviyeye ulaşana verilecek ödül rolü (İsteğe bağlı)
};

const xpVerisi = new Map();
const ozelOdalar = new Set();

module.exports = (client) => {
    // 1. ÖZEL SES ODASI OLUŞTURUCU (JOIN TO CREATE)
    client.on('voiceStateUpdate', async (oldState, newState) => {
        const { guild, member } = newState;
        if (!member || member.user.bot) return;

        // Kullanıcı "➕ Oda Oluştur" kanalına girdiyse
        if (newState.channelId === EK_AYARLAR.odaOlusturKanalID) {
            try {
                const yeniOda = await guild.channels.create({
                    name: `🔊・${member.user.username} Odası`,
                    type: ChannelType.GuildVoice,
                    parent: newState.channel.parentId || null,
                    permissionOverwrites: [
                        {
                            id: member.id,
                            allow: [
                                PermissionsBitField.Flags.ManageChannels,
                                PermissionsBitField.Flags.MoveMembers,
                                PermissionsBitField.Flags.Connect
                            ]
                        }
                    ]
                });

                ozelOdalar.add(yeniOda.id);
                await member.voice.setChannel(yeniOda).catch(() => {});
            } catch (err) {
                console.log('Özel oda hatası:', err.message);
            }
        }

        // Özel açılan odadan herkes çıktıysa odayı otomatik sil
        if (oldState.channelId && ozelOdalar.has(oldState.channelId)) {
            const eskiOda = guild.channels.cache.get(oldState.channelId);
            if (eskiOda && eskiOda.members.size === 0) {
                ozelOdalar.delete(eskiOda.id);
                await eskiOda.delete().catch(() => {});
            }
        }
    });

    // 2. SEVİYE (LEVEL) SİSTEMİ VE !level KOMUTU
    client.on('messageCreate', async (message) => {
        if (message.author.bot || !message.guild) return;

        // !level komutu kontrolü
        if (message.content.toLowerCase().startsWith('!level') || message.content.toLowerCase().startsWith('!seviye')) {
            const target = message.mentions.users.first() || message.author;
            const veri = xpVerisi.get(target.id) || { xp: 0, level: 1 };
            const gerekenXp = veri.level * 100;

            const lvlEmbed = new EmbedBuilder()
                .setColor('#f39c12')
                .setAuthor({ name: `${target.username} • Seviye Kartı`, iconURL: target.displayAvatarURL({ dynamic: true }) })
                .addFields(
                    { name: '🏅 Seviye (Level)', value: `\`${veri.level}. Seviye\``, inline: true },
                    { name: '✨ Tecrübe (XP)', value: `\`${veri.xp} / ${gerekenXp} XP\``, inline: true }
                );
            return message.channel.send({ embeds: [lvlEmbed] });
        }

        // Her mesajda 10-20 arası rastgele XP ver
        const kazanilanXp = Math.floor(Math.random() * 11) + 10;
        const kullanici = xpVerisi.get(message.author.id) || { xp: 0, level: 1 };
        kullanici.xp += kazanilanXp;

        const sonrakiSeviyeXp = kullanici.level * 100;
        if (kullanici.xp >= sonrakiSeviyeXp) {
            kullanici.level += 1;
            kullanici.xp = 0;

            message.channel.send(`🎉 Tebrikler ${message.author}! **${kullanici.level}. Seviyeye** ulaştın!`).catch(() => {});

            // Seviye ödül rollerini kontrol et
            if (kullanici.level === 5 && EK_AYARLAR.seviye5RolID) {
                const rol5 = message.guild.roles.cache.get(EK_AYARLAR.seviye5RolID);
                if (rol5) await message.member.roles.add(rol5).catch(() => {});
            }
            if (kullanici.level === 10 && EK_AYARLAR.seviye10RolID) {
                const rol10 = message.guild.roles.cache.get(EK_AYARLAR.seviye10RolID);
                if (rol10) await message.member.roles.add(rol10).catch(() => {});
            }
        }

        xpVerisi.set(message.author.id, kullanici);
    });

    // 3. DENETİM VE LOG SİSTEMİ (SİLİNEN MESAJLAR & AYRILAN ÜYELER)
    client.on('messageDelete', async (message) => {
        if (!message.guild || message.author?.bot || !message.content) return;
        const logKanal = message.guild.channels.cache.get(EK_AYARLAR.logKanalID);
        if (!logKanal) return;

        const delEmbed = new EmbedBuilder()
            .setColor('#e74c3c')
            .setTitle('🗑️ Bir Mesaj Silindi')
            .addFields(
                { name: '👤 Yazan', value: `${message.author} (\`${message.author.tag}\`)`, inline: true },
                { name: '💬 Kanal', value: `${message.channel}`, inline: true },
                { name: '📝 Mesaj İçeriği', value: message.content.slice(0, 1000) }
            )
            .setTimestamp();
        logKanal.send({ embeds: [delEmbed] }).catch(() => {});
    });

    client.on('guildMemberRemove', async (member) => {
        const logKanal = member.guild.channels.cache.get(EK_AYARLAR.logKanalID);
        if (!logKanal) return;

        const cikisEmbed = new EmbedBuilder()
            .setColor('#95a5a6')
            .setTitle('📤 Sunucudan Bir Üye Ayrıldı')
            .setDescription(`**${member.user.tag}** sunucudan çıkış yaptı. Kalan üye: **${member.guild.memberCount}**`)
            .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
            .setTimestamp();
        logKanal.send({ embeds: [cikisEmbed] }).catch(() => {});
    });
};
