import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidObjectIdList(value: unknown): value is string[] {
  return Array.isArray(value)
    && value.every((member) => typeof member === 'string' && mongoose.isValidObjectId(member));
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw httpError(400, 'A valid activity payload is required');

  const { userId, teamId, type, minutes } = input;
  if (typeof userId !== 'string' || typeof teamId !== 'string') {
    throw httpError(400, 'userId and teamId are required');
  }
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(teamId)) {
    throw httpError(400, 'userId and teamId must be valid IDs');
  }
  if (typeof type !== 'string' || !type.trim()) {
    throw httpError(400, 'Activity type is required');
  }
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw httpError(400, 'Activity minutes must be a positive number');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw httpError(404, 'User not found');
  if (!team) throw httpError(404, 'Team not found');

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw httpError(400, 'A valid team payload is required');
  if (typeof input.name !== 'string' || !input.name.trim()) {
    throw httpError(400, 'Team name is required');
  }
  if (typeof input.mascot !== 'string' || !input.mascot.trim()) {
    throw httpError(400, 'Team mascot is required');
  }

  const submittedMembers = input.members ?? [];
  if (!isValidObjectIdList(submittedMembers)) {
    throw httpError(400, 'Team members must be an array of valid user IDs');
  }
  const memberIds = [...new Set(submittedMembers)];
  if (memberIds.length > 0) {
    const memberCount = await User.countDocuments({ _id: { $in: memberIds } });
    if (memberCount !== memberIds.length) throw httpError(400, 'One or more team members do not exist');
  }

  return Team.create({
    name: input.name.trim(),
    mascot: input.mascot.trim(),
    members: memberIds,
  });
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    { $sort: { totalPoints: -1, _id: 1 } },
  ]);
  const teams = await Team.find({ _id: { $in: totals.map(({ _id }) => _id) } }).select('name').lean();
  const teamsById = new Map(teams.map((team) => [team._id.toString(), team.name]));

  const entries = totals.flatMap(({ _id, totalPoints }) => {
    const teamName = teamsById.get(_id.toString());
    return teamName ? [{ teamName, totalPoints }] : [];
  });

  return entries.map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw httpError(404, 'User not found');

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const activityFocus = recentActivity
    ? ['run', 'cycle', 'walk'].includes(recentActivity.type)
      ? 'endurance'
      : recentActivity.type
    : undefined;
  let focus = activityFocus ?? user.fitnessGoal;
  let workouts = await Workout.find({ focus }).sort({ title: 1 }).lean();

  if (workouts.length === 0 && focus !== user.fitnessGoal) {
    focus = user.fitnessGoal;
    workouts = await Workout.find({ focus }).sort({ title: 1 }).lean();
  }

  const reason = recentActivity && focus === activityFocus
    ? `Recommended based on your recent ${recentActivity.type} activity`
    : `Recommended based on your ${focus} fitness goal`;

  return workouts.map((workout) => ({ ...workout, reason }));
}

export { User };
