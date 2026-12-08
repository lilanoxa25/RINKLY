/* eslint-disable no-console */
import "dotenv/config";
import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/** Детерминированный ГПСЧ, чтобы демо-данные были стабильными. */
let seedState = 42;
function random(): number {
  seedState = (seedState * 1664525 + 1013904223) % 4294967296;
  return seedState / 4294967296;
}
function pick<T>(items: T[]): T {
  return items[Math.floor(random() * items.length)];
}
function int(min: number, max: number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

const FIRST_NAMES = [
  "Александр", "Дмитрий", "Максим", "Иван", "Артём", "Никита", "Михаил", "Даниил",
  "Егор", "Кирилл", "Пётр", "Сергей", "Андрей", "Роман", "Павел", "Глеб",
  "Тимур", "Матвей", "Лев", "Степан", "Виктор", "Олег", "Фёдор", "Богдан",
];
const LAST_NAMES = [
  "Соколов", "Ковалёв", "Морозов", "Волков", "Лебедев", "Орлов", "Зайцев", "Смирнов",
  "Кузнецов", "Попов", "Васильев", "Петров", "Новиков", "Фёдоров", "Михайлов", "Белов",
  "Тарасов", "Крылов", "Гусев", "Медведев", "Киселёв", "Ершов", "Панов", "Романов",
];

const season = (() => {
  const now = new Date();
  const start = now.getMonth() + 1 >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}/${String(start + 1).slice(2)}`;
})();

const now = new Date();
function daysFromNow(days: number, hour = 18): Date {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

async function reset() {
  await prisma.activityLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.playerStatistics.deleteMany();
  await prisma.financialTransaction.deleteMany();
  await prisma.match.deleteMany();
  await prisma.training.deleteMany();
  await prisma.player.deleteMany();
  await prisma.team.deleteMany();
  await prisma.coach.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.club.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  if (process.env.SEED_ONLY_IF_EMPTY === "true") {
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      console.log("→ База уже содержит данные, seed пропущен.");
      return;
    }
  }

  console.log("→ Очистка демо-данных…");
  await reset();

  console.log("→ Пользователи и клуб…");
  const seedPassword = process.env.SEED_PASSWORD?.trim() || "demo1234";
  const passwordHash = await bcrypt.hash(seedPassword, 12);

  const owner = await prisma.user.create({
    data: {
      email: "demo@rinkly.app",
      passwordHash,
      firstName: "Артём",
      lastName: "Соколов",
      phone: "+7 999 120-45-10",
      avatarUrl: null,
    },
  });
  const admin = await prisma.user.create({
    data: {
      email: "admin@rinkly.app",
      passwordHash,
      firstName: "Елена",
      lastName: "Волкова",
      phone: "+7 999 220-11-08",
    },
  });
  const coachUser = await prisma.user.create({
    data: {
      email: "coach@rinkly.app",
      passwordHash,
      firstName: "Дмитрий",
      lastName: "Ковалёв",
      phone: "+7 999 310-77-21",
    },
  });
  const playerUser = await prisma.user.create({
    data: {
      email: "player@rinkly.app",
      passwordHash,
      firstName: "Максим",
      lastName: "Орлов",
      phone: "+7 999 410-90-33",
    },
  });

  const club = await prisma.club.create({
    data: {
      name: "Северные Волки",
      slug: "severnye-volki",
      city: "Москва",
      foundedYear: 2014,
      description:
        "Хоккейный клуб «Северные Волки» — профессиональная академия с командами от U10 до взрослого состава.",
      primaryColor: "#4CC2FF",
    },
  });

  await prisma.membership.createMany({
    data: [
      { userId: owner.id, clubId: club.id, role: "OWNER" },
      { userId: admin.id, clubId: club.id, role: "ADMIN" },
      { userId: coachUser.id, clubId: club.id, role: "COACH" },
      { userId: playerUser.id, clubId: club.id, role: "PLAYER" },
    ],
  });

  console.log("→ Тренеры…");
  const headCoach = await prisma.coach.create({
    data: {
      clubId: club.id,
      userId: coachUser.id,
      firstName: "Дмитрий",
      lastName: "Ковалёв",
      email: "coach@rinkly.app",
      phone: "+7 999 310-77-21",
      specialization: "Главный тренер",
      licenseLevel: "PRO",
      experienceYears: 12,
      bio: "Работал в системе «Северстали», специализируется на игре в большинстве.",
    },
  });
  const youthCoach = await prisma.coach.create({
    data: {
      clubId: club.id,
      firstName: "Сергей",
      lastName: "Морозов",
      email: "s.morozov@rinkly.app",
      phone: "+7 999 512-34-19",
      specialization: "Тренер нападения",
      licenseLevel: "A",
      experienceYears: 8,
    },
  });
  const goalieCoach = await prisma.coach.create({
    data: {
      clubId: club.id,
      firstName: "Игорь",
      lastName: "Лебедев",
      email: "i.lebedev@rinkly.app",
      phone: "+7 999 887-21-66",
      specialization: "Тренер вратарей",
      licenseLevel: "B",
      experienceYears: 6,
    },
  });

  console.log("→ Команды…");
  const mainTeam = await prisma.team.create({
    data: {
      clubId: club.id,
      name: "Северные Волки",
      category: "ADULT",
      ageGroup: "18+",
      season,
      color: "#4CC2FF",
      coachId: headCoach.id,
    },
  });
  const u18 = await prisma.team.create({
    data: {
      clubId: club.id,
      name: "Волки U18",
      category: "U18",
      ageGroup: "2008-2009",
      season,
      color: "#3DDC97",
      coachId: youthCoach.id,
    },
  });
  const u16 = await prisma.team.create({
    data: {
      clubId: club.id,
      name: "Волки U16",
      category: "U16",
      ageGroup: "2010-2011",
      season,
      color: "#F5B544",
      coachId: goalieCoach.id,
    },
  });

  console.log("→ Игроки…");
  const positions: ("GOALIE" | "DEFENSE" | "FORWARD")[] = [
    "GOALIE", "GOALIE", "DEFENSE", "DEFENSE", "DEFENSE", "DEFENSE", "DEFENSE", "DEFENSE",
    "FORWARD", "FORWARD", "FORWARD", "FORWARD", "FORWARD", "FORWARD", "FORWARD", "FORWARD",
    "FORWARD", "FORWARD",
  ];

  const teamPlans: { teamId: string; count: number; age: [number, number]; offset: number }[] = [
    { teamId: mainTeam.id, count: 18, age: [19, 32], offset: 0 },
    { teamId: u18.id, count: 16, age: [16, 18], offset: 100 },
    { teamId: u16.id, count: 14, age: [14, 16], offset: 200 },
  ];

  const allPlayers: { id: string; teamId: string; position: string }[] = [];
  const usedNames = new Set<string>();

  for (const plan of teamPlans) {
    for (let index = 0; index < plan.count; index += 1) {
      let firstName = pick(FIRST_NAMES);
      let lastName = pick(LAST_NAMES);
      let attempts = 0;
      while (usedNames.has(`${firstName} ${lastName}`) && attempts < 20) {
        firstName = pick(FIRST_NAMES);
        lastName = pick(LAST_NAMES);
        attempts += 1;
      }
      usedNames.add(`${firstName} ${lastName}`);

      const age = int(plan.age[0], plan.age[1]);
      const birthDate = new Date(now.getFullYear() - age, int(0, 11), int(1, 27));
      const position = positions[index % positions.length];

      const player = await prisma.player.create({
        data: {
          clubId: club.id,
          teamId: plan.teamId,
          firstName: plan.offset === 0 && index === 0 ? "Максим" : firstName,
          lastName: plan.offset === 0 && index === 0 ? "Орлов" : lastName,
          userId: plan.offset === 0 && index === 0 ? playerUser.id : null,
          photoUrl: null,
          birthDate,
          jerseyNumber: index + 1,
          position,
          status: random() < 0.08 ? "INJURED" : "ACTIVE",
          heightCm: int(170, 196),
          weightKg: int(68, 98),
          shoots: random() > 0.35 ? "LEFT" : "RIGHT",
          nationality: random() > 0.85 ? "Беларусь" : "Россия",
          bio:
            random() > 0.7
              ? "Воспитанник клубной академии, отличается скоростным катанием."
              : null,
        },
      });
      allPlayers.push({ id: player.id, teamId: plan.teamId, position });
    }
  }

  console.log("→ Статистика игроков…");
  for (const player of allPlayers) {
    const games = int(14, 28);
    const base = player.position === "FORWARD" ? int(6, 18) : player.position === "DEFENSE" ? int(1, 6) : 0;
    const goals = base + int(0, 6);
    const assists = base + int(0, 9);
    await prisma.playerStatistics.create({
      data: {
        clubId: club.id,
        playerId: player.id,
        season,
        gamesPlayed: games,
        goals,
        assists,
        penaltyMinutes: int(0, 24),
        plusMinus: int(-6, 14),
        iceTimeMinutes: games * int(10, 18),
      },
    });
  }

  console.log("→ Тренировки…");
  const trainingTitles = [
    "Ледовая подготовка", "Игровая тактика", "Спецбригады", "Катание и техника",
    "Броски и добивание", "Оборона в зоне", "Видеоразбор", "ОФП",
  ];
  const locations = ["Арена «Север»", "Ледовый дворец «Кристалл»", "Тренировочный центр RINKLY"];

  const pastTrainings: { id: string; teamId: string; startsAt: Date }[] = [];
  for (let week = 8; week >= 1; week -= 1) {
    for (const team of [mainTeam, u18, u16]) {
      const sessions = team.id === mainTeam.id ? 3 : 2;
      for (let session = 0; session < sessions; session += 1) {
        const dayOffset = -week * 7 + session * 2 + int(0, 1);
        const startsAt = daysFromNow(dayOffset, session === 0 ? 9 : 17);
        const endsAt = new Date(startsAt.getTime() + 90 * 60 * 1000);
        const training = await prisma.training.create({
          data: {
            clubId: club.id,
            teamId: team.id,
            coachId:
              team.id === mainTeam.id
                ? headCoach.id
                : team.id === u18.id
                  ? youthCoach.id
                  : goalieCoach.id,
            title: pick(trainingTitles),
            description: "Плановая тренировка по расписанию команды.",
            focus: pick(["Тактика", "Техника", "Физика", "Спецбригады"]),
            location: pick(locations),
            startsAt,
            endsAt,
          },
        });
        pastTrainings.push({ id: training.id, teamId: team.id, startsAt });

        const roster = allPlayers.filter((player) => player.teamId === team.id);
        for (const player of roster) {
          const roll = random();
          await prisma.attendance.create({
            data: {
              trainingId: training.id,
              playerId: player.id,
              status: roll > 0.18 ? "PRESENT" : roll > 0.08 ? "ABSENT" : "EXCUSED",
              note: roll <= 0.08 ? "Предупредил тренера заранее" : null,
              markedById: coachUser.id,
            },
          });
        }
      }
    }
  }

  // Будущие тренировки — для расписания и dashboard.
  for (let week = 0; week < 3; week += 1) {
    for (const team of [mainTeam, u18, u16]) {
      for (let session = 0; session < 2; session += 1) {
        const startsAt = daysFromNow(week * 7 + session * 3 + 1, session === 0 ? 10 : 18);
        await prisma.training.create({
          data: {
            clubId: club.id,
            teamId: team.id,
            coachId:
              team.id === mainTeam.id ? headCoach.id : team.id === u18.id ? youthCoach.id : goalieCoach.id,
            title: pick(trainingTitles),
            description: "Тренировка по плану подготовки к туру.",
            focus: pick(["Тактика", "Техника", "Спецбригады"]),
            location: pick(locations),
            startsAt,
            endsAt: new Date(startsAt.getTime() + 90 * 60 * 1000),
          },
        });
      }
    }
  }

  console.log("→ Матчи…");
  const opponents = [
    "Динамо-Юниор", "Крылья Советов", "Спартак-2", "ЦСКА-Юниор", "Торпедо-НН",
    "Локомотив-Юниор", "Ак Барс-Юниор", "Металлург-Юниор", "СКА-Юниор", "Витязь",
  ];

  for (let index = 0; index < 12; index += 1) {
    const team = index % 3 === 0 ? mainTeam : index % 3 === 1 ? u18 : u16;
    const startsAt = daysFromNow(-90 + index * 7, 19);
    const isHome = index % 2 === 0;
    const ourScore = int(0, 6);
    const theirScore = int(0, 5);
    const match = await prisma.match.create({
      data: {
        clubId: club.id,
        teamId: team.id,
        opponent: opponents[index % opponents.length],
        location: isHome ? "Арена «Север»" : "Выездная арена",
        startsAt,
        status: "COMPLETED",
        isHome,
        homeScore: isHome ? ourScore : theirScore,
        awayScore: isHome ? theirScore : ourScore,
        notes: random() > 0.7 ? "Матч регулярного чемпионата." : null,
      },
    });

    // Статистика по матчу для части состава.
    const roster = allPlayers.filter((player) => player.teamId === team.id).slice(0, 10);
    for (const player of roster) {
      const goals = player.position === "FORWARD" ? int(0, 2) : player.position === "DEFENSE" ? int(0, 1) : 0;
      const assists = int(0, 2);
      await prisma.playerStatistics.create({
        data: {
          clubId: club.id,
          playerId: player.id,
          matchId: match.id,
          season,
          gamesPlayed: 1,
          goals,
          assists,
          penaltyMinutes: random() > 0.75 ? 2 : 0,
          plusMinus: int(-2, 3),
          iceTimeMinutes: int(8, 22),
        },
      });
    }
  }

  for (let index = 0; index < 6; index += 1) {
    const team = index % 3 === 0 ? mainTeam : index % 3 === 1 ? u18 : u16;
    const startsAt = daysFromNow(index * 4 + 2, 19);
    const isHome = index % 2 === 0;
    await prisma.match.create({
      data: {
        clubId: club.id,
        teamId: team.id,
        opponent: opponents[(index + 3) % opponents.length],
        location: isHome ? "Арена «Север»" : "Выездная арена",
        startsAt,
        status: "SCHEDULED",
        isHome,
        homeScore: 0,
        awayScore: 0,
      },
    });
  }

  console.log("→ Финансы…");
  const incomeCategories = ["Членские взносы", "Спонсорство", "Продажа билетов", "Мерч"];
  const expenseCategories = ["Аренда льда", "Зарплаты", "Экипировка", "Логистика", "Медицина"];

  for (let month = 5; month >= 0; month -= 1) {
    const base = new Date(now.getFullYear(), now.getMonth() - month, 1);
    for (let index = 0; index < 3; index += 1) {
      const date = new Date(base.getFullYear(), base.getMonth(), int(3, 26));
      await prisma.financialTransaction.create({
        data: {
          clubId: club.id,
          type: "INCOME",
          category: incomeCategories[index % incomeCategories.length],
          amount: int(180_000, 950_000),
          description: "Регулярное поступление по договору клуба",
          occurredAt: date,
          createdById: owner.id,
        },
      });
    }
    for (let index = 0; index < 4; index += 1) {
      const date = new Date(base.getFullYear(), base.getMonth(), int(2, 27));
      await prisma.financialTransaction.create({
        data: {
          clubId: club.id,
          type: "EXPENSE",
          category: expenseCategories[index % expenseCategories.length],
          amount: int(90_000, 720_000),
          description: "Плановый расход клуба",
          occurredAt: date,
          createdById: admin.id,
        },
      });
    }
  }

  console.log("→ Уведомления и журнал…");
  await prisma.notification.createMany({
    data: [
      {
        clubId: club.id,
        userId: owner.id,
        title: "Отчёт по посещаемости готов",
        message: `Средняя посещаемость за последние 8 недель — 87%. Откройте раздел «Посещаемость».`,
        type: "info",
        link: "/attendance",
      },
      {
        clubId: club.id,
        userId: owner.id,
        title: "Финансовый месяц закрыт",
        message: "Все операции за прошлый месяц внесены. Проверьте баланс клуба.",
        type: "success",
        link: "/finance",
      },
      {
        clubId: club.id,
        userId: coachUser.id,
        title: "Матч перенесён",
        message: "Встреча с «Крылья Советов» перенесена на 19:00. Проверьте расписание.",
        type: "warning",
        link: "/matches",
      },
      {
        clubId: club.id,
        userId: playerUser.id,
        title: "Новая тренировка в расписании",
        message: "Главная команда тренируется в четверг в 18:00 на Арене «Север».",
        type: "info",
        link: "/schedule",
      },
      {
        clubId: club.id,
        userId: owner.id,
        title: "Травма игрока",
        message: "У одного из нападающих диагностировано растяжение — статус изменён на «Травма».",
        type: "danger",
        link: "/players",
      },
    ],
  });

  const activities: Prisma.ActivityLogCreateManyInput[] = [
    { clubId: club.id, userId: owner.id, action: "CREATE", entity: "Club", entityId: club.id, message: "Создан клуб «Северные Волки»" },
    { clubId: club.id, userId: owner.id, action: "CREATE", entity: "Team", entityId: mainTeam.id, message: "Создана команда «Северные Волки»" },
    { clubId: club.id, userId: admin.id, action: "CREATE", entity: "Player", message: "Добавлено 18 игроков основного состава" },
    { clubId: club.id, userId: coachUser.id, action: "UPDATE", entity: "Training", message: "Обновлено расписание тренировок на неделю" },
    { clubId: club.id, userId: owner.id, action: "UPDATE", entity: "FinancialTransaction", message: "Закрыт финансовый месяц" },
    { clubId: club.id, userId: coachUser.id, action: "UPDATE", entity: "Attendance", message: "Отмечена посещаемость тренировки (18 игроков)" },
    { clubId: club.id, userId: admin.id, action: "CREATE", entity: "Match", message: "Добавлен матч с «Динамо-Юниор»" },
    { clubId: club.id, userId: owner.id, action: "UPDATE", entity: "Team", message: "Назначен главный тренер" },
  ];
  await prisma.activityLog.createMany({ data: activities });

  console.log("\n✓ Готово. Демо-доступ:");
  console.log("  Владелец:  demo@rinkly.app");
  console.log("  Админ:     admin@rinkly.app");
  console.log("  Тренер:    coach@rinkly.app");
  console.log("  Игрок:     player@rinkly.app");
  console.log(
    `  Пароль:    ${process.env.SEED_PASSWORD ? "задан через SEED_PASSWORD" : "demo1234"}`,
  );
  console.log(`  Клуб:      ${club.name}, сезон ${season}`);
}

main()
  .catch((error) => {
    console.error("Ошибка seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
