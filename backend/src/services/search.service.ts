import { prisma } from "../lib/prisma";

export async function globalSearch(clubId: string, term: string) {
  const query = term.trim();
  if (query.length < 2) {
    return { players: [], teams: [], coaches: [], trainings: [], matches: [] };
  }

  const contains = { contains: query, mode: "insensitive" as const };

  const [players, teams, coaches, trainings, matches] = await Promise.all([
    prisma.player.findMany({
      where: { clubId, OR: [{ firstName: contains }, { lastName: contains }] },
      take: 5,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        jerseyNumber: true,
        position: true,
        photoUrl: true,
        team: { select: { name: true } },
      },
    }),
    prisma.team.findMany({
      where: { clubId, name: contains },
      take: 4,
      select: { id: true, name: true, category: true, _count: { select: { players: true } } },
    }),
    prisma.coach.findMany({
      where: { clubId, OR: [{ firstName: contains }, { lastName: contains }] },
      take: 4,
      select: { id: true, firstName: true, lastName: true, photoUrl: true },
    }),
    prisma.training.findMany({
      where: { clubId, title: contains },
      take: 4,
      orderBy: { startsAt: "desc" },
      select: { id: true, title: true, startsAt: true, team: { select: { name: true } } },
    }),
    prisma.match.findMany({
      where: { clubId, opponent: contains },
      take: 4,
      orderBy: { startsAt: "desc" },
      select: { id: true, opponent: true, startsAt: true, status: true },
    }),
  ]);

  return { players, teams, coaches, trainings, matches };
}
