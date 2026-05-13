import { Bot, Context, InlineKeyboard, Keyboard } from "grammy";
import * as dotenv from "dotenv";
import {
  clearActiveQuest,
  getOrCreateUser,
  takeQuest,
  UserIdentity,
} from "./storage";
import { QUESTS } from "./quests";

const TAKE_QUEST_CALLBACK = "take_quest";
const takeQuestKeyboard = new InlineKeyboard().text(
  "🎲 Взять квест",
  TAKE_QUEST_CALLBACK
);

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

function identityFromCtx(ctx: Context): UserIdentity | undefined {
  if (!ctx.from) return undefined;
  return {
    id: ctx.from.id,
    firstName: ctx.from.first_name,
    username: ctx.from.username ?? null,
  };
}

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
  const identity = identityFromCtx(ctx);
  if (identity) {
    getOrCreateUser(identity);
  }
  const userName = identity?.firstName ?? "друг";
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

bot.command("dropquest", async (ctx) => {
  const identity = identityFromCtx(ctx);
  if (!identity) {
    await ctx.reply("Не удалось определить пользователя.");
    return;
  }
  const user = getOrCreateUser(identity);
  if (!user.activeQuest) {
    await ctx.reply("У тебя нет активного квеста — можно сразу брать новый.");
    return;
  }
  const droppedTitle = user.activeQuest.title;
  clearActiveQuest(identity.id);
  await ctx.reply(
    `Активный квест «${droppedTitle}» отменён.\n` +
      "Чай-карма не списывается — она уже твоя.\n\n" +
      "Теперь можно взять новый квест через «Квест и знак 🤍»."
  );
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
  const identity = identityFromCtx(ctx);
  if (!identity) {
    await ctx.reply("Не удалось определить пользователя. Попробуй ещё раз.");
    return;
  }
  const user = getOrCreateUser(identity);
  const header =
    "🤍 Квест и знак\n\n" +
    `Твоя чай-карма: ${user.karmaPoints}\n` +
    `Уровень: ${user.level}\n\n`;
  const body = user.activeQuest
    ? `Активный квест:\n${user.activeQuest.title}\n\n${user.activeQuest.description}`
    : "Активного квеста нет.\nМожно взять новый.";
  await ctx.reply(header + body, { reply_markup: takeQuestKeyboard });
});

bot.callbackQuery(TAKE_QUEST_CALLBACK, async (ctx) => {
  await ctx.answerCallbackQuery();
  const identity = identityFromCtx(ctx);
  if (!identity) {
    await ctx.reply("Не удалось определить пользователя. Попробуй ещё раз.");
    return;
  }
  getOrCreateUser(identity);
  const result = takeQuest(identity.id, QUESTS);

  if (!result.ok && result.reason === "already_has_quest") {
    const active = result.user.activeQuest!;
    await ctx.reply(
      "У тебя уже есть активный квест:\n\n" +
        `${active.title}\n\n` +
        `${active.description}\n\n` +
        "Сначала сдай его."
    );
    return;
  }
  if (!result.ok && result.reason === "all_quests_done") {
    await ctx.reply(
      "🧘 Ой квесты закончились.\n\n" +
        "Иногда путь заканчивается не новым квестом, а тем, что ты наконец перестаешь тыкать в кнопку\n" +
        "Сделай вдох\n" +
        "Посмотри на людей\n" +
        "Возможно, главный квест уже происходит вокруг\n" +
        "И да...это было круто"
    );
    return;
  }
  if (!result.ok) {
    await ctx.reply("Не удалось выдать квест. Попробуй ещё раз.");
    return;
  }

  const { user, quest, kind } = result;

  if (kind === "first") {
    await ctx.reply(
      "🎲 Твой первый квест:\n\n" +
        `${quest.title}\n\n` +
        `${quest.description}\n\n` +
        "+1 чай-карма за вход в чайное поле.\n" +
        "Дальше баллы будут начисляться только за выполнение."
    );
  } else {
    await ctx.reply(
      "🎲 Твой новый квест:\n\n" +
        `${quest.title}\n\n` +
        `${quest.description}\n\n` +
        "Баллы начислятся после выполнения."
    );
  }

  const groupChatId = GROUP_CHAT_ID?.trim();
  if (!groupChatId) {
    await ctx.reply(
      "Квест выдан, но пост в общий чат не отправился. Проверь GROUP_CHAT_ID."
    );
    return;
  }
  const publicText =
    kind === "first"
      ? `🤍 ${user.firstName} вошел в игру и взял первый квест. ` +
        "+1 чай-карма за смелость. " +
        `Теперь у него: ${user.karmaPoints}. ` +
        `Уровень: ${user.level}.`
      : `🤍 ${user.firstName} взял новый квест. Круто 💪`;
  try {
    await ctx.api.sendMessage(groupChatId, publicText);
  } catch (err) {
    console.error("take_quest: не удалось запостить в общий чат:", err);
    await ctx.reply(
      "Квест выдан, но пост в общий чат не отправился. Проверь GROUP_CHAT_ID."
    );
  }
});

bot.hears(BUTTON_ZEN, async (ctx) => {
  await ctx.reply(
    "💚 Дзен в буквах\n\n" +
      "Скоро здесь можно будет задать вопрос Neuromonk и получить ответ в стиле чайного монаха."
  );
});

bot.hears(BUTTON_MASTERMIND, async (ctx) => {
  await ctx.reply(
    "💛 Мастермайнд\n\n" +
      "Скоро здесь можно будет записаться на один из двух чайных мастермайндов."
  );
});

bot.hears(BUTTON_TEA_KARMA, async (ctx) => {
  await ctx.reply(
    "💙 Чай-карма\n\n" +
      "Скоро здесь будет лидерборд: участники, баллы и уровни."
  );
});

bot.hears(BUTTON_SETTINGS, async (ctx) => {
  await ctx.reply("Настройки скоро будут готовы.");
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
