const { EmbedBuilder, PermissionsBitField } = require('discord.js');

// ==================================================
// 🎓 STAJYER YETKİLİ & GÖREV AYARLARI
// ==================================================
const STAJYER_AYARLARI = {
    stajyerRolID: '1586402345867026592',    // Görev bitince otomatik verilecek rol ID
    yetkiliAlimRolID: '1578089377299431516',   // Görev verebilecek "Yetkili Alım" rolü ID
    genelSohbetID: '1578089378411188412',    // 30 dk aktif tutulacak genel sohbet kanal ID
    hedefDavet: 10,                                  // Sunucuya çekilmesi gereken üye sayısı
    hedefSesDakika: 300,                             // Seste durulması gereken süre (5 saat = 300 dk)
    hedefChatDakika: 30                              // Genel chati aktif tutma süresi (30 dk)
};

const aktifGorevler = new Map();
const gorevSesGiris = new Map();
const davetOnbellek = new Map(); // Sunucu davetlerini takip eder

module.exports = (client) => {
    // Bot açıldığında tüm sunucuların davet linklerini hafızaya alır
    client.once('ready', async () => {
        for (const [, guild] of client.guilds.cache) {
            const davetler = await guild.invites.fetch().catch(() => null);
            if (davetler) {
                davetOnbellek.set(guild.id, new Map(davetler.map(inv => [inv.code, inv.uses])));
            }
        }
    });

    // Yeni davet linki oluşturulursa hafızaya ekle
    client.on('inviteCreate', (invite) => {
        const guildDavetleri = davetOnbellek.get(invite.guild.id) || new Map();
        guildDavetleri.set(invite.code, invite.uses);
        davetOnbellek.set(invite.guild.id, guildDavetleri);
    });

    // Terfi şartlarının tamamlanıp tamamlanmadığını kontrol eder
    async function terfiKontrol(guild, userId, kanal) {
        const gorev = aktifGorevler.get(userId);
        if (!gorev || gorev.tamamlandi) return;

        if (
            gorev.davet >= STAJYER_AYARLARI.hedefDavet &&
            gorev.ses >= STAJYER_AYARLARI.hedefSesDakika &&
            gorev.chatDk >= STAJYER_AYARLARI.hedefChatDakika
        ) {
            gorev.tamamlandi = true;
            aktifGorevler.delete(userId);

            const member = await guild.members.fetch(userId).catch(() => null);
            const stajyerRol = guild.roles.cache.get(STAJYER_AYARLARI.stajyerRolID);

            if (member && stajyerRol) {
                await member.roles.add(stajyerRol).catch(() => {});
            }

            const bildirimKanal = guild.channels.cache.get(gorev.ticketKanalID) || kanal;
            if (bildirimKanal) {
                const tebrikEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle('🎉 STAJYER YETKİLİ TERFİSİ TAMAMLANDI!')
                    .setDescription(
                        `Tebrikler <@${userId}>! Tüm stajyerlik görevlerini başarıyla tamamladın.\n\n` +
                        `✅ **Üye Daveti:** \`${gorev.davet}/${STAJYER_AYARLARI.hedefDavet} Kişi\`\n` +
                        `✅ **Ses Aktifliği:** \`${gorev.ses}/${STAJYER_AYARLARI.hedefSesDakika} Dakika (5 Saat)\`\n` +
                        `✅ **Genel Chat Aktifliği:** \`${gorev.chatDk}/${STAJYER_AYARLARI.hedefChatDakika} Dakika\`\n\n` +
                        `🏅 **Yeni Yetkin:** ${stajyerRol ? `<@&${stajyerRol.id}>` : '**Stajyer Yetkili**'} rolün otomatik verildi!`
                    )
                    .setThumbnail(member?.user.displayAvatarURL({ dynamic: true }) || null)
                    .setTimestamp();

                await bildirimKanal.send({ content: `<@${userId}>`, embeds: [tebrikEmbed] }).catch(() => {});
            }
        }
    }

    // 1. SUNUCUYA YENİ ÜYE GİRDİĞİNDE DAVETİ SAYMA
    client.on('guildMemberAdd', async (member) => {
        if (member.user.bot) return;

        const eskiDavetler = davetOnbellek.get(member.guild.id);
        const yeniDavetler = await member.guild.invites.fetch().catch(() => null);
        if (!eskiDavetler || !yeniDavetler) return;

        const kullanilanDavet = yeniDavetler.find(inv => inv.uses > (eskiDavetler.get(inv.code) || 0));
        davetOnbellek.set(member.guild.id, new Map(yeniDavetler.map(inv => [inv.code, inv.uses])));

        if (kullanilanDavet && kullanilanDavet.inviter) {
            const davetEdenId = kullanilanDavet.inviter.id;
            if (davetEdenId !== member.id && aktifGorevler.has(davetEdenId)) {
                const g = aktifGorevler.get(davetEdenId);
                if (!g.davetEdilenler.has(member.id)) {
                    g.davetEdilenler.add(member.id);
                    g.davet += 1;
                    await terfiKontrol(member.guild, davetEdenId, null);
                }
            }
        }
    });

    // 2. GENEL CHAT AKTİFLİK TAKİBİ VE KOMUTLAR
    client.on('messageCreate', async (message) => {
        if (message.author.bot || !message.guild) return;

        // Aday genel sohbette yazıyorsa aktiflik dakikasını say (Her farklı dakika +1 puan)
        if (aktifGorevler.has(message.author.id) && message.channel.id === STAJYER_AYARLARI.genelSohbetID) {
            const g = aktifGorevler.get(message.author.id);
            const suAnkiDakika = Math.floor(Date.now() / 60000);

            if (g.sonMesajDakikasi !== suAnkiDakika) {
                g.sonMesajDakikasi = suAnkiDakika;
                g.chatDk += 1;
                await terfiKontrol(message.guild, message.author.id, message.channel);
            }
        }

        if (!message.content.startsWith('!')) return;
        const args = message.content.slice(1).trim().split(/ +/);
        const command = args.shift().toLowerCase();

        // GÖREV VERME KOMUTU (!görevver @aday)
        if (command === 'görevver' || command === 'gorevver') {
            if (!message.member.roles.cache.has(STAJYER_AYARLARI.yetkiliAlimRolID) && !message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                return message.reply('❌ Bu komutu sadece **Yetkili Alım** ekibi kullanabilir.');
            }

            const aday = message.mentions.members.first();
            if (!aday || aday.user.bot) return message.reply('⚠️ Görev verilecek adayı etiketleyin. Örnek: `!görevver @kullanıcı`');

            aktifGorevler.set(aday.id, {
                davet: 0,
                davetEdilenler: new Set(),
                ses: 0,
                chatDk: 0,
                sonMesajDakikasi: 0,
                ticketKanalID: message.channel.id,
                tamamlandi: false
            });

            const gorevEmbed = new EmbedBuilder()
                .setColor('#f1c40f')
                .setTitle('📋 Stajyer Yetkili Görevleri Tanımlandı!')
                .setDescription(
                    `Merhaba ${aday}! Yetkili ekibimize katılman için tamamlaman gereken görevler aşağıdadır.\n` +
                    `Tüm şartları tamamladığın an **Stajyer Yetkili** rolün otomatik olarak verilecektir!\n\n` +
                    `👥 **Üye Daveti:** \`0 / ${STAJYER_AYARLARI.hedefDavet} Kişi\` *(Kendi davet linkinle)*\n` +
                    `🎙️ **Ses Aktifliği:** \`0 / ${STAJYER_AYARLARI.hedefSesDakika} Dakika (5 Saat)\`\n` +
                    `💬 **Genel Chat Aktifliği:** \`0 / ${STAJYER_AYARLARI.hedefChatDakika} Dakika\` *(<#${STAJYER_AYARLARI.genelSohbetID}> kanalında)*\n\n` +
                    `> *İlerlemeni takip etmek için istediğin zaman \`!görevim\` yazabilirsin.*`
                )
                .setThumbnail(aday.user.displayAvatarURL({ dynamic: true }))
                .setFooter({ text: `Görevi Veren: ${message.author.tag}` })
                .setTimestamp();

            return message.channel.send({ content: `${aday}`, embeds: [gorevEmbed] });
        }

        // GÖREV DURUMU SORGULAMA (!görevim)
        else if (command === 'görevim' || command === 'gorevim') {
            const target = message.mentions.users.first() || message.author;
            const g = aktifGorevler.get(target.id);

            if (!g) {
                return message.reply(`ℹ️ **${target.username}** adına tanımlı aktif bir stajyer görevi bulunmuyor.`);
            }

            const durumEmbed = new EmbedBuilder()
                .setColor('#3498db')
                .setTitle(`📊 ${target.username} • Stajyer Görev Durumu`)
                .addFields(
                    { name: '👥 Üye Daveti', value: `\`${g.davet} / ${STAJYER_AYARLARI.hedefDavet} Kişi\` ${g.davet >= STAJYER_AYARLARI.hedefDavet ? '✅' : '⏳'}`, inline: false },
                    { name: '🎙️ Ses Aktifliği (5 Saat)', value: `\`${g.ses} / ${STAJYER_AYARLARI.hedefSesDakika} Dakika\` ${g.ses >= STAJYER_AYARLARI.hedefSesDakika ? '✅' : '⏳'}`, inline: false },
                    { name: '💬 Genel Chat Aktifliği', value: `\`${g.chatDk} / ${STAJYER_AYARLARI.hedefChatDakika} Dakika\` ${g.chatDk >= STAJYER_AYARLARI.hedefChatDakika ? '✅' : '⏳'}`, inline: false }
                )
                .setTimestamp();

            return message.channel.send({ embeds: [durumEmbed] });
        }

        // MANUEL GÖREV ONAYLAMA (!görevonayla @aday)
        else if (command === 'görevonayla' || command === 'gorevonayla') {
            if (!message.member.roles.cache.has(STAJYER_AYARLARI.yetkiliAlimRolID) && !message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                return message.reply('❌ Bu komutu sadece **Yetkili Alım** ekibi kullanabilir.');
            }

            const aday = message.mentions.members.first();
            if (!aday) return message.reply('⚠️ Onaylanacak adayı etiketleyin.');

            aktifGorevler.delete(aday.id);
            const stajyerRol = message.guild.roles.cache.get(STAJYER_AYARLARI.stajyerRolID);
            if (stajyerRol) await aday.roles.add(stajyerRol).catch(() => {});

            return message.channel.send(`🏅 **${aday.user.tag}** yetkili tarafından onaylandı ve **Stajyer Yetkili** rolü verildi!`);
        }
    });

    // 3. SES KANALI SÜRE TAKİBİ (5 SAAT = 300 DK)
    client.on('voiceStateUpdate', async (oldState, newState) => {
        const userId = newState.id;
        if (newState.member?.user.bot) return;

        if (!oldState.channelId && newState.channelId) {
            if (aktifGorevler.has(userId)) {
                gorevSesGiris.set(userId, Date.now());
            }
        } else if (oldState.channelId && !newState.channelId) {
            const giris = gorevSesGiris.get(userId);
            if (giris && aktifGorevler.has(userId)) {
                const gecenDk = Math.floor((Date.now() - giris) / 60000);
                if (gecenDk > 0) {
                    const g = aktifGorevler.get(userId);
                    g.ses += gecenDk;
                    await terfiKontrol(newState.guild, userId, null);
                }
                gorevSesGiris.delete(userId);
            }
        }
    });
};

