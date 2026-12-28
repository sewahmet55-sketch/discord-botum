const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionsBitField
} = require('discord.js');

// ==================================================
// 🎫 TICKET AYARLARI (ID'leri buraya girin)
// ==================================================
const TICKET_AYARLARI = {
    yetkiliRolID: '1586394201338282015',     // Ticketları görebilecek yetkili rolünün ID'si
    kategoriID: '1587162603107647641',                         // İsteğe bağlı: Ticketların açılacağı kategori ID (Boş kalabilir)
    panelGif: 'https://giphy.com',
    odaGif: 'https://giphy.com'
};

module.exports = (client) => {
    // 1. TICKET PANELİ KURMA KOMUTU (!ticketkur)
    client.on('messageCreate', async (message) => {
        if (message.author.bot || !message.guild) return;

        if (message.content.toLowerCase() === '!ticketkur') {
            if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                return message.reply('❌ Bu paneli sadece **Yöneticiler** kurabilir.');
            }

            await message.delete().catch(() => {});

            const panelEmbed = new EmbedBuilder()
                .setColor('#5865F2')
                .setAuthor({
                    name: `${message.guild.name} • 7/24 Destek Merkezi`,
                    iconURL: message.guild.iconURL({ dynamic: true })
                })
                .setTitle('🎫 Destek Talebi (Ticket) Oluştur')
                .setDescription(
                    `Merhaba! 👋 Yetkili ekibimizle birebir iletişime geçmek için aşağıdaki **menüden konuyu seçmen** yeterlidir.\n\n` +
                    `> 🛡️ **Gizlilik:** Açılan destek odasını sadece **sen ve yetkililer** görebilir.\n` +
                    `> ⚡ **Hızlı Yanıt:** Konuyu doğru seçersen en uygun yetkili seninle ilgilenecektir.\n` +
                    `> ⚠️ *Gereksiz yere talep açmak yaptırım sebebidir.*`
                )
                .setImage(TICKET_AYARLARI.panelGif)
                .setFooter({
                    text: 'Destek almak için aşağıdan bir kategori seçin',
                    iconURL: client.user.displayAvatarURL({ dynamic: true })
                })
                .setTimestamp();

            const menu = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('ticket_secim')
                    .setPlaceholder('👇 Destek almak istediğiniz konuyu seçin...')
                    .addOptions([
                        {
                            label: 'Genel Destek & Yardım',
                            description: 'Sunucu veya botlar hakkında sorularınız için.',
                            value: 'destek',
                            emoji: '🛠️'
                        },
                        {
                            label: 'Şikayet & Üye Bildirimi',
                            description: 'Kural ihlali veya bir üyeyi bildirmek için.',
                            value: 'sikayet',
                            emoji: '🚨'
                        },
                        {
                            label: 'Yetkili Başvurusu',
                            description: 'Yönetim ekibimize katılmak istiyorsanız seçin.',
                            value: 'basvuru',
                            emoji: '👑'
                        },
                        {
                            label: 'Partnerlik & Ortaklık',
                            description: 'Sunucu partnerliği ve iş birlikleri için.',
                            value: 'partner',
                            emoji: '🤝'
                        }
                    ])
            );

            await message.channel.send({ embeds: [panelEmbed], components: [menu] });
        }
    });

    // 2. MENÜ SEÇİMİ VE BUTON İŞLEMLERİ
    client.on('interactionCreate', async (interaction) => {
        // A) Menüden Ticket Açma
        if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_secim') {
            const { guild, user, values } = interaction;
            const kategoriAdi = values[0];

            // Kullanıcının zaten açık bir ticketı var mı kontrol et
            const mevcutKanal = guild.channels.cache.find(c => c.topic === `Ticket Sahibi: ${user.id}`);
            if (mevcutKanal) {
                return interaction.reply({
                    content: `⚠️ Zaten açık bir destek talebin bulunuyor: ${mevcutKanal}`,
                    ephemeral: true
                });
            }

            await interaction.reply({ content: '⏳ Özel destek odanız oluşturuluyor, lütfen bekleyin...', ephemeral: true });

            try {
                const izinler = [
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
                ];

                const yetkiliRol = guild.roles.cache.get(TICKET_AYARLARI.yetkiliRolID);
                if (yetkiliRol) {
                    izinler.push({
                        id: yetkiliRol.id,
                        allow: [
                            PermissionsBitField.Flags.ViewChannel,
                            PermissionsBitField.Flags.SendMessages,
                            PermissionsBitField.Flags.ReadMessageHistory
                        ]
                    });
                }

                const ticketKanal = await guild.channels.create({
                    name: `🎫・${kategoriAdi}-${user.username}`,
                    type: ChannelType.GuildText,
                    parent: TICKET_AYARLARI.kategoriID || null,
                    topic: `Ticket Sahibi: ${user.id}`,
                    permissionOverwrites: izinler
                });

                const odaEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle(`🎫 Destek Talebi • ${kategoriAdi.toUpperCase()}`)
                    .setDescription(
                        `Hoş geldin ${user}! 👋 Talebin başarıyla oluşturuldu.\n\n` +
                        `Lütfen yetkililer gelene kadar **sorununu veya talebini detaylıca buraya yaz.**\n` +
                        `Yetkili ekibimiz en kısa sürede seninle ilgilenecektir.`
                    )
                    .setThumbnail(user.displayAvatarURL({ dynamic: true }))
                    .setImage(TICKET_AYARLARI.odaGif)
                    .setTimestamp();

                const butonlar = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('ticket_sahiplen')
                        .setLabel('Talebi Sahiplen')
                        .setEmoji('🙋‍♂️')
                        .setStyle(ButtonStyle.Success),
                    new ButtonBuilder()
                        .setCustomId('ticket_kapat')
                        .setLabel('Talebi Kapat')
                        .setEmoji('🔒')
                        .setStyle(ButtonStyle.Danger)
                );

                await ticketKanal.send({
                    content: `${user} | ${yetkiliRol ? `<@&${yetkiliRol.id}>` : '@here'}`,
                    embeds: [odaEmbed],
                    components: [butonlar]
                });

                await interaction.editReply({ content: `✅ Destek odanız hazır: ${ticketKanal}` });
            } catch (err) {
                console.error(err);
                await interaction.editReply({ content: '❌ Oda oluşturulurken hata çıktı. Botun "Kanalları Yönet" yetkisi olduğundan emin olun.' });
            }
        }

        // B) Talebi Sahiplen Butonu
        if (interaction.isButton() && interaction.customId === 'ticket_sahiplen') {
            if (!interaction.member.roles.cache.has(TICKET_AYARLARI.yetkiliRolID) && !interaction.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
                return interaction.reply({ content: '❌ Bu butonu sadece yetkililer kullanabilir!', ephemeral: true });
            }

            const sahiplenEmbed = new EmbedBuilder()
                .setColor('#f1c40f')
                .setDescription(`🛡️ Bu destek talebi **${interaction.user}** adlı yetkili tarafından devralındı!`);

            await interaction.reply({ embeds: [sahiplenEmbed] });
        }

        // C) Talebi Kapat Butonu
        if (interaction.isButton() && interaction.customId === 'ticket_kapat') {
            await interaction.reply('🔒 **Destek talebi kapatılıyor... Kanal 5 saniye içinde silinecek!**');
            setTimeout(() => {
                interaction.channel.delete().catch(() => {});
            }, 5000);
        }
    });
};
