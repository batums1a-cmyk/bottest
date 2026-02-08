const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  Events,
  GatewayIntentBits,
  PermissionsBitField,
  REST,
  Routes,
  StringSelectMenuBuilder,
} = require("discord.js");
const dotenv = require("dotenv");

dotenv.config();

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId = process.env.DISCORD_GUILD_ID;
const staffRoleIds = (process.env.TICKET_STAFF_ROLE_IDS || "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

const ticketTypes = [
  {
    key: "help",
    label: "Help",
    description: "Get assistance from the team.",
    parentId: process.env.TICKET_PARENT_HELP,
  },
  {
    key: "inquiry",
    label: "Inquiry",
    description: "Ask a general question.",
    parentId: process.env.TICKET_PARENT_INQUIRY,
  },
  {
    key: "billing",
    label: "Billing",
    description: "Questions about payments or billing.",
    parentId: process.env.TICKET_PARENT_BILLING,
  },
  {
    key: "other",
    label: "Other",
    description: "Anything else.",
    parentId: process.env.TICKET_PARENT_OTHER,
  },
];

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
});

const selectMenu = new StringSelectMenuBuilder()
  .setCustomId("ticket_type_select")
  .setPlaceholder("Select a request type")
  .addOptions(
    ticketTypes.map((type) => ({
      label: type.label,
      value: type.key,
      description: type.description,
    }))
  );

const closeButton = new ButtonBuilder()
  .setCustomId("ticket_close")
  .setLabel("Close Ticket")
  .setStyle(ButtonStyle.Danger);

const registerCommands = async () => {
  if (!token || !clientId || !guildId) {
    throw new Error("Missing DISCORD_TOKEN, DISCORD_CLIENT_ID, or DISCORD_GUILD_ID.");
  }

  const commands = [
    {
      name: "ticket",
      description: "Open a new support ticket.",
    },
  ];

  const rest = new REST({ version: "10" }).setToken(token);
  await rest.put(Routes.applicationGuildCommands(clientId, guildId), {
    body: commands,
  });
};

const buildPermissionOverwrites = (guild, memberId) => {
  const overwrites = [
    {
      id: guild.roles.everyone,
      deny: [PermissionsBitField.Flags.ViewChannel],
    },
    {
      id: memberId,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
      ],
    },
  ];

  staffRoleIds.forEach((roleId) => {
    overwrites.push({
      id: roleId,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.ManageMessages,
      ],
    });
  });

  return overwrites;
};

client.once(Events.ClientReady, async () => {
  await registerCommands();
  console.log(`Logged in as ${client.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isChatInputCommand() && interaction.commandName === "ticket") {
    const row = new ActionRowBuilder().addComponents(selectMenu);
    await interaction.reply({
      content: "Select the type of ticket you want to open:",
      components: [row],
      ephemeral: true,
    });
    return;
  }

  if (interaction.isStringSelectMenu() && interaction.customId === "ticket_type_select") {
    const selectedKey = interaction.values[0];
    const selectedType = ticketTypes.find((type) => type.key === selectedKey);

    if (!selectedType) {
      await interaction.reply({
        content: "That ticket type is not available.",
        ephemeral: true,
      });
      return;
    }

    const guild = interaction.guild;
    const member = interaction.member;

    if (!guild || !member) {
      await interaction.reply({
        content: "Tickets can only be created inside a server.",
        ephemeral: true,
      });
      return;
    }

    const channelName = `ticket-${interaction.user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .slice(0, 90);

    const channel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: selectedType.parentId || null,
      permissionOverwrites: buildPermissionOverwrites(guild, member.user.id),
      topic: `Ticket for ${interaction.user.tag} (${selectedType.label})`,
    });

    const closeRow = new ActionRowBuilder().addComponents(closeButton);

    await channel.send({
      content: `Thanks for reaching out, ${interaction.user}. Our staff will respond soon.\n\nType: **${selectedType.label}**`,
      components: [closeRow],
    });

    await interaction.reply({
      content: `Your ticket has been created: ${channel}.`,
      ephemeral: true,
    });
    return;
  }

  if (interaction.isButton() && interaction.customId === "ticket_close") {
    const channel = interaction.channel;

    if (!channel || channel.type !== ChannelType.GuildText) {
      await interaction.reply({
        content: "This button can only be used inside a ticket channel.",
        ephemeral: true,
      });
      return;
    }

    const hasStaffRole = staffRoleIds.some((roleId) =>
      interaction.member.roles.cache.has(roleId)
    );

    if (!hasStaffRole) {
      await interaction.reply({
        content: "Only staff can close tickets.",
        ephemeral: true,
      });
      return;
    }

    await interaction.reply({
      content: "Closing ticket in 5 seconds...",
    });

    setTimeout(async () => {
      await channel.delete("Ticket closed by staff.");
    }, 5000);
  }
});

client.login(token);
