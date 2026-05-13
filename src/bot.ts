import { Bot, Context, Keyboard } from "grammy";
import * as dotenv from "dotenv";

dotenv.config();

const BOT_TOKEN = process.env.BOT_TOKEN;
const GROUP_CHAT_ID = process.env.GROUP_CHAT_ID;

if (!BOT_TOKEN) {
  console.error(
    "Ошибка: не задан BOT_TOKEN. Создай файл .env на основе .env.example и вставь туда токен от BotFather."
  );
  process.exit(1);
}

if (!GROUP_CHAT_ID) {
  console.warn(
    "Внимание: переменная GROUP_CHAT_ID не задана в .env. Пока это не критично, но позже она понадобится для постов в общий чат."
  );
}

const BUTTON_QUEST = "Квест и знак 🤍";
const BUTTON_ZEN = "Дзен в буквах 💚";
const BUTTON_MASTERMIND = "Мастермайнд 💛";
const BUTTON_TEA_KARMA = "Чай-карма 💙";
const BUTTON_SETTINGS = "Настройки";

const mainMenu = new Keyboard()
  .text(BUTTON_QUEST)
  .text(BUTTON_ZEN)
  .row()
  .text(BUTTON_MASTERMIND)
  .text(BUTTON_TEA_KARMA)
  .row()
  .text(BUTTON_SETTINGS)
  .resized();

const bot = new Bot(BOT_TOKEN);

async function replyToUserInPrivate(ctx: Context, text: string): Promise<void> {
  if (ctx.chat?.type === "private") {
    await ctx.reply(text);
    return;
  }
  const userId = ctx.from?.id;
  if (userId !== undefined) {
    try {
      await ctx.api.sendMessage(userId, text);
      return;
    } catch {
      // не удалось написать в личку — ответим в том же чате, откуда пришла команда
    }
  }
  await ctx.reply(text);
}

bot.command("start", async (ctx) => {
  const userName = ctx.from?.first_name ?? "друг";
  await ctx.reply(
    `Ни хао, ${userName}\n` +
      "Я Neuromonk. Давай поиграем в жизнь:\n" +
      "Можно пройти квесты и получить знак 🤍\n" +
      "Можно записаться на чайный мастермайнд 💛\n" +
      "Можно узнать мудрую мудрость и прошеный совет 💚\n" +
      "Увидеть рейтинг который ничего не значит, но что-то даёт 💙",
    { reply_markup: mainMenu }
  );
});

bot.command("chatid", async (ctx) => {
  const chatType = ctx.chat?.type;
  if (chatType === "group" || chatType === "supergroup") {
    await ctx.reply(`ID этого чата: ${ctx.chat.id}`);
  } else {
    await ctx.reply(
      "Эту команду нужно отправить в группе, которую мы хотим использовать как общий чат."
    );
  }
});

bot.command("testpost", async (ctx) => {
  const groupChatId = GROUP_CHAT_ID?.trim();
  if (!groupChatId) {
    await replyToUserInPrivate(
      ctx,
      "GROUP_CHAT_ID не задан. Сначала добавь его в .env."
    );
    return;
  }
  try {
    await ctx.api.sendMessage(
      groupChatId,
      "🍵 Тестовый пост Neuromonk: чай-карма скоро проснется."
    );
    await replyToUserInPrivate(ctx, "Тестовый пост отправлен в общий чат.");
  } catch (err) {
    console.error("testpost: не удалось отправить в GROUP_CHAT_ID:", err);
    await replyToUserInPrivate(
      ctx,
      "Не получилось отправить пост в общий чат. Проверь, что бот добавлен в группу и является админом."
    );
  }
});

bot.hears(BUTTON_QUEST, async (ctx) => {
  await ctx.reply("Раздел «Квест и знак» скоро будет готов");
});

bot.hears(BUTTON_ZEN, async (ctx) => {
  await ctx.reply("Раздел «Дзен в буквах» скоро будет готов");
});

bot.hears(BUTTON_MASTERMIND, async (ctx) => {
  await ctx.reply("Раздел «Мастермайнд» скоро будет готов");
});

bot.hears(BUTTON_TEA_KARMA, async (ctx) => {
  await ctx.reply(
    "Тут будет лидерборд чай-кармы: баллы и уровни участников. Скоро будет готов 💙"
  );
});

bot.hears(BUTTON_SETTINGS, async (ctx) => {
  await ctx.reply("Настройки скоро будут готовы");
});

/** Подсказка, если в личке написали «тест-пост» без слэша — обычное сообщение бот не считает командой. */
bot.on("message:text", async (ctx, next) => {
  if (ctx.chat?.type !== "private") {
    await next();
    return;
  }
  const raw = ctx.message.text.trim().toLowerCase();
  if (raw !== "тест-пост" && raw !== "тест пост" && raw !== "testpost") {
    await next();
    return;
  }
  await ctx.reply(
    "Команда должна начинаться со слэша / — иначе Telegram не передаёт её боту как команду.\n\n" +
      "Отправь так:\n\n/testpost"
  );
});

bot.catch((err) => {
  console.error("Ошибка в боте:", err);
});

async function main() {
  console.log("Neuromonk-бот запускается...");
  await bot.start({
    onStart: (info) => {
      console.log(`Бот @${info.username} успешно запущен (polling).`);
    },
  });
}

main();
