const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    UserSelectMenuBuilder,
    ChannelType,
    PermissionsBitField
} = require('discord.js');

module.exports = (client) => {
    // 1. ÖZEL ODA PANELİNİ KURMA (!ozelodapanel)
    // Bu komutu hangi kategorideki kanalda yazarsan, açılan odalar da o kategorinin altında açılır!
    client.on('messageCreate', async (message) => {
        if (message.author.bot || !message.guild) return;

        if (message.content.toLowerCase() === '!ozelodapanel') {
            if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                return message.reply('❌ Bu paneli sadece **Yöneticiler** kurabilir.');
            }

            await message.delete().catch(() => {});

            const panelEmbed = new EmbedBuilder()
                .setColor('#9b59b6')
                .setAuthor({
                    name: `${message.guild.name} • Özel Oda Sistemi`,
                    iconURL: message.guild.iconURL({ dynamic: true })
                })
                .setTitle('🔐 Özel Kanal Oluştur')
                .setDescription(
                    `Kendine ve arkadaşlarına özel, başkalarının göremeyeceği gizli bir kanal açmak için aşağıdaki **Özel Kanal Aç** butonuna bas!\n\n` +
                    `> ⚡ **Hızlı Kurulum:** Butona bastığın saniye sana özel kanal açılır.\n` +
                    `> 👥 **Çoklu Arkadaş Ekleme:** Açılan odadaki kutucuktan istediğin tüm arkadaşlarını seçip aynı anda odaya ekleyebilirsin.`
                )
                .setThumbnail(client.user.displayAvatarURL({ dynamic: true }))
                .setTimestamp();

            const buton = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('yeni_ozel_oda_ac')
                    .setLabel('Özel Kanal Aç')
                    .setEmoji('➕')
                    .setStyle(ButtonStyle.Success)
            );

            await message.channel.send({ embeds: [panelEmbed], components: [buton] });
        }
    });

    // 2. BUTONA BASINCA ODA AÇMA VE ARKADAŞ SEÇİM KUTUSU GÖNDERME
    client.on('interactionCreate', async (interaction) => {
        // A) Özel Kanal Aç Butonu
        if (interaction.isButton() && interaction.customId === 'yeni_ozel_oda_ac') {
            await interaction.deferReply({ ephemeral: true });
            const { guild, user, channel } = interaction;

            // Kullanıcının zaten açık bir özel odası var mı kontrol et
            const mevcutOda = guild.channels.cache.find(c => c.topic === `OzelOdaSahibi:${user.id}`);
            if (mevcutOda) {
                return interaction.editReply({ content: `⚠️ Zaten açık bir özel odan bulunuyor: ${mevcutOda}` });
            }

            try {
                // Panelin bulunduğu kategorinin altında yeni kanal oluşturur
                const ozelKanal = await guild.channels.create({
                    name: `🔐・${user.username}-odası`,
                    type: ChannelType.GuildText,
                    parent: channel.parentId || null,
                    topic: `OzelOdaSahibi:${user.id}`,
                    permissionOverwrites: [
                        {
                            id: guild.roles.everyone.id,
                            deny: [PermissionsBitField.Flags.ViewChannel]
                        },
                        {
                            id: user.id,
                            allow: [
                                PermissionsBitField.Flags.ViewChannel,
                                PermissionsBitField.Flags.SendMessages,
                                PermissionsBitField.Flags.ReadMessageHistory,
                                PermissionsBitField.Flags.AttachFiles
                            ]
                        },
                        {
                            id: client.user.id,
                            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages]
                        }
                    ]
                });

                const kontrolEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle(`🔐 ${user.username} • Özel Oda Kontrol Paneli`)
                    .setDescription(
                        `Hoş geldin ${user}! Özel odan başarıyla oluşturuldu. Şu an bu kanalı **sadece sen** görebiliyorsun.\n\n` +
                        `👇 **Aşağıdaki kutucuğa tıklayarak odaya eklemek istediğin arkadaşlarını seçebilirsin** *(Birden fazla kişi seçebilirsin)*:`
                    )
                    .setTimestamp();

                // Çoklu Kullanıcı Seçim Kutusu (1'den 10 kişiye kadar aynı anda seçim)
                const arkadasSecimKutusu = new ActionRowBuilder().addComponents(
                    new UserSelectMenuBuilder()
                        .setCustomId('ozel_oda_arkadas_ekle')
                        .setPlaceholder('👥 Hangi arkadaşını eklemek istersin? (Çoklu seçim)')
                        .setMinValues(1)
                        .setMaxValues(10)
                );

                // Odayı Kapatma Butonu
                const kapatButonu = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('ozel_oda_kapat')
                        .setLabel('Özel Odayı Kapat')
                        .setEmoji('🗑️')
                        .setStyle(ButtonStyle.Danger)
                );

                await ozelKanal.send({
                    content: `${user}`,
                    embeds: [kontrolEmbed],
                    components: [arkadasSecimKutusu, kapatButonu]
                });

                await interaction.editReply({ content: `✅ Özel kanalın açıldı: ${ozelKanal}` });
            } catch (err) {
                console.error(err);
                await interaction.editReply({ content: '❌ Özel kanal açılırken hata oluştu. Botun yetkilerini kontrol edin.' });
            }
        }

        // B) Kutucuktan Seçilen Arkadaşları Odaya Ekleme
        if (interaction.isUserSelectMenu() && interaction.customId === 'ozel_oda_arkadas_ekle') {
            const { channel, user, values } = interaction;

            // Sadece oda sahibi arkadaş ekleyebilir
            if (channel.topic !== `OzelOdaSahibi:${user.id}`) {
                return interaction.reply({ content: '❌ Sadece odanın sahibi arkadaş ekleyebilir!', ephemeral: true });
            }

            await interaction.deferReply();

            const eklenenler = [];
            for (const secilenId of values) {
                if (secilenId === user.id || secilenId === client.user.id) continue;

                await channel.permissionOverwrites.edit(secilenId, {
                    ViewChannel: true,
                    SendMessages: true,
                    ReadMessageHistory: true,
                    AttachFiles: true
                }).catch(() => {});

                eklenenler.push(`<@${secilenId}>`);
            }

            if (eklenenler.length === 0) {
                return interaction.editReply('⚠️ Kendini veya botu seçemezsin, lütfen başka arkadaşlarını seç.');
            }

            await interaction.editReply(`✅ ${eklenenler.join(', ')} özel odaya eklendi! Artık bu kanalı görebilirler.`);
        }

        // C) Özel Odayı Kapatma Butonu
        if (interaction.isButton() && interaction.customId === 'ozel_oda_kapat') {
            if (interaction.channel.topic !== `OzelOdaSahibi:${interaction.user.id}` && !interaction.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
                return interaction.reply({ content: '❌ Bu odayı sadece oda sahibi kapatabilir!', ephemeral: true });
            }

            await interaction.reply('🗑️ **Özel oda kapatılıyor... 3 saniye içinde silinecek!**');
            setTimeout(() => {
                interaction.channel.delete().catch(() => {});
            }, 3000);
        }
    });
};
