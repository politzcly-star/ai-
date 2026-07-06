// Intelligent recommendation engine for Skills and Design Systems.
// Analyzes user history to build a preference profile and returns personalized recommendations.

import type { SqliteDb } from './db.js';
import { getUserSkillUsage, getUserDesignSystemUsage, type SkillUsage, type DsUsage } from './db.js';
import type { SkillInfo } from './skills.js';
import type { DesignSystemSummary } from './design-systems.js';

export interface UserPreferences {
  skillKeywords: Map<string, number>;  // keyword -> frequency score
  dsKeywords: Map<string, number>;       // keyword -> frequency score
  recentSkillIds: string[];
  recentDsIds: string[];
  skillFrequency: Map<string, number>;  // skillId -> usage count
  dsFrequency: Map<string, number>;      // dsId -> usage count
}

export interface ScoredItem<T> {
  item: T;
  score: number;
  reason: 'history' | 'query' | 'popular' | 'combined';
  matchedKeywords: string[];
}

export interface Recommendations {
  skills: ScoredItem<SkillInfo>[];
  designSystems: ScoredItem<DesignSystemSummary>[];
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be',
  'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will',
  'would', 'should', 'could', 'may', 'might', 'can', 'this', 'that',
  'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'my', 'your', 'his', 'her', 'its', 'our', 'their', 'what', 'which',
  'who', 'when', 'where', 'why', 'how', 'all', 'each', 'every', 'both',
  'few', 'more', 'most', 'other', 'some', 'such', 'no', 'not', 'only',
  'same', 'so', 'than', 'too', 'very', 'just', 'also', 'now', 'here',
]);

const RECENCY_DECAY_DAYS = 30;
const MAX_KEYWORD_SCORE = 100;
const HISTORY_WEIGHT = 0.7;
const QUERY_BOOST = 20;

/**
 * Extract meaningful keywords from text.
 * Filters out stop words and short terms.
 */
function extractKeywords(text: string): string[] {
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
  return [...new Set(normalized)];
}

/**
 * Build a keyword frequency map from an array of texts.
 */
function buildKeywordMap(texts: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const text of texts) {
    const keywords = extractKeywords(text);
    for (const keyword of keywords) {
      map.set(keyword, (map.get(keyword) ?? 0) + 1);
    }
  }
  return map;
}

/**
 * Analyze user preferences from their project history and usage data.
 */
export function analyzeUserPreferences(
  userSkillUsage: SkillUsage[],
  userDsUsage: DsUsage[],
  projects: Array<{ name: string; skillId?: string; designSystemId?: string }>,
): UserPreferences {
  const skillKeywords = new Map<string, number>();
  const dsKeywords = new Map<string, number>();
  const skillFrequency = new Map<string, number>();
  const dsFrequency = new Map<string, number>();
  const recentSkillIds: string[] = [];
  const recentDsIds: string[] = [];

  // Build keyword map from project names
  const projectNames = projects.map((p) => p.name);
  for (const [keyword, count] of buildKeywordMap(projectNames)) {
    skillKeywords.set(keyword, (skillKeywords.get(keyword) ?? 0) + count);
    dsKeywords.set(keyword, (dsKeywords.get(keyword) ?? 0) + count);
  }

  // Process skill usage history
  for (const usage of userSkillUsage) {
    if (!recentSkillIds.includes(usage.skillId)) {
      recentSkillIds.push(usage.skillId);
    }
    skillFrequency.set(
      usage.skillId,
      (skillFrequency.get(usage.skillId) ?? 0) + 1,
    );
  }

  // Process design system usage history
  for (const usage of userDsUsage) {
    if (!recentDsIds.includes(usage.designSystemId)) {
      recentDsIds.push(usage.designSystemId);
    }
    dsFrequency.set(
      usage.designSystemId,
      (dsFrequency.get(usage.designSystemId) ?? 0) + 1,
    );
  }

  return {
    skillKeywords,
    dsKeywords,
    recentSkillIds,
    recentDsIds,
    skillFrequency,
    dsFrequency,
  };
}

/**
 * Calculate recency score (0-1) based on days since last use.
 */
function recencyScore(usedAt: number): number {
  const daysSince = (Date.now() - usedAt) / (1000 * 60 * 60 * 24);
  return Math.max(0, 1 - daysSince / RECENCY_DECAY_DAYS);
}

/**
 * Score a single skill based on user preferences and optional query.
 */
function scoreSkill(
  skill: SkillInfo,
  preferences: UserPreferences,
  queryKeywords: string[],
): ScoredItem<SkillInfo> {
  const matchedKeywords: string[] = [];
  let score = 0;
  let reason: ScoredItem<SkillInfo>['reason'] = 'popular';

  // Text to analyze for keyword matching
  const skillText = `${skill.id} ${skill.name} ${skill.description} ${skill.scenario} ${skill.surface}`.toLowerCase();
  const skillKeywords = extractKeywords(skillText);

  // 1. Keyword overlap with user history
  let keywordScore = 0;
  for (const [prefKeyword, freq] of preferences.skillKeywords) {
    if (skillKeywords.some((sk) => sk.includes(prefKeyword) || prefKeyword.includes(sk))) {
      keywordScore += Math.min(freq, MAX_KEYWORD_SCORE);
      matchedKeywords.push(prefKeyword);
    }
  }

  // 2. Query keyword boost (if query provided)
  let queryBoost = 0;
  for (const qKeyword of queryKeywords) {
    if (skillKeywords.some((sk) => sk.includes(qKeyword) || qKeyword.includes(sk))) {
      queryBoost += QUERY_BOOST;
      if (!matchedKeywords.includes(qKeyword)) {
        matchedKeywords.push(qKeyword);
      }
    }
  }

  // 3. Frequency score (how often user has used this skill)
  const freqCount = preferences.skillFrequency.get(skill.id) ?? 0;
  const frequencyScore = Math.min(freqCount * 10, 50);

  // 4. Recency bonus (for recently used skills)
  const skillUsages = Array.from({ length: freqCount }, (_, i) => ({
    usedAt: Date.now() - i * 24 * 60 * 60 * 1000,
  }));
  const recencyBonus = skillUsages.length > 0
    ? Math.max(...skillUsages.map((u) => recencyScore(u.usedAt))) * 20
    : 0;

  // Combine scores with weights
  const historyComponent = (keywordScore + frequencyScore + recencyBonus) * HISTORY_WEIGHT;
  const queryComponent = queryBoost * (queryKeywords.length > 0 ? 1 : 0);
  score = historyComponent + queryComponent;

  // Determine primary reason
  if (queryBoost > 0) {
    reason = queryKeywords.length > 0 ? 'query' : 'history';
  } else if (frequencyScore > 0 || recencyBonus > 0) {
    reason = 'history';
  }

  return {
    item: skill,
    score: Math.round(score * 100) / 100,
    reason,
    matchedKeywords: [...new Set(matchedKeywords)],
  };
}

/**
 * Score all skills and return sorted by score.
 */
export function scoreSkills(
  skills: SkillInfo[],
  preferences: UserPreferences,
  queryKeywords: string[] = [],
): ScoredItem<SkillInfo>[] {
  return skills
    .map((skill) => scoreSkill(skill, preferences, queryKeywords))
    .sort((a, b) => b.score - a.score);
}

/**
 * Score a single design system based on user preferences and optional query.
 */
function scoreDesignSystem(
  ds: DesignSystemSummary,
  preferences: UserPreferences,
  queryKeywords: string[],
): ScoredItem<DesignSystemSummary> {
  const matchedKeywords: string[] = [];
  let score = 0;
  let reason: ScoredItem<DesignSystemSummary>['reason'] = 'popular';

  // Text to analyze for keyword matching
  const dsText = `${ds.id} ${ds.title} ${ds.category} ${ds.summary}`.toLowerCase();
  const dsKeywords = extractKeywords(dsText);

  // 1. Keyword overlap with user history
  let keywordScore = 0;
  for (const [prefKeyword, freq] of preferences.dsKeywords) {
    if (dsKeywords.some((dk) => dk.includes(prefKeyword) || prefKeyword.includes(dk))) {
      keywordScore += Math.min(freq, MAX_KEYWORD_SCORE);
      matchedKeywords.push(prefKeyword);
    }
  }

  // 2. Query keyword boost
  let queryBoost = 0;
  for (const qKeyword of queryKeywords) {
    if (dsKeywords.some((dk) => dk.includes(qKeyword) || qKeyword.includes(dk))) {
      queryBoost += QUERY_BOOST;
      if (!matchedKeywords.includes(qKeyword)) {
        matchedKeywords.push(qKeyword);
      }
    }
  }

  // 3. Frequency score
  const freqCount = preferences.dsFrequency.get(ds.id) ?? 0;
  const frequencyScore = Math.min(freqCount * 10, 50);

  // 4. Recency bonus
  const recencyBonus = freqCount > 0 ? recencyScore(Date.now() - 24 * 60 * 60 * 1000) * 20 : 0;

  // Combine scores
  const historyComponent = (keywordScore + frequencyScore + recencyBonus) * HISTORY_WEIGHT;
  const queryComponent = queryBoost * (queryKeywords.length > 0 ? 1 : 0);
  score = historyComponent + queryComponent;

  // Determine primary reason
  if (queryBoost > 0) {
    reason = queryKeywords.length > 0 ? 'query' : 'history';
  } else if (frequencyScore > 0 || recencyBonus > 0) {
    reason = 'history';
  }

  return {
    item: ds,
    score: Math.round(score * 100) / 100,
    reason,
    matchedKeywords: [...new Set(matchedKeywords)],
  };
}

/**
 * Score all design systems and return sorted by score.
 */
export function scoreDesignSystems(
  designSystems: DesignSystemSummary[],
  preferences: UserPreferences,
  queryKeywords: string[] = [],
): ScoredItem<DesignSystemSummary>[] {
  return designSystems
    .map((ds) => scoreDesignSystem(ds, preferences, queryKeywords))
    .sort((a, b) => b.score - a.score);
}

/**
 * Get top-N recommendations for a user.
 */
export function getRecommendations(
  db: SqliteDb,
  userId: string,
  skills: SkillInfo[],
  designSystems: DesignSystemSummary[],
  options: { limit?: number; brief?: string } = {},
): Recommendations {
  const { limit = 5, brief } = options;

  // Get user usage history
  const skillUsage = getUserSkillUsage(db, userId);
  const dsUsage = getUserDesignSystemUsage(db, userId);

  // Get user's projects for keyword extraction
  const projects = db.prepare(
    `SELECT name, skill_id AS skillId, design_system_id AS designSystemId
       FROM projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50`,
  ).all(userId) as Array<{ name: string; skillId?: string; designSystemId?: string }>;

  // Build user preferences
  const preferences = analyzeUserPreferences(skillUsage, dsUsage, projects);

  // Extract query keywords if brief provided
  const queryKeywords = brief ? extractKeywords(brief) : [];

  // Score and filter skills
  const scoredSkills = scoreSkills(skills, preferences, queryKeywords);
  const topSkills = scoredSkills.slice(0, limit);

  // Score and filter design systems
  const scoredDS = scoreDesignSystems(designSystems, preferences, queryKeywords);
  const topDS = scoredDS.slice(0, limit);

  return {
    skills: topSkills,
    designSystems: topDS,
  };
}
