const {
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionsBitField
} = require('discord.js');

const TICKET_AYARLARI = {
    yetkiliAlimRolID: '1587193309640786030', // "Yetkili Alım" rolünün ID'si
    kategoriID: '1587162603107647641'                                 // İsteğe bağlı kategori ID (Boş kalabilir)
};

module.exports = (client) => {
    client.on('messageCreate', async (message) => {
        if (message.author.bot || !message.guild) return;

        if (message.content.toLowerCase() === '!ticketkur') {
            if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return;
            message.delete().catch(() => {});

            const panelEmbed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('🎫 Destek & Yetkili Başvuru Merkezi')
                .setDescription('Yetkili ekibimizle görüşmek veya başvuru yapmak için aşağıdan konuyu seçin.');

            const menu = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('ticket_secim')
                    .setPlaceholder('👇 Konu seçin...')
                    .addOptions([
                        { label: 'Yetkili Başvurusu', value: 'basvuru', emoji: '👑' },
                        { label: 'Genel Destek', value: 'destek', emoji: '🛠️' },
                        { label: 'Şikayet & Bildirim', value: 'sikayet', emoji: '🚨' }
                    ])
            );

            await message.channel.send({ embeds: [panelEmbed], components: [menu] });
        }
    });

    client.on('interactionCreate', async (interaction) => {
        if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_secim') {
            const { guild, user, values } = interaction;
            const tur = values[0];

            // Anında kullanıcıya bildirim ver (3 saniye sınırını sıfırlar)
            await interaction.reply({ content: '⚡ Odanız açılıyor...', ephemeral: true });

            const mevcut = guild.channels.cache.find(c => c.topic === `Ticket:${user.id}`);
            if (mevcut) {
                return interaction.editReply({ content: `⚠️ Zaten açık bir talebin var: ${mevcut}` });
            }

            try {
                const izinler = [
                    { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
                    { id: user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory] },
                    { id: client.user.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] }
                ];

                if (TICKET_AYARLARI.yetkiliAlimRolID && TICKET_AYARLARI.yetkiliAlimRolID !== 'YETKILI_ALIM_ROL_ID_YAZIN') {
                    izinler.push({
                        id: TICKET_AYARLARI.yetkiliAlimRolID,
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ReadMessageHistory]
                    });
                }

                const kanal = await guild.channels.create({
                    name: `🎫-${tur}-${user.username}`,
                    type: ChannelType.GuildText,
                    parent: TICKET_AYARLARI.kategoriID || null,
                    topic: `Ticket:${user.id}`,
                    permissionOverwrites: izinler
                });

                const butonlar = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('ticket_sahiplen').setLabel('Sahiplen').setEmoji('🙋‍♂️').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId('ticket_kapat').setLabel('Kapat').setEmoji('🔒').setStyle(ButtonStyle.Danger)
                );

                await kanal.send({
                    content: `${user} | <@&${TICKET_AYARLARI.yetkiliAlimRolID}>`,
                    embeds: [
                        new EmbedBuilder()
                            .setColor('#2ecc71')
                            .setTitle(`🎫 ${tur.toUpperCase()} Talebi`)
                            .setDescription(`Hoş geldin ${user}! Talebini buraya yazabilirsin, yetkililer birazdan ilgilenecektir.`)
                    ],
                    components: [butonlar]
                });

                await interaction.editReply({ content: `✅ Odan açıldı: ${kanal}` });
            } catch (err) {
                await interaction.editReply({ content: '❌ Oda açılamadı. Botun "Kanalları Yönet" yetkisini kontrol edin.' });
            }
        }

        if (interaction.isButton() && interaction.customId === 'ticket_sahiplen') {
            await interaction.reply({ content: `🛡️ Bu talep **${interaction.user}** tarafından devralındı!` });
        }

        if (interaction.isButton() && interaction.customId === 'ticket_kapat') {
            await interaction.reply('🔒 **Oda 3 saniye içinde siliniyor...**');
            setTimeout(() => interaction.channel.delete().catch(() => {}), 3000);
        }
    });
};
