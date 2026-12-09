export type Role = "OWNER" | "ADMIN" | "COACH" | "PLAYER";
export type PlayerPosition = "GOALIE" | "DEFENSE" | "FORWARD";
export type PlayerStatus = "ACTIVE" | "INJURED" | "INACTIVE";
export type MatchStatus = "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED";
export type AttendanceStatus = "PRESENT" | "ABSENT" | "EXCUSED";
export type TransactionType = "INCOME" | "EXPENSE";
export type TeamCategory = "ADULT" | "U18" | "U16" | "U14" | "U12" | "U10" | "YOUTH";

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  phone?: string | null;
  createdAt?: string;
  lastLoginAt?: string | null;
}

export interface Club {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  logoUrl: string | null;
  primaryColor: string;
  foundedYear: number | null;
  description?: string | null;
}

export interface Membership {
  id: string;
  clubId: string;
  role: Role;
  createdAt?: string;
}

export interface MeResponse {
  user: User & {
    playerProfile?: { id: string; teamId: string | null; position: PlayerPosition; jerseyNumber: number | null } | null;
    coachProfile?: { id: string } | null;
  };
  membership: Membership;
  club: Club;
}

export interface TeamRef {
  id: string;
  name: string;
  color: string | null;
}

export interface Team {
  id: string;
  clubId: string;
  name: string;
  category: TeamCategory;
  ageGroup: string | null;
  season: string;
  color: string | null;
  logoUrl: string | null;
  coachId: string | null;
  coach?: Coach | null;
  createdAt: string;
  _count?: { players: number; trainings?: number; matches?: number };
  stats?: { goals: number; assists: number; games: number; points: number };
}

export interface TeamDetail extends Team {
  players: PlayerListItem[];
  trainings: Training[];
  matches: Match[];
  totals: { goals: number; assists: number; games: number };
}

export interface Player {
  id: string;
  clubId: string;
  teamId: string | null;
  userId: string | null;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  birthDate: string;
  jerseyNumber: number | null;
  position: PlayerPosition;
  status: PlayerStatus;
  heightCm: number | null;
  weightKg: number | null;
  shoots: "LEFT" | "RIGHT" | null;
  nationality: string | null;
  bio: string | null;
  team?: TeamRef | null;
}

export interface PlayerStats {
  goals: number;
  assists: number;
  points: number;
  games: number;
  penaltyMinutes: number;
  pointsPerGame?: number;
}

export interface PlayerListItem extends Player {
  age: number;
  stats: PlayerStats;
}

export interface PlayerDetail extends PlayerListItem {
  statistics: Array<{
    id: string;
    season: string;
    goals: number;
    assists: number;
    gamesPlayed: number;
    penaltyMinutes: number;
    plusMinus: number;
    iceTimeMinutes: number;
    createdAt: string;
    match:
      | {
          id: string;
          opponent: string;
          startsAt: string;
          isHome: boolean;
          homeScore: number;
          awayScore: number;
          status: MatchStatus;
          overtime?: boolean;
        }
      | null;
  }>;
  attendance: Array<{
    id: string;
    status: AttendanceStatus;
    note: string | null;
    training: { id: string; title: string; startsAt: string; teamId: string };
  }>;
  totals: { goals: number; assists: number; games: number; points: number; penaltyMinutes: number; plusMinus: number };
  attendanceRate: number;
}

export interface Coach {
  id: string;
  clubId: string;
  userId: string | null;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  photoUrl: string | null;
  specialization: string | null;
  licenseLevel: string | null;
  experienceYears: number | null;
  bio: string | null;
  teams: TeamRef[];
  _count?: { trainings: number };
}

export interface Training {
  id: string;
  clubId: string;
  teamId: string;
  coachId: string | null;
  title: string;
  description: string | null;
  focus: string | null;
  location: string;
  startsAt: string;
  endsAt: string;
  team: TeamRef;
  coach?: { id: string; firstName: string; lastName: string; photoUrl?: string | null } | null;
  _count?: { attendance: number };
  roster?: Array<{
    id: string;
    firstName: string;
    lastName: string;
    jerseyNumber: number | null;
    position: PlayerPosition;
    photoUrl: string | null;
    status: PlayerStatus;
    attendance: { id: string; status: AttendanceStatus; note: string | null } | null;
  }>;
}

export interface Match {
  id: string;
  clubId: string;
  teamId: string;
  opponent: string;
  location: string;
  startsAt: string;
  status: MatchStatus;
  isHome: boolean;
  homeScore: number;
  awayScore: number;
  overtime?: boolean;
  notes: string | null;
  team: TeamRef;
  ourScore?: number;
  opponentScore?: number;
  outcome?: "WIN" | "LOSS" | "DRAW" | null;
}

export interface SeasonRecord {
  played: number;
  wins: number;
  losses: number;
  draws: number;
  otLosses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  winRate: number;
}

export interface StandingRow {
  rank: number;
  id: string;
  name: string;
  color: string | null;
  category: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  otLosses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: Array<"W" | "L" | "D">;
}

export interface StandingsResponse {
  season: string;
  standings: StandingRow[];
}

export interface LeaderboardRow {
  playerId: string;
  name: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  position: PlayerPosition;
  jerseyNumber: number | null;
  team: TeamRef | null;
  goals: number;
  assists: number;
  points: number;
  games: number;
  penaltyMinutes: number;
  plusMinus: number;
  pointsPerGame: number;
}

export interface LeaderboardResponse {
  season: string;
  seasons: string[];
  leaderboard: LeaderboardRow[];
  totals: { goals: number; assists: number; games: number; penaltyMinutes: number; points: number };
  teamBreakdown: Array<{ id: string; name: string; color: string | null; points: number }>;
}

export interface AttendanceRow {
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  photoUrl: string | null;
  jerseyNumber: number | null;
  position: PlayerPosition;
  team: TeamRef | null;
  present: number;
  absent: number;
  excused: number;
  total: number;
  rate: number;
}

export interface AttendanceSummary {
  rows: AttendanceRow[];
  totals: { present: number; absent: number; excused: number; total: number; rate: number; trainings: number };
}

export interface AttendanceSession {
  id: string;
  title: string;
  startsAt: string;
  team: TeamRef;
  present: number;
  absent: number;
  excused: number;
  total: number;
  rate: number;
}

export interface Transaction {
  id: string;
  clubId: string;
  type: TransactionType;
  category: string;
  amount: number;
  description: string | null;
  occurredAt: string;
  createdById: string | null;
}

export interface FinanceOverview {
  monthly: Array<{ label: string; income: number; expense: number; balance: number }>;
  balance: number;
  income: number;
  expense: number;
  categories: Array<{ category: string; type: TransactionType; amount: number }>;
  recent: Transaction[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

// ─── RINKLY PULSE ───────────────────────────────────────────────────────────

export type PulseKind =
  | "match_result"
  | "match_scheduled"
  | "roster"
  | "training"
  | "training_cancelled"
  | "attendance"
  | "stats"
  | "milestone"
  | "finance";

export interface PulseEvent {
  id: string;
  kind: PulseKind;
  title: string;
  message: string;
  createdAt: string;
  link: string;
  actor: string | null;
  teamId?: string | null;
}

export interface PulseResponse {
  generatedAt: string;
  feed: PulseEvent[];
  upcoming: {
    matches: Array<{
      id: string;
      team: TeamRef;
      opponent: string;
      location: string;
      isHome: boolean;
      startsAt: string;
      status: MatchStatus;
      startsSoon: boolean;
      link: string;
    }>;
    trainings: Array<{
      id: string;
      team: TeamRef;
      title: string;
      location: string;
      startsAt: string;
      startsSoon: boolean;
      link: string;
    }>;
  };
  results: Array<{
    id: string;
    team: TeamRef;
    opponent: string;
    startsAt: string;
    ourScore: number;
    opponentScore: number;
    outcome: "WIN" | "LOSS" | "DRAW";
    overtime: boolean;
    link: string;
  }>;
}

export interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  season: string;
  matches: {
    played: Array<{
      id: string;
      team: TeamRef;
      opponent: string;
      startsAt: string;
      status: MatchStatus;
      isHome: boolean;
      ourScore: number;
      opponentScore: number;
      overtime: boolean;
    }>;
    record: { played: number; wins: number; losses: number; draws: number; goalsFor: number; goalsAgainst: number };
  };
  trainings: { held: number; upcoming: number; attendanceRate: number | null };
  roster: { newPlayers: number };
  topScorer: { playerId: string; name: string; goals: number; assists: number; points: number } | null;
  seasonTotals: { games: number; goals: number; assists: number };
}

export interface DashboardData {
  season: string;
  counts: { players: number; teams: number; coaches: number; upcomingTrainings: number };
  attendanceRate: number;
  clubStats: { goals: number; assists: number; games: number; penaltyMinutes: number; points: number };
  completedMatches: number;
  wins: number;
  seasonRecord?: SeasonRecord;
  upcomingTrainings: Training[];
  upcomingMatches: Match[];
  recentMatches: Match[];
  activityChart: Array<{ label: string; trainings: number; matches: number }>;
  attendanceTrend: Array<{ label: string; rate: number }>;
  topScorers: Array<{
    playerId: string;
    name: string;
    photoUrl: string | null;
    position: PlayerPosition;
    goals: number;
    assists: number;
    points: number;
    games: number;
  }>;
  teams: Array<{ id: string; name: string; color: string | null; players: number }>;
  recentActivity: Array<{
    id: string;
    action: string;
    entity: string;
    message: string | null;
    createdAt: string;
    user: { firstName: string; lastName: string; avatarUrl: string | null } | null;
  }>;
}

export interface SearchResults {
  players: Array<{ id: string; firstName: string; lastName: string; jerseyNumber: number | null; position: PlayerPosition; photoUrl: string | null; team: { name: string } | null }>;
  teams: Array<{ id: string; name: string; category: TeamCategory; _count: { players: number } }>;
  coaches: Array<{ id: string; firstName: string; lastName: string; photoUrl: string | null }>;
  trainings: Array<{ id: string; title: string; startsAt: string; team: { name: string } }>;
  matches: Array<{ id: string; opponent: string; startsAt: string; status: MatchStatus }>;
}

export interface ClubInfoResponse {
  club: Club;
  membership: { id: string; role: Role; joinedAt: string } | null;
  counts: { teams: number; players: number; coaches: number; members: number };
}

export interface ClubMember {
  id: string;
  role: Role;
  status: "ACTIVE" | "INVITED" | "SUSPENDED";
  createdAt: string;
  user: User;
}

export interface ListResponse<T> {
  data: T[];
  meta: PaginationMeta;
}
