const express = require('express');
const { 
    Client, 
    GatewayIntentBits, 
    PermissionsBitField, 
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    SlashCommandBuilder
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
    kayitKanalID: 'KAYIT_KANAL_ID',
    genelSohbetID: 'GENEL_SOHBET_ID',
    kayitsizRolID: 'KAYITSIZ_ROL_ID',
    uyeRolID: 'UYE_ROL_ID',
    sunucuTagi: 'TAGINIZ',
    durumMetni: 'discord.gg/sunucunuz',
    bannerGif: 'https://imgur.com',
    reklamEngel: true,
    kufurEngel: true
};

const YASAKLI_KELIMELER = ['küfür1', 'küfür2'];
const mesajVerisi = new Map();
const sesVerisi = new Map();
const sesGirisZamani = new Map();
const uyarilar = new Map();

async function izinleriDuzenle(guild) {
    try {
        const uyeRol = guild.roles.cache.get(AYARLAR.uyeRolID);
        if (!uyeRol) return;

        await guild.roles.everyone.setPermissions(
            guild.roles.everyone.permissions.remove(PermissionsBitField.Flags.ViewChannel)
        ).catch(() => {});

        await uyeRol.setPermissions(
            uyeRol.permissions.add([
                PermissionsBitField.Flags.ViewChannel,
                PermissionsBitField.Flags.SendMessages,
                PermissionsBitField.Flags.Connect,
                PermissionsBitField.Flags.Speak,
                PermissionsBitField.Flags.ReadMessageHistory
            ])
        ).catch(() => {});

        const kayitKanali = guild.channels.cache.get(AYARLAR.kayitKanalID);
        if (kayitKanali) {
            await kayitKanali.permissionOverwrites.set([
                { id: guild.roles.everyone.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
                { id: uyeRol.id, deny: [PermissionsBitField.Flags.ViewChannel] }
            ]).catch(() => {});
        }
    } catch (err) {
        console.log('İzin hatası:', err.message);
    }
}
const slashKomutlari = [
    new SlashCommandBuilder().setName('kayıt').setDescription('Sunucuya kayıt olmanızı sağlar.'),
    new SlashCommandBuilder().setName('yardım').setDescription('Butonlu yardım menüsünü açar.'),
    new SlashCommandBuilder().setName('sıralama').setDescription('Mesaj ve ses sıralamasını gösterir.'),
    new SlashCommandBuilder().setName('profil').setDescription('İstatistiklerinizi gösterir.').addUserOption(o => o.setName('üye').setDescription('Üye seçin')),
    new SlashCommandBuilder().setName('say').setDescription('Sunucu üye verilerini gösterir.'),
    new SlashCommandBuilder().setName('lock').setDescription('Kanalı mesaj gönderimine kilitler.'),
    new SlashCommandBuilder().setName('unlock').setDescription('Kilitli kanalı açar.'),
    new SlashCommandBuilder().setName('sil').setDescription('Mesajları temizler.').addIntegerOption(o => o.setName('miktar').setDescription('1-100 arası sayı').setRequired(true)),
    new SlashCommandBuilder().setName('at').setDescription('Üyeyi sunucudan atar.').addUserOption(o => o.setName('üye').setDescription('Üye').setRequired(true)),
    new SlashCommandBuilder().setName('engelle').setDescription('Üyeyi yasaklar.').addUserOption(o => o.setName('üye').setDescription('Üye').setRequired(true)),
    new SlashCommandBuilder().setName('zamanaşımı').setDescription('Üyeyi susturur.').addUserOption(o => o.setName('üye').setDescription('Üye').setRequired(true)).addIntegerOption(o => o.setName('dakika').setDescription('Dakika').setRequired(true)),
    new SlashCommandBuilder().setName('rolver').setDescription('Üyeye rol verir.').addUserOption(o => o.setName('üye').setDescription('Üye').setRequired(true)).addRoleOption(o => o.setName('rol').setDescription('Rol').setRequired(true)),
    new SlashCommandBuilder().setName('rolal').setDescription('Üyeden rol alır.').addUserOption(o => o.setName('üye').setDescription('Üye').setRequired(true)).addRoleOption(o => o.setName('rol').setDescription('Rol').setRequired(true)),
    new SlashCommandBuilder().setName('duyuru').setDescription('Duyuru mesajı atar.').addStringOption(o => o.setName('mesaj').setDescription('Metin').setRequired(true))
];

client.once('ready', async () => {
    console.log(`${client.user.tag} başarıyla giriş yaptı!`);
    client.user.setActivity('/yardım | !yardım');
    await client.application.commands.set(slashKomutlari).catch(console.error);

    for (const [, guild] of client.guilds.cache) {
        await izinleriDuzenle(guild);
    }
});

client.on('guildMemberAdd', async (member) => {
    const kayitsizRol = member.guild.roles.cache.get(AYARLAR.kayitsizRolID);
    if (kayitsizRol) await member.roles.add(kayitsizRol).catch(() => {});

    const kayitKanal = member.guild.channels.cache.get(AYARLAR.kayitKanalID);
    if (kayitKanal) {
        kayitKanal.send(`👋 Hoş geldin ${member}! Kanalları görebilmek için buraya **\`!kayıt\`** veya **\`/kayıt\`** yaz.`);
    }

    const dmEmbed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`👋 ${member.guild.name} Sunucusuna Hoş Geldin!`)
        .setDescription(
            `Tüm kanalları açmak için <#${AYARLAR.kayitKanalID}> kanalına **\`!kayıt\`** veya **\`/kayıt\`** yazman yeterli.\n\n` +
            `📌 **Unutma:** İsminin başına **${AYARLAR.sunucuTagi}** tagımızı almayı, profil durumuna **${AYARLAR.durumMetni}** eklemeyi ve sunucu **Guild** rozetimizi kullanmayı unutma!`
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
            const dk = Math.floor((Date.now() - giris) / 60000);
            if (dk > 0) sesVerisi.set(userId, (sesVerisi.get(userId) || 0) + dk);
            sesGirisZamani.delete(userId);
        }
    }
});
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    const { commandName, guild, member, channel, options } = interaction;

    if (commandName === 'kayıt') {
        if (channel.id !== AYARLAR.kayitKanalID) return interaction.reply({ content: `⚠️ Sadece <#${AYARLAR.kayitKanalID}> kanalında kullanılabilir.`, ephemeral: true });
        if (member.roles.cache.has(AYARLAR.uyeRolID)) return interaction.reply({ content: '✅ Zaten kayıtlısın!', ephemeral: true });

        try {
            await member.roles.remove(AYARLAR.kayitsizRolID).catch(() => {});
            await member.roles.add(AYARLAR.uyeRolID);
            await interaction.reply({ content: '✅ Kaydın tamamlandı! Tüm kanallar açıldı.', ephemeral: true });

            const genelKanal = guild.channels.cache.get(AYARLAR.genelSohbetID);
            if (genelKanal) {
                const hgEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle('🎉 Yeni Bir Üye Katıldı!')
                    .setDescription(`Hoş geldin ${interaction.user}! **${guild.memberCount}** kişi olduk.\n\n📢 **Unutma:** **Guild** rozetimizi almayı, durumuna **${AYARLAR.durumMetni}** eklemeyi ve **${AYARLAR.sunucuTagi}** tagımızı kullanmayı unutma!`)
                    .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
                    .setTimestamp();
                genelKanal.send({ embeds: [hgEmbed] });
            }
        } catch {
            interaction.reply({ content: '❌ Rol verilemedi! Botun rolünü en üste taşıyın.', ephemeral: true });
        }
    }

    else if (commandName === 'lock') {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedefRol = guild.roles.cache.get(AYARLAR.uyeRolID) || guild.roles.everyone;
        await channel.permissionOverwrites.edit(hedefRol, { SendMessages: false });
        await channel.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: false });
        interaction.reply('🔒 **Kanal mesaj gönderimine kilitlendi!**');
    }

    else if (commandName === 'unlock') {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedefRol = guild.roles.cache.get(AYARLAR.uyeRolID) || guild.roles.everyone;
        await channel.permissionOverwrites.edit(hedefRol, { SendMessages: true });
        interaction.reply('🔓 **Kanal kilidi açıldı!**');
    }

    else if (commandName === 'sil') {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const miktar = options.getInteger('miktar');
        if (miktar < 1 || miktar > 100) return interaction.reply({ content: '⚠️ 1-100 arası sayı girin.', ephemeral: true });
        await channel.bulkDelete(miktar, true);
        interaction.reply({ content: `🧹 **${miktar}** mesaj silindi.`, ephemeral: true });
    }

    else if (commandName === 'at') {
        if (!member.permissions.has(PermissionsBitField.Flags.KickMembers)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedef = options.getMember('üye');
        if (!hedef || !hedef.kickable) return interaction.reply({ content: '❌ Atılamıyor.', ephemeral: true });
        await hedef.kick();
        interaction.reply(`✅ **${hedef.user.tag}** sunucudan atıldı.`);
    }

    else if (commandName === 'engelle') {
        if (!member.permissions.has(PermissionsBitField.Flags.BanMembers)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedef = options.getMember('üye');
        if (!hedef || !hedef.bannable) return interaction.reply({ content: '❌ Yasaklanamıyor.', ephemeral: true });
        await hedef.ban();
        interaction.reply(`🔨 **${hedef.user.tag}** yasaklandı.`);
    }

    else if (commandName === 'zamanaşımı') {
        if (!member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedef = options.getMember('üye');
        const dk = options.getInteger('dakika');
        if (!hedef || !hedef.moderatable) return interaction.reply({ content: '❌ Susturulamıyor.', ephemeral: true });
        await hedef.timeout(dk * 60 * 1000);
        interaction.reply(`⏳ **${hedef.user.tag}** ${dk} dakika susturuldu.`);
    }

    else if (commandName === 'rolver') {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageRoles)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedef = options.getMember('üye');
        const rol = options.getRole('rol');
        await hedef.roles.add(rol).then(() => interaction.reply(`✅ **${rol.name}** rolü verildi.`)).catch(() => interaction.reply({ content: '❌ Rol verilemedi.', ephemeral: true }));
    }

    else if (commandName === 'rolal') {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageRoles)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedef = options.getMember('üye');
        const rol = options.getRole('rol');
        await hedef.roles.remove(rol).then(() => interaction.reply(`✅ **${rol.name}** rolü alındı.`)).catch(() => interaction.reply({ content: '❌ Rol alınamadı.', ephemeral: true }));
    }

    else if (commandName === 'duyuru') {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        await interaction.reply({ content: '✅ Duyuru gönderildi!', ephemeral: true });
        channel.send({ embeds: [new EmbedBuilder().setColor('#ffaa00').setTitle('📢 Duyuru').setDescription(options.getString('mesaj')).setTimestamp()] });
    }

    else if (commandName === 'sıralama') {
        const topMesaj = [...mesajVerisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c], i) => `**${i + 1}.** <@${id}> — \`${c} mesaj\``).join('\n') || 'Veri yok.';
        const topSes = [...sesVerisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, m], i) => `**${i + 1}.** <@${id}> — \`${m} dk\``).join('\n') || 'Veri yok.';
        interaction.reply({ embeds: [new EmbedBuilder().setColor('#9b59b6').setTitle(`🏆 ${guild.name} Sıralaması`).addFields({ name: '💬 Mesaj', value: topMesaj }, { name: '🎙️ Ses', value: topSes })] });
    }

    else if (commandName === 'profil') {
        const hedef = options.getUser('üye') || interaction.user;
        interaction.reply({ embeds: [new EmbedBuilder().setColor('#3498db').setTitle(`📊 ${hedef.username}`).addFields({ name: '💬 Mesaj', value: `${mesajVerisi.get(hedef.id) || 0}`, inline: true }, { name: '🎙️ Ses', value: `${sesVerisi.get(hedef.id) || 0} dk`, inline: true })] });
    }

    else if (commandName === 'say') {
        const seste = guild.members.cache.filter(m => m.voice.channel).size;
        interaction.reply({ embeds: [new EmbedBuilder().setColor('#e67e22').setTitle(`📈 ${guild.name}`).setDescription(`👥 **Toplam Üye:** ${guild.memberCount}\n🎙️ **Seste:** ${seste}`)] });
    }

    else if (commandName === 'yardım') {
        const mesaj = await interaction.reply({ ...yardimMesajiOlustur(guild, interaction.user), fetchReply: true });
        yardimButonDinleyici(mesaj, interaction.user.id);
    }
});
client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;

    mesajVerisi.set(message.author.id, (mesajVerisi.get(message.author.id) || 0) + 1);

    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
        const content = message.content.toLowerCase();
        if (AYARLAR.reklamEngel && (content.includes('discord.gg/') || content.includes('http://') || content.includes('https://'))) {
            await message.delete().catch(() => {});
            const w = await message.channel.send(`🚫 ${message.author}, link yasak!`);
            return setTimeout(() => w.delete().catch(() => {}), 3000);
        }
        if (AYARLAR.kufurEngel && YASAKLI_KELIMELER.some(k => content.includes(k))) {
            await message.delete().catch(() => {});
            const w = await message.channel.send(`🤬 ${message.author}, argo yasak!`);
            return setTimeout(() => w.delete().catch(() => {}), 3000);
        }
    }

    if (!message.content.startsWith(PREFIX)) return;
    const args = message.content.slice(PREFIX.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    if (command === 'kayıt' || command === 'kayit') {
        if (message.channel.id !== AYARLAR.kayitKanalID) return message.reply(`⚠️ Sadece <#${AYARLAR.kayitKanalID}> kanalında kullanılabilir.`);
        if (message.member.roles.cache.has(AYARLAR.uyeRolID)) return message.reply('✅ Zaten kayıtlısın!');

        try {
            await message.member.roles.remove(AYARLAR.kayitsizRolID).catch(() => {});
            await message.member.roles.add(AYARLAR.uyeRolID);
            await message.reply('✅ Kaydın tamamlandı! Tüm kanallar açıldı.');

            const genelKanal = message.guild.channels.cache.get(AYARLAR.genelSohbetID);
            if (genelKanal) {
                const hgEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle('🎉 Yeni Bir Üye Katıldı!')
                    .setDescription(`Hoş geldin ${message.author}! **${message.guild.memberCount}** kişi olduk.\n\n📢 **Unutma:** **Guild** rozetimizi almayı, durumuna **${AYARLAR.durumMetni}** eklemeyi ve **${AYARLAR.sunucuTagi}** tagımızı kullanmayı unutma!`)
                    .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
                    .setTimestamp();
                genelKanal.send({ embeds: [hgEmbed] });
            }
        } catch {
            message.reply('❌ Kayıt hatası! Botun rolünü en üste taşıyın.');
        }
    }

    else if (command === 'izinleritemizle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return message.reply('❌ Sadece Yöneticiler kullanabilir.');
        const m = await message.channel.send('⏳ Eski kanal kilitleri temizleniyor, bekleyin...');
        const uyeRol = message.guild.roles.cache.get(AYARLAR.uyeRolID);

        for (const [, ch] of message.guild.channels.cache) {
            if (ch.id === AYARLAR.kayitKanalID) {
                const izinler = [{ id: message.guild.roles.everyone.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] }];
                if (uyeRol) izinler.push({ id: uyeRol.id, deny: [PermissionsBitField.Flags.ViewChannel] });
                await ch.permissionOverwrites.set(izinler).catch(() => {});
            } else {
                await ch.permissionOverwrites.set([]).catch(() => {});
            }
        }
        await izinleriDuzenle(message.guild);
        await m.edit('✅ **Tamamlandı!** Artık `Üye` rolüne sahip herkes tüm kanalları görebilir.');
    }

    else if (command === 'lock' || command === 'kilitle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const hedefRol = message.guild.roles.cache.get(AYARLAR.uyeRolID) || message.guild.roles.everyone;
        await message.channel.permissionOverwrites.edit(hedefRol, { SendMessages: false });
        await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false });
        message.channel.send('🔒 **Kanal kilitlendi!**');
    }

    else if (command === 'unlock' || command === 'kilitaç') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const hedefRol = message.guild.roles.cache.get(AYARLAR.uyeRolID) || message.guild.roles.everyone;
        await message.channel.permissionOverwrites.edit(hedefRol, { SendMessages: true });
        message.channel.send('🔓 **Kanal kilidi açıldı!**');
    }

    else if (command === 'sıralama' || command === 'top') {
        const topMesaj = [...mesajVerisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c], i) => `**${i + 1}.** <@${id}> — \`${c} mesaj\``).join('\n') || 'Veri yok.';
        const topSes = [...sesVerisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, m], i) => `**${i + 1}.** <@${id}> — \`${m} dk\``).join('\n') || 'Veri yok.';
        message.channel.send({ embeds: [new EmbedBuilder().setColor('#9b59b6').setTitle(`🏆 ${message.guild.name} Sıralaması`).addFields({ name: '💬 Mesaj', value: topMesaj }, { name: '🎙️ Ses', value: topSes })] });
    }

    else if (command === 'profil' || command === 'istatistik') {
        const target = message.mentions.users.first() || message.author;
        message.channel.send({ embeds: [new EmbedBuilder().setColor('#3498db').setTitle(`📊 ${target.username}`).addFields({ name: '💬 Mesaj', value: `${mesajVerisi.get(target.id) || 0}`, inline: true }, { name: '🎙️ Ses', value: `${sesVerisi.get(target.id) || 0} dk`, inline: true })] });
    }

    else if (command === 'say') {
        const seste = message.guild.members.cache.filter(m => m.voice.channel).size;
        message.channel.send({ embeds: [new EmbedBuilder().setColor('#e67e22').setTitle(`📈 ${message.guild.name}`).setDescription(`👥 **Toplam Üye:** ${message.guild.memberCount}\n🎙️ **Seste:** ${seste}`)] });
    }
    else if (command === 'duyuru') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages) || !args.length) return;
        await message.delete().catch(() => {});
        message.channel.send({ embeds: [new EmbedBuilder().setColor('#ffaa00').setTitle('📢 Duyuru').setDescription(args.join(' ')).setTimestamp()] });
    }

    else if (command === 'oylama') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages) || !args.length) return;
        await message.delete().catch(() => {});
        const oy = await message.channel.send({ embeds: [new EmbedBuilder().setColor('#f39c12').setTitle('📊 Oylama').setDescription(args.join(' '))] });
        await oy.react('✅');
        await oy.react('❌');
    }

    else if (command === 'çekiliş') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return;
        const dk = parseInt(args[0]);
        const odul = args.slice(1).join(' ');
        if (isNaN(dk) || !odul) return;
        const c = await message.channel.send({ embeds: [new EmbedBuilder().setColor('#e91e63').setTitle('🎉 ÇEKİLİŞ!').setDescription(`**Ödül:** ${odul}\n**Süre:** ${dk} dk`)] });
        await c.react('🎉');
        setTimeout(async () => {
            const g = await message.channel.messages.fetch(c.id).catch(() => null);
            if (!g) return;
            const adaylar = (await g.reactions.cache.get('🎉').users.fetch()).filter(u => !u.bot);
            if (adaylar.size > 0) message.channel.send(`🎊 Tebrikler ${adaylar.random()}! **${odul}** kazandın!`);
        }, dk * 60000);
    }

    else if (command === 'uyar') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
        const m = message.mentions.members.first();
        if (!m) return;
        const c = (uyarilar.get(m.id) || 0) + 1;
        uyarilar.set(m.id, c);
        message.channel.send(`⚠️ **${m.user.tag}** uyarıldı! (**${c}/3**)`);
        if (c >= 3 && m.moderatable) {
            await m.timeout(10 * 60 * 1000);
            uyarilar.set(m.id, 0);
            message.channel.send(`🔇 **${m.user.tag}** 3 uyarıdan 10 dk susturuldu!`);
        }
    }

    else if (command === 'at') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) return;
        const m = message.mentions.members.first();
        if (m?.kickable) { await m.kick(); message.channel.send(`✅ **${m.user.tag}** atıldı.`); }
    }

    else if (command === 'engelle' || command === 'ban') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return;
        const m = message.mentions.members.first();
        if (m?.bannable) { await m.ban(); message.channel.send(`🔨 **${m.user.tag}** yasaklandı.`); }
    }

    else if (command === 'zamanaşımı' || command === 'sustur') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
        const m = message.mentions.members.first();
        const dk = parseInt(args[1]);
        if (m?.moderatable && !isNaN(dk)) { await m.timeout(dk * 60 * 1000); message.channel.send(`⏳ **${m.user.tag}** ${dk} dk susturuldu.`); }
    }

    else if (command === 'rolver') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) return;
        const m = message.mentions.members.first();
        const r = message.mentions.roles.first();
        if (m && r) { await m.roles.add(r).catch(() => {}); message.channel.send(`✅ Rol verildi.`); }
    }

    else if (command === 'rolal') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) return;
        const m = message.mentions.members.first();
        const r = message.mentions.roles.first();
        if (m && r) { await m.roles.remove(r).catch(() => {}); message.channel.send(`✅ Rol alındı.`); }
    }

    else if (command === 'sil' || command === 'temizle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return;
        const a = parseInt(args[0]);
        if (!isNaN(a) && a >= 1 && a <= 100) {
            await message.channel.bulkDelete(a, true);
            const msg = await message.channel.send(`🧹 **${a}** mesaj silindi.`);
            setTimeout(() => msg.delete().catch(() => {}), 3000);
        }
    }

    else if (command === 'nuke') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const pos = message.channel.position;
        const nc = await message.channel.clone();
        await message.channel.delete();
        await nc.setPosition(pos);
        nc.send('💥 **Kanal sıfırlandı!**');
    }

    else if (command === 'çek') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.MoveMembers)) return;
        const m = message.mentions.members.first();
        if (m?.voice.channel && message.member.voice.channel) {
            await m.voice.setChannel(message.member.voice.channel);
            message.channel.send(`✅ **${m.user.tag}** çekildi.`);
        }
    }

    else if (command === 'yardım') {
        const mesaj = await message.channel.send(yardimMesajiOlustur(message.guild, message.author));
        yardimButonDinleyici(mesaj, message.author.id);
    }
});

function yardimMesajiOlustur(guild, user) {
    const anaEmbed = new EmbedBuilder()
        .setColor('#5865F2')
        .setAuthor({ name: `${guild.name} • Yönetim & Kayıt Merkezi`, iconURL: guild.iconURL({ dynamic: true }) })
        .setThumbnail(client.user.displayAvatarURL({ dynamic: true }))
        .setDescription(`Merhaba ${user}! 👋 Komutları hem **\`!\`** hem de **\`/\`** olarak kullanabilirsin.\n\n> 🛡️ **Sistemler:** Kayıt, Sıralama, Lock/Unlock, Moderasyon, Korumalar\n> ⚡ **Durum:** \`7/24 Aktif\``)
        .setImage(AYARLAR.bannerGif)
        .setFooter({ text: `${user.tag} tarafından istendi`, iconURL: user.displayAvatarURL({ dynamic: true }) })
        .setTimestamp();

    const butonlar = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('y_kayit').setLabel('Kayıt & Sıralama').setEmoji('🏆').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('y_mod').setLabel('Moderasyon').setEmoji('🔨').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('y_kanal').setLabel('Kanal & Lock').setEmoji('🔒').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('y_etkinlik').setLabel('Etkinlik & Genel').setEmoji('🎉').setStyle(ButtonStyle.Secondary)
    );

    return { embeds: [anaEmbed], components: [butonlar] };
}

function yardimButonDinleyici(mesaj, yazarId) {
    const collector = mesaj.createMessageComponentCollector({ time: 60000 });
    collector.on('collect', async (i) => {
        if (i.user.id !== yazarId) return i.reply({ content: '❌ Sadece komutu yazan kullanabilir!', ephemeral: true });

        if (i.customId === 'y_kayit') {
            await i.update({ embeds: [new EmbedBuilder().setColor('#2ecc71').setTitle('🏆 Kayıt & Sıralama').addFields({ name: '📝 `/kayıt` • `!kayıt`', value: 'Kayıt olur ve tüm kanalları açar.' }, { name: '🥇 `/sıralama` • `/profil` • `/say`', value: 'Mesaj/ses sıralaması ve istatistikler.' })] });
        } else if (i.customId === 'y_mod') {
            await i.update({ embeds: [new EmbedBuilder().setColor('#e74c3c').setTitle('🔨 Moderasyon').addFields({ name: '👢 `/at` • 🚫 `/engelle` • ⏳ `/zamanaşımı`', value: 'Üye atma, yasaklama ve susturma.' }, { name: '🎭 `/rolver` • `/rolal` • ⚠️ `!uyar`', value: 'Rol yönetimi ve uyarı sistemi.' })] });
        } else if (i.customId === 'y_kanal') {
            await i.update({ embeds: [new EmbedBuilder().setColor('#3498db').setTitle('🔒 Kanal & Lock').addFields({ name: '🔒 `/lock` • 🔓 `/unlock`', value: 'Kanalı kilitler veya kilidini açar.' }, { name: '🔧 `!izinleritemizle` • 🧹 `/sil` • 💥 `!nuke`', value: 'Kanal izinlerini sıfırlar, mesaj siler.' })] });
        } else if (i.customId === 'y_etkinlik') {
            await i.update({ embeds: [new EmbedBuilder().setColor('#9b59b6').setTitle('🎉 Etkinlik & Genel').addFields({ name: '🎁 `!çekiliş` • 📊 `!oylama` • 📢 `/duyuru`', value: 'Çekiliş, oylama ve duyuru komutları.' })] });
        }
    });
}

require('./ticket.js')(client);
require('./ozellikler.js')(client);
require('./ticket.js')(client);
require('./stajyer.js')(client);
require('./ozeloda.js')(client);
client.login(TOKEN);
