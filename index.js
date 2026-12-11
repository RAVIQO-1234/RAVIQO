const {
  Client,
  GatewayIntentBits,
  ActivityType,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder
} = require("discord.js");

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

if (!TOKEN || !CLIENT_ID || !GUILD_ID) {
  throw new Error("Brakuje DISCORD_TOKEN, CLIENT_ID lub GUILD_ID!");
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

const purple = 0x9146FF;

// KOMENDY

const commands = [
  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Banuje użytkownika")
    .addUserOption(o =>
      o.setName("uzytkownik")
        .setDescription("Osoba do zbanowania")
        .setRequired(true))
    .addStringOption(o =>
      o.setName("powod")
        .setDescription("Powód bana")
        .setMaxLength(500))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("mute")
    .setDescription("Wycisza użytkownika")
    .addUserOption(o =>
      o.setName("uzytkownik")
        .setDescription("Osoba do wyciszenia")
        .setRequired(true))
    .addIntegerOption(o =>
      o.setName("minuty")
        .setDescription("Czas wyciszenia w minutach")
        .setMinValue(1)
        .setMaxValue(40320)
        .setRequired(true))
    .addStringOption(o =>
      o.setName("powod")
        .setDescription("Powód wyciszenia")
        .setMaxLength(500))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("ogloszenie")
    .setDescription("Publikuje ogłoszenie RAVIQO")
    .addStringOption(o =>
      o.setName("tytul")
        .setDescription("Tytuł ogłoszenia")
        .setMaxLength(256)
        .setRequired(true))
    .addStringOption(o =>
      o.setName("tresc")
        .setDescription("Treść ogłoszenia")
        .setMaxLength(4000)
        .setRequired(true))
    .addChannelOption(o =>
      o.setName("kanal")
        .setDescription("Kanał publikacji")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("aktualizacje")
    .setDescription("Publikuje aktualizację RAVIQO")
    .addStringOption(o =>
      o.setName("wersja")
        .setDescription("Numer wersji")
        .setMaxLength(50)
        .setRequired(true))
    .addStringOption(o =>
      o.setName("opis")
        .setDescription("Opis aktualizacji")
        .setMaxLength(4000)
        .setRequired(true))
    .addChannelOption(o =>
      o.setName("kanal")
        .setDescription("Kanał publikacji")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  // NOWA KOMENDA REGULAMIN

  new SlashCommandBuilder()
    .setName("regulamin")
    .setDescription("Publikuje własny regulamin serwera")
    .addStringOption(o =>
      o.setName("tytul")
        .setDescription("Tytuł regulaminu")
        .setMaxLength(256)
        .setRequired(true))
    .addStringOption(o =>
      o.setName("tresc")
        .setDescription("Wpisz własny regulamin")
        .setMaxLength(4000)
        .setRequired(true))
    .addChannelOption(o =>
      o.setName("kanal")
        .setDescription("Kanał, na którym opublikować regulamin")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("wiadomosc")
    .setDescription("Wysyła własną wiadomość")
    .addStringOption(o =>
      o.setName("tresc")
        .setDescription("Treść wiadomości")
        .setMaxLength(2000)
        .setRequired(true))
    .addChannelOption(o =>
      o.setName("kanal")
        .setDescription("Kanał wiadomości")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("pomoc")
    .setDescription("Pokazuje komendy RAVIQO")
].map(command => command.toJSON());

// REJESTRACJA KOMEND

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: commands }
  );

  console.log("Komendy RAVIQO zostały zarejestrowane!");
}

// SPRAWDZANIE RANG

async function checkTarget(interaction, target) {
  const guild = interaction.guild;
  const moderator = await guild.members.fetch(interaction.user.id);
  const botMember = await guild.members.fetchMe();

  if (target.id === interaction.user.id) {
    return "Nie możesz wybrać samego siebie!";
  }

  if (target.id === client.user.id) {
    return "Nie możesz wybrać bota!";
  }

  if (target.id === guild.ownerId) {
    return "Nie możesz moderować właściciela serwera!";
  }

  if (
    interaction.user.id !== guild.ownerId &&
    target.roles.highest.comparePositionTo(moderator.roles.highest) >= 0
  ) {
    return "Ta osoba ma równą lub wyższą rangę od Ciebie!";
  }

  if (
    target.roles.highest.comparePositionTo(botMember.roles.highest) >= 0
  ) {
    return "Ranga bota jest za nisko!";
  }

  return null;
}

// OBSŁUGA KOMEND

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  try {
    const { commandName } = interaction;

    if (!interaction.guild) {
      return interaction.reply({
        content: "Ta komenda działa tylko na serwerze!",
        ephemeral: true
      });
    }

    // BAN

    if (commandName === "ban") {
      const user = interaction.options.getUser("uzytkownik");
      const target = await interaction.guild.members
        .fetch(user.id).catch(() => null);

      if (!target) {
        return interaction.reply({
          content: "Nie znaleziono użytkownika na serwerze.",
          ephemeral: true
        });
      }

      const problem = await checkTarget(interaction, target);
      if (problem) {
        return interaction.reply({ content: problem, ephemeral: true });
      }

      const reason = interaction.options.getString("powod") ||
        "Nie podano powodu";

      await target.ban({ reason });

      return interaction.reply({
        content: `🔨 ${user.tag} został zbanowany!\nPowód: ${reason}`
      });
    }

    // MUTE

    if (commandName === "mute") {
      const user = interaction.options.getUser("uzytkownik");
      const minutes = interaction.options.getInteger("minuty");
      const target = await interaction.guild.members
        .fetch(user.id).catch(() => null);

      if (!target) {
        return interaction.reply({
          content: "Nie znaleziono użytkownika.",
          ephemeral: true
        });
      }

      const problem = await checkTarget(interaction, target);
      if (problem) {
        return interaction.reply({ content: problem, ephemeral: true });
      }

      const reason = interaction.options.getString("powod") ||
        "Nie podano powodu";

      await target.timeout(minutes * 60 * 1000, reason);

      return interaction.reply({
        content: `🔇 ${user.tag} został wyciszony na ${minutes} minut.\nPowód: ${reason}`
      });
    }

    // OGLOSZENIE

    if (commandName === "ogloszenie") {
      const title = interaction.options.getString("tytul");
      const text = interaction.options.getString("tresc");
      const channel = interaction.options.getChannel("kanal");

      const embed = new EmbedBuilder()
        .setColor(purple)
        .setTitle(`📢 ${title}`)
        .setDescription(text)
        .setFooter({ text: "RAVIQO BOT • Ogłoszenie" })
        .setTimestamp();

      await channel.send({
        embeds: [embed],
        allowedMentions: { parse: [] }
      });

      return interaction.reply({
        content: "✅ Ogłoszenie zostało opublikowane!",
        ephemeral: true
      });
    }

    // REGULAMIN

    if (commandName === "regulamin") {
      const title = interaction.options.getString("tytul");
      const text = interaction.options.getString("tresc");
      const channel = interaction.options.getChannel("kanal");

      const embed = new EmbedBuilder()
        .setColor(purple)
        .setTitle(`📜 ${title}`)
        .setDescription(text)
        .setFooter({ text: "RAVIQO BOT • Regulamin serwera" })
        .setTimestamp();

      await channel.send({
        embeds: [embed],
        allowedMentions: { parse: [] }
      });

      return interaction.reply({
        content: "✅ Regulamin został opublikowany!",
        ephemeral: true
      });
    }

    // AKTUALIZACJE

    if (commandName === "aktualizacje") {
      const version = interaction.options.getString("wersja");
      const description = interaction.options.getString("opis");
      const channel = interaction.options.getChannel("kanal");

      const embed = new EmbedBuilder()
        .setColor(purple)
        .setTitle("🔧 AKTUALIZACJA RAVIQO")
        .setDescription(description)
        .addFields({
          name: "📦 Wersja",
          value: version
        })
        .setFooter({ text: "RAVIQO BOT • Aktualizacje" })
        .setTimestamp();

      await channel.send({ embeds: [embed] });

      return interaction.reply({
        content: "✅ Aktualizacja została wysłana!",
        ephemeral: true
      });
    }

    // WIADOMOSC

    if (commandName === "wiadomosc") {
      const text = interaction.options.getString("tresc");
      const channel = interaction.options.getChannel("kanal");

      await channel.send({
        content: text,
        allowedMentions: { parse: [] }
      });

      return interaction.reply({
        content: "✅ Wiadomość wysłana!",
        ephemeral: true
      });
    }

    // POMOC

    if (commandName === "pomoc") {
      const embed = new EmbedBuilder()
        .setColor(purple)
        .setTitle("🤖 RAVIQO BOT • POMOC")
        .setDescription(
          "**Komendy moderacyjne:**\n" +
          "`/ban` – banowanie użytkownika\n" +
          "`/mute` – wyciszanie użytkownika\n\n" +
          "**Komendy serwera:**\n" +
          "`/ogloszenie` – publikowanie ogłoszeń\n" +
          "`/regulamin` – publikowanie regulaminu\n" +
          "`/aktualizacje` – publikowanie aktualizacji\n" +
          "`/wiadomosc` – własna wiadomość\n" +
          "`/pomoc` – lista komend"
        )
        .setFooter({ text: "RAVIQO • Twój serwer, Twoje zasady" });

      return interaction.reply({
        embeds: [embed],
        ephemeral: true
      });
    }

  } catch (error) {
    console.error("Błąd komendy:", error);

    const message = {
      content: "❌ Wystąpił błąd. Sprawdź uprawnienia bota i hierarchię rang.",
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(message).catch(() => {});
    } else {
      await interaction.reply(message).catch(() => {});
    }
  }
});

// STATUS I URUCHOMIENIE

client.once("ready", () => {
  console.log(`💜 RAVIQO ONLINE jako ${client.user.tag}`);

  client.user.setPresence({
    status: "dnd",
    activities: [{
      name: "RAVIQO • /pomoc",
      type: ActivityType.Watching
    }]
  });
});

async function start() {
  await registerCommands();
  await client.login(TOKEN);
}

start().catch(error => {
  console.error("Nie udało się uruchomić RAVIQO:", error);
  process.exit(1);
});

