import { objectList, record, textValue } from "./model.ts";
import type { JsonRecord } from "./types.ts";

export interface DrawMatch {
  round: number;
  match: number;
  a: { id: string; name: string };
  b: { id: string; name: string };
  winner: string;
  score: string;
  scheduledAt: string;
  court: string;
}

export function drawMatches(
  bracket: JsonRecord,
  names: Record<string, string> = {},
): DrawMatch[] {
  const rounds = Array.isArray(bracket.rounds) ? bracket.rounds : [];
  const entry = (value: unknown) => {
    const item = record(value);
    const id =
      typeof value === "string"
        ? value
        : textValue(item.id, item.registrationId, item.entryId);
    return {
      id,
      name:
        textValue(item.name, item.label, names[id]) || id || "To be decided",
    };
  };
  return rounds.flatMap((round, roundIndex) => {
    const matches = Array.isArray(round) ? round : record(round).matches;
    return objectList(matches).map((match, matchIndex) => {
      const participants = Array.isArray(match.participants)
        ? match.participants
        : Array.isArray(match.entries)
          ? match.entries
          : [];
      const schedule = record(match.schedule);
      return {
        round: roundIndex,
        match: matchIndex,
        a: entry(match.a ?? match.home ?? participants[0]),
        b: entry(match.b ?? match.away ?? participants[1]),
        winner:
          typeof match.winner === "string"
            ? match.winner
            : textValue(record(match.winner).id),
        score: textValue(match.score, match.note),
        scheduledAt: textValue(
          match.scheduledAt,
          match.startsAt,
          schedule.startsAt,
        ),
        court: textValue(match.court, schedule.court),
      };
    });
  });
}
