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
    kayitKanalID: '1582834787977265366',
    genelSohbetID: '1578089378411188412',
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

// TÜM KANALLARI VE ROLLERİ TEMİZ ŞEKİLDE AYARLAYAN SİSTEM
async function izinleriOtomatikAyarla(guild) {
    try {
        const uyeRol = guild.roles.cache.get(AYARLAR.uyeRolID);
        if (!uyeRol) {
            console.log('HATA: uyeRolID bulunamadı!');
            return;
        }

        // 1. @everyone kanal görmeyi kapatır, Üye rolü açar (Böylece Üye rolü olan TÜM kanalları görür)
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

        // 2. Sadece #kayıt kanalını kayıtsızlara açıp Üye rolüne kapatır
        const kayitKanali = guild.channels.cache.get(AYARLAR.kayitKanalID);
        if (kayitKanali) {
            await kayitKanali.permissionOverwrites.set([
                { id: guild.roles.everyone.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
                { id: uyeRol.id, deny: [PermissionsBitField.Flags.ViewChannel] }
            ]).catch(() => {});
        }

        console.log(`${guild.name} için Üye rolüne tüm kanallar açıldı!`);
    } catch (err) {
        console.log('İzin ayarlama hatası:', err.message);
    }
}


// SLASH (/) KOMUTLARINI TANIMLAMA
const slashKomutlari = [
    new SlashCommandBuilder().setName('kayıt').setDescription('Sunucuya kayıt olmanızı sağlar ve tüm kanalları açar.'),
    new SlashCommandBuilder().setName('yardım').setDescription('Butonlu yardım ve komut menüsünü açar.'),
    new SlashCommandBuilder().setName('sıralama').setDescription('En çok mesaj atan ve seste duran ilk 5 kişiyi gösterir.'),
    new SlashCommandBuilder().setName('profil').setDescription('Mesaj ve ses istatistiklerinizi gösterir.').addUserOption(o => o.setName('üye').setDescription('İstatistiğine bakılacak üye')),
    new SlashCommandBuilder().setName('say').setDescription('Sunucudaki toplam ve seste olan üye sayısını gösterir.'),
    new SlashCommandBuilder().setName('lock').setDescription('Bulunduğunuz kanalı mesaj gönderimine kilitler.'),
    new SlashCommandBuilder().setName('unlock').setDescription('Kilitli olan kanalı tekrar mesaj gönderimine açar.'),
    new SlashCommandBuilder().setName('sil').setDescription('Belirtilen sayıda mesajı temizler.').addIntegerOption(o => o.setName('miktar').setDescription('1-100 arası sayı').setRequired(true)),
    new SlashCommandBuilder().setName('at').setDescription('Etiketlenen üyeyi sunucudan atar.').addUserOption(o => o.setName('üye').setDescription('Atılacak üye').setRequired(true)).addStringOption(o => o.setName('sebep').setDescription('Atılma sebebi')),
    new SlashCommandBuilder().setName('engelle').setDescription('Etiketlenen üyeyi sunucudan yasaklar.').addUserOption(o => o.setName('üye').setDescription('Yasaklanacak üye').setRequired(true)).addStringOption(o => o.setName('sebep').setDescription('Yasaklanma sebebi')),
    new SlashCommandBuilder().setName('zamanaşımı').setDescription('Üyeye dakika cinsinden zaman aşımı uygular.').addUserOption(o => o.setName('üye').setDescription('Susturulacak üye').setRequired(true)).addIntegerOption(o => o.setName('dakika').setDescription('Kaç dakika').setRequired(true)),
    new SlashCommandBuilder().setName('rolver').setDescription('Üyeye rol verir.').addUserOption(o => o.setName('üye').setDescription('Üye').setRequired(true)).addRoleOption(o => o.setName('rol').setDescription('Verilecek rol').setRequired(true)),
    new SlashCommandBuilder().setName('rolal').setDescription('Üyeden rol alır.').addUserOption(o => o.setName('üye').setDescription('Üye').setRequired(true)).addRoleOption(o => o.setName('rol').setDescription('Alınacak rol').setRequired(true)),
    new SlashCommandBuilder().setName('duyuru').setDescription('Embed kutusu içinde duyuru yapar.').addStringOption(o => o.setName('mesaj').setDescription('Duyuru metni').setRequired(true))
];

client.once('ready', async () => {
    console.log(`${client.user.tag} başarıyla giriş yaptı!`);
    client.user.setActivity('/yardım | !yardım');

    // Slash (/) komutlarını Discord'a otomatik yükler
    await client.application.commands.set(slashKomutlari).catch(console.error);

    for (const [, guild] of client.guilds.cache) {
        await izinleriOtomatikAyarla(guild);
    }
});

client.on('channelCreate', async (channel) => {
    if (channel.guild) await izinleriOtomatikAyarla(channel.guild);
});
client.on('guildMemberAdd', async (member) => {
    const kayitsizRol = member.guild.roles.cache.get(AYARLAR.kayitsizRolID);
    if (kayitsizRol) await member.roles.add(kayitsizRol).catch(() => {});

    const kayitKanal = member.guild.channels.cache.get(AYARLAR.kayitKanalID);
    if (kayitKanal) {
        kayitKanal.send(`👋 Hoş geldin ${member}! Kanalları görebilmek için lütfen buraya **\`!kayıt\`** veya **\`/kayıt\`** yaz.`);
    }

    const dmEmbed = new EmbedBuilder()
        .setColor('#5865F2')
        .setTitle(`👋 ${member.guild.name} Sunucusuna Hoş Geldin!`)
        .setDescription(
            `Sunucumuza katıldığın için teşekkürler! Tüm kanalları açmak için <#${AYARLAR.kayitKanalID}> kanalına **\`!kayıt\`** veya **\`/kayıt\`** yazman yeterli.\n\n` +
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

// ORTAK YARDIM MENÜSÜ OLUŞTURUCU (HEM ! HEM / İÇİN)
function yardimMesajiOlustur(guild, user) {
    const anaEmbed = new EmbedBuilder()
        .setColor('#5865F2')
        .setAuthor({ name: `${guild.name} • Yönetim & Kayıt Merkezi`, iconURL: guild.iconURL({ dynamic: true }) })
        .setThumbnail(client.user.displayAvatarURL({ dynamic: true }))
        .setDescription(
            `Merhaba ${user}! 👋 Sunucudaki tüm komutları hem **\`!\`** hem de **\`/\` (Slash)** olarak kullanabilirsin.\n\n` +
            `> 🛡️ **Aktif Sistemler:** Otomatik Kanal İzni, Kayıt, Sıralama, Lock/Unlock, Reklam & Küfür Koruması\n` +
            `> ⚡ **Durum:** \`7/24 Aktif\``
        )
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
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    const { commandName, guild, member, channel, options } = interaction;

    if (commandName === 'kayıt') {
        if (channel.id !== AYARLAR.kayitKanalID) {
            return interaction.reply({ content: `⚠️ Bu komut sadece <#${AYARLAR.kayitKanalID}> kanalında kullanılabilir.`, ephemeral: true });
        }
        if (member.roles.cache.has(AYARLAR.uyeRolID)) {
            return interaction.reply({ content: '✅ Zaten kayıtlısın!', ephemeral: true });
        }

        try {
            await member.roles.remove(AYARLAR.kayitsizRolID).catch(() => {});
            await member.roles.add(AYARLAR.uyeRolID);
            await interaction.reply({ content: '✅ Kaydın tamamlandı! Tüm kanallar açıldı, iyi sohbetler.', ephemeral: true });

            const genelKanal = guild.channels.cache.get(AYARLAR.genelSohbetID);
            if (genelKanal) {
                const hgEmbed = new EmbedBuilder()
                    .setColor('#2ecc71')
                    .setTitle('🎉 Yeni Bir Üye Aramıza Katıldı!')
                    .setDescription(`Hoş geldin ${interaction.user}! Seninle birlikte **${guild.memberCount}** kişi olduk.\n\n📢 **Unutma:** Sunucu **Guild** rozetimizi almayı, profil durumuna **${AYARLAR.durumMetni}** eklemeyi ve **${AYARLAR.sunucuTagi}** tagımızı kullanmayı unutma!`)
                    .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
                    .setTimestamp();
                genelKanal.send({ embeds: [hgEmbed] });
            }
        } catch {
            interaction.reply({ content: '❌ Kayıt hatası! Botun rolünü en üste taşıdığınızdan emin olun.', ephemeral: true });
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
    // ESKİ BOZUK KANAL İZİNLERİNİ TEMİZLEYİP ÜYELERE TÜM KANALLARI AÇAN KOMUT
    else if (command === 'izinleritemizle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ Bu komutu sadece Yöneticiler kullanabilir.');
        }

        const msg = await message.channel.send('⏳ Tüm kanallardaki eski gizleme izinleri temizleniyor, lütfen bekleyin...');
        const uyeRol = message.guild.roles.cache.get(AYARLAR.uyeRolID);

        for (const [, channel] of message.guild.channels.cache) {
            if (channel.id === AYARLAR.kayitKanalID) {
                // Kayıt kanalını kayıtsızlara açık, Üye rolüne kapalı tut
                await channel.permissionOverwrites.set([
                    { id: message.guild.roles.everyone.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages] },
                    ...(uyeRol ? [{ id: uyeRol.id, deny: [PermissionsBitField.Flags.ViewChannel] }] : [])
                ]).catch(() => {});
            } else {
                // Diğer TÜM kanallardaki ve kategorilerdeki özel engelleri siler
                await channel.permissionOverwrites.set([]).catch(() => {});
            }
        }

        // @everyone görmeyi kapat, Üye rolü görmeyi aç
        await message.guild.roles.everyone.setPermissions(
            message.guild.roles.everyone.permissions.remove(PermissionsBitField.Flags.ViewChannel)
        ).catch(() => {});

        if (uyeRol) {
            await uyeRol.setPermissions(
                uyeRol.permissions.add([PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.Connect])
            ).catch(() => {});
        }

        await msg.edit('✅ **Tamamlandı!** Kanallardaki eski kilitler silindi. Artık `Üye` rolüne sahip herkes istisnasız **tüm kanalları** görebilir!');
    }

    else if (commandName === 'sil') {
        if (!member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const miktar = options.getInteger('miktar');
        if (miktar < 1 || miktar > 100) return interaction.reply({ content: '⚠️ 1-100 arası sayı girin.', ephemeral: true });
        await channel.bulkDelete(miktar, true);
        interaction.reply({ content: `🧹 **${miktar}** mesaj temizlendi.`, ephemeral: true });
    }

    else if (commandName === 'at') {
        if (!member.permissions.has(PermissionsBitField.Flags.KickMembers)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedef = options.getMember('üye');
        if (!hedef || !hedef.kickable) return interaction.reply({ content: '❌ Bu kullanıcı atılamıyor.', ephemeral: true });
        await hedef.kick(options.getString('sebep') || 'Sebep yok');
        interaction.reply(`✅ **${hedef.user.tag}** sunucudan atıldı.`);
    }

    else if (commandName === 'engelle') {
        if (!member.permissions.has(PermissionsBitField.Flags.BanMembers)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedef = options.getMember('üye');
        if (!hedef || !hedef.bannable) return interaction.reply({ content: '❌ Bu kullanıcı yasaklanamıyor.', ephemeral: true });
        await hedef.ban({ reason: options.getString('sebep') || 'Sebep yok' });
        interaction.reply(`🔨 **${hedef.user.tag}** sunucudan yasaklandı.`);
    }

    else if (commandName === 'zamanaşımı') {
        if (!member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return interaction.reply({ content: '❌ Yetkiniz yok.', ephemeral: true });
        const hedef = options.getMember('üye');
        const dk = options.getInteger('dakika');
        if (!hedef || !hedef.moderatable) return interaction.reply({ content: '❌ Zaman aşımı uygulanamıyor.', ephemeral: true });
        await hedef.timeout(dk * 60 * 1000);
        interaction.reply(`⏳ **${hedef.user.tag}** **${dk} dakika** susturuldu.`);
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
        const dEmbed = new EmbedBuilder().setColor('#ffaa00').setTitle('📢 Sunucu Duyurusu').setDescription(options.getString('mesaj')).setFooter({ text: `Duyuran: ${interaction.user.tag}` }).setTimestamp();
        await interaction.reply({ content: '✅ Duyuru gönderildi!', ephemeral: true });
        channel.send({ embeds: [dEmbed] });
    }

    else if (commandName === 'sıralama') {
        const topMesaj = [...mesajVerisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c], i) => `**${i + 1}.** <@${id}> — \`${c} mesaj\``).join('\n') || 'Henüz veri yok.';
        const topSes = [...sesVerisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, m], i) => `**${i + 1}.** <@${id}> — \`${m} dakika\``).join('\n') || 'Henüz ses verisi yok.';
        const topEmbed = new EmbedBuilder().setColor('#9b59b6').setTitle(`🏆 ${guild.name} Aktiflik Sıralaması`).addFields({ name: '💬 En Çok Mesaj Atanlar', value: topMesaj }, { name: '🎙️ Seste En Çok Duranlar', value: topSes }).setTimestamp();
        interaction.reply({ embeds: [topEmbed] });
    }

    else if (commandName === 'profil') {
        const hedef = options.getUser('üye') || interaction.user;
        const pEmbed = new EmbedBuilder().setColor('#3498db').setTitle(`📊 ${hedef.username} İstatistikleri`).setThumbnail(hedef.displayAvatarURL({ dynamic: true })).addFields({ name: '💬 Mesaj', value: `${mesajVerisi.get(hedef.id) || 0}`, inline: true }, { name: '🎙️ Ses', value: `${sesVerisi.get(hedef.id) || 0} dk`, inline: true });
        interaction.reply({ embeds: [pEmbed] });
    }

    else if (commandName === 'say') {
        const seste = guild.members.cache.filter(m => m.voice.channel).size;
        interaction.reply({ embeds: [new EmbedBuilder().setColor('#e67e22').setTitle(`📈 ${guild.name} Verileri`).setDescription(`👥 **Toplam Üye:** ${guild.memberCount}\n🎙️ **Seste:** ${seste}`)] });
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
        if (message.channel.id !== AYARLAR.kayitKanalID) return message.reply(`⚠️ Sadece <#${AYARLAR.kayitKanalID}> kanalında kullanılabilir.`);
        if (message.member.roles.cache.has(AYARLAR.uyeRolID)) return message.reply('✅ Zaten kayıtlısın!');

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
        } catch {
            message.reply('❌ Kayıt sırasında hata oluştu. Botun rolünü en üste taşıdığınızdan emin olun.');
        }
    }

    else if (command === 'lock' || command === 'kilitle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const hedefRol = message.guild.roles.cache.get(AYARLAR.uyeRolID) || message.guild.roles.everyone;
        await message.channel.permissionOverwrites.edit(hedefRol, { SendMessages: false });
        await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false });
        message.channel.send('🔒 **Kanal mesaj gönderimine kilitlendi!**');
    }

    else if (command === 'unlock' || command === 'kilitaç') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const hedefRol = message.guild.roles.cache.get(AYARLAR.uyeRolID) || message.guild.roles.everyone;
        await message.channel.permissionOverwrites.edit(hedefRol, { SendMessages: true });
        message.channel.send('🔓 **Kanal kilidi açıldı!**');
    }

    else if (command === 'sıralama' || command === 'top') {
        const topMesaj = [...mesajVerisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, c], i) => `**${i + 1}.** <@${id}> — \`${c} mesaj\``).join('\n') || 'Henüz veri yok.';
        const topSes = [...sesVerisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, m], i) => `**${i + 1}.** <@${id}> — \`${m} dakika\``).join('\n') || 'Henüz ses verisi yok.';
        const topEmbed = new EmbedBuilder().setColor('#9b59b6').setTitle(`🏆 ${message.guild.name} Aktiflik Sıralaması`).addFields({ name: '💬 En Çok Mesaj Atanlar', value: topMesaj }, { name: '🎙️ Seste En Çok Duranlar', value: topSes }).setTimestamp();
        message.channel.send({ embeds: [topEmbed] });
    }

    else if (command === 'profil' || command === 'istatistik') {
        const target = message.mentions.users.first() || message.author;
        const pEmbed = new EmbedBuilder().setColor('#3498db').setTitle(`📊 ${target.username} İstatistikleri`).setThumbnail(target.displayAvatarURL({ dynamic: true })).addFields({ name: '💬 Mesaj', value: `${mesajVerisi.get(target.id) || 0}`, inline: true }, { name: '🎙️ Ses', value: `${sesVerisi.get(target.id) || 0} dk`, inline: true });
        message.channel.send({ embeds: [pEmbed] });
    }

    else if (command === 'say') {
        const seste = message.guild.members.cache.filter(m => m.voice.channel).size;
        message.channel.send({ embeds: [new EmbedBuilder().setColor('#e67e22').setTitle(`📈 ${message.guild.name} Verileri`).setDescription(`👥 **Toplam Üye:** ${message.guild.memberCount}\n🎙️ **Seste:** ${seste}`)] });
    }

    else if (command === 'avatar') {
        const target = message.mentions.users.first() || message.author;
        message.channel.send({ embeds: [new EmbedBuilder().setColor('#1abc9c').setTitle(`🖼️ ${target.username}`).setImage(target.displayAvatarURL({ dynamic: true, size: 1024 }))] });
    }

    else if (command === 'sunucubilgi') {
        message.channel.send({ embeds: [new EmbedBuilder().setColor('#5865F2').setTitle(`🏰 ${message.guild.name}`).setThumbnail(message.guild.iconURL({ dynamic: true })).addFields({ name: '👑 Kurucu', value: `<@${message.guild.ownerId}>`, inline: true }, { name: '👥 Üye', value: `${message.guild.memberCount}`, inline: true })] });
    }
    else if (command === 'duyuru') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return;
        const text = args.join(' ');
        if (!text) return;
        await message.delete().catch(() => {});
        message.channel.send({ embeds: [new EmbedBuilder().setColor('#ffaa00').setTitle('📢 Sunucu Duyurusu').setDescription(text).setFooter({ text: `Duyuran: ${message.author.tag}` }).setTimestamp()] });
    }

    else if (command === 'oylama') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return;
        const soru = args.join(' ');
        if (!soru) return;
        await message.delete().catch(() => {});
        const oyMsg = await message.channel.send({ embeds: [new EmbedBuilder().setColor('#f39c12').setTitle('📊 Yeni Oylama').setDescription(soru)] });
        await oyMsg.react('✅');
        await oyMsg.react('❌');
    }

    else if (command === 'çekiliş') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return;
        const dakika = parseInt(args[0]);
        const odul = args.slice(1).join(' ');
        if (isNaN(dakika) || !odul) return message.reply('⚠️ Kullanım: `!çekiliş <dakika> <ödül>`');
        const cMsg = await message.channel.send({ embeds: [new EmbedBuilder().setColor('#e91e63').setTitle('🎉 ÇEKİLİŞ!').setDescription(`**Ödül:** ${odul}\n**Süre:** ${dakika} dk\nKatılmak için 🎉 tıkla!`)] });
        await cMsg.react('🎉');
        setTimeout(async () => {
            const g = await message.channel.messages.fetch(cMsg.id).catch(() => null);
            if (!g) return;
            const adaylar = (await g.reactions.cache.get('🎉').users.fetch()).filter(u => !u.bot);
            if (adaylar.size === 0) return message.channel.send('❌ Katılım olmadı.');
            message.channel.send(`🎊 Tebrikler ${adaylar.random()}! **${odul}** kazandın!`);
        }, dakika * 60000);
    }

    else if (command === 'uyar') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
        const member = message.mentions.members.first();
        if (!member) return;
        const count = (uyarilar.get(member.id) || 0) + 1;
        uyarilar.set(member.id, count);
        message.channel.send(`⚠️ **${member.user.tag}** uyarıldı! (**${count}/3**)`);
        if (count >= 3 && member.moderatable) {
            await member.timeout(10 * 60 * 1000, '3 Uyarı');
            uyarilar.set(member.id, 0);
            message.channel.send(`🔇 **${member.user.tag}** 3 uyarıdan 10 dk susturuldu!`);
        }
    }

    else if (command === 'at') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) return;
        const member = message.mentions.members.first();
        if (!member || !member.kickable) return;
        await member.kick(args.slice(1).join(' ') || 'Sebep yok');
        message.channel.send(`✅ **${member.user.tag}** atıldı.`);
    }

    else if (command === 'engelle' || command === 'ban') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return;
        const member = message.mentions.members.first();
        if (!member || !member.bannable) return;
        await member.ban({ reason: args.slice(1).join(' ') || 'Sebep yok' });
        message.channel.send(`🔨 **${member.user.tag}** yasaklandı.`);
    }

    else if (command === 'engelkaldir') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers) || !args[0]) return;
        await message.guild.members.unban(args[0]).then(() => message.channel.send(`✅ **${args[0]}** yasağı kaldırıldı.`)).catch(() => {});
    }

    else if (command === 'zamanaşımı' || command === 'sustur') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
        const member = message.mentions.members.first();
        const dk = parseInt(args[1]);
        if (!member || isNaN(dk) || !member.moderatable) return;
        await member.timeout(dk * 60 * 1000);
        message.channel.send(`⏳ **${member.user.tag}** ${dk} dk susturuldu.`);
    }

    else if (command === 'susturmakaldir') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return;
        const member = message.mentions.members.first();
        if (member) await member.timeout(null);
        message.channel.send(`🔊 Susturma kaldırıldı.`);
    }

    else if (command === 'rolver') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) return;
        const member = message.mentions.members.first();
        const role = message.mentions.roles.first();
        if (member && role) await member.roles.add(role).catch(() => {});
        message.channel.send(`✅ Rol verildi.`);
    }

    else if (command === 'rolal') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) return;
        const member = message.mentions.members.first();
        const role = message.mentions.roles.first();
        if (member && role) await member.roles.remove(role).catch(() => {});
        message.channel.send(`✅ Rol alındı.`);
    }

    else if (command === 'sil' || command === 'temizle') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return;
        const amount = parseInt(args[0]);
        if (isNaN(amount) || amount < 1 || amount > 100) return;
        await message.channel.bulkDelete(amount, true);
        const m = await message.channel.send(`🧹 **${amount}** mesaj silindi.`);
        setTimeout(() => m.delete().catch(() => {}), 3000);
    }

    else if (command === 'yavaşmod') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return;
        const sec = parseInt(args[0]);
        if (!isNaN(sec) && sec >= 0) await message.channel.setRateLimitPerUser(sec);
        message.channel.send(`⏱️ Yavaş mod **${sec} sn** yapıldı.`);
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
        const member = message.mentions.members.first();
        if (member?.voice.channel && message.member.voice.channel) {
            await member.voice.setChannel(message.member.voice.channel);
            message.channel.send(`✅ **${member.user.tag}** çekildi.`);
        }
    }

    else if (command === 'yardım') {
        const mesaj = await message.channel.send(yardimMesajiOlustur(message.guild, message.author));
        yardimButonDinleyici(mesaj, message.author.id);
    }
});

// YARDIM BUTONLARINI DİNLEYEN FONKSİYON
function yardimButonDinleyici(mesaj, yazarId) {
    const collector = mesaj.createMessageComponentCollector({ time: 60000 });
    collector.on('collect', async (i) => {
        if (i.user.id !== yazarId) return i.reply({ content: '❌ Bu butonları sadece komutu yazan kullanabilir!', ephemeral: true });

        if (i.customId === 'y_kayit') {
            await i.update({ embeds: [new EmbedBuilder().setColor('#2ecc71').setTitle('🏆 Kayıt & Sıralama (`!` ve `/`)').addFields({ name: '📝 `/kayıt` veya `!kayıt`', value: 'Üyeliği onaylar ve tüm kanalları açar.' }, { name: '🥇 `/sıralama` veya `!sıralama`', value: 'En aktif ilk 5 üyeyi listeler.' }, { name: '📊 `/profil` & `/say`', value: 'Kişisel ve sunucu istatistiklerini gösterir.' })] });
        } else if (i.customId === 'y_mod') {
            await i.update({ embeds: [new EmbedBuilder().setColor('#e74c3c').setTitle('🔨 Moderasyon (`!` ve `/`)').addFields({ name: '👢 `/at` • 🚫 `/engelle` • ⏳ `/zamanaşımı`', value: 'Üye atma, yasaklama ve susturma.' }, { name: '🎭 `/rolver` • `/rolal` • ⚠️ `!uyar`', value: 'Rol yönetimi ve 3 uyarılı otomatik susturma.' })] });
        } else if (i.customId === 'y_kanal') {
            await i.update({ embeds: [new EmbedBuilder().setColor('#3498db').setTitle('🔒 Kanal & Lock (`!` ve `/`)').addFields({ name: '🔒 `/lock` • 🔓 `/unlock`', value: 'Kanalı üyelere kilitler veya kilidini açar.' }, { name: '🧹 `/sil` • 💥 `!nuke` • 🎙️ `!çek`', value: 'Mesaj temizleme, kanal sıfırlama ve sese çekme.' })] });
        } else if (i.customId === 'y_etkinlik') {
            await i.update({ embeds: [new EmbedBuilder().setColor('#9b59b6').setTitle('🎉 Etkinlik & Genel').addFields({ name: '🎁 `!çekiliş <dk> <ödül>` • 📊 `!oylama <soru>`', value: 'Otomatik çekiliş ve tepkili oylama.' }, { name: '📢 `/duyuru` • 🖼️ `!avatar` • 🏰 `!sunucubilgi`', value: 'Duyuru yapma ve bilgi komutları.' })] });
        }
    });
}

client.login(TOKEN);
