import { Bot, Keyboard } from "grammy";
import * as dotenv from "dotenv";

dotenv.config();

const BOT_TOKEN = process.env.BOT_TOKEN;

if (!BOT_TOKEN) {
  console.error(
    "Ошибка: не задан BOT_TOKEN. Создай файл .env на основе .env.example и вставь туда токен от BotFather."
  );
  process.exit(1);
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
