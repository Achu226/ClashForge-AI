/**
 * Shared TypeScript API contracts mirroring backend Pydantic schemas.
 * Uses string literal unions instead of enums to stay compatible with TypeScript 6 erasableSyntaxOnly.
 */

export type InferenceMode = 'ollama' | 'mock';
export type ConfidenceLevel = 'high' | 'medium' | 'low';
export type AgentRole =
  | 'scout'
  | 'battle_tactician'
  | 'critic'
  | 'economy'
  | 'war_scheduler'
  | 'chief_reviewer';
export type ClaimVerdict = 'verified' | 'revised' | 'rejected';
export type WarningSeverity = 'info' | 'warning' | 'critical';

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  ai_mode: InferenceMode;
  ai_provider_ready: boolean;
  ai_provider_detail: string;
  db_ready: boolean;
  timestamp: string;
}

export interface AgentTraceEvent {
  run_id: string;
  module: 'battle' | 'village';
  agent: AgentRole;
  stage: 'started' | 'completed' | 'failed';
  summary: string;
  is_mock: boolean;
  payload?: Record<string, unknown> | null;
  timestamp: string;
}

export interface AIProviderStatus {
  mode: InferenceMode;
  available: boolean;
  configured_vision_model?: string | null;
  configured_reasoning_model?: string | null;
  message: string;
}

/* ==================== Battle Intelligence ==================== */

export interface BaseScreenshotMeta {
  upload_id: string;
  filename: string;
  content_type: 'image/png' | 'image/jpeg' | 'image/webp';
  size_bytes: number;
  width: number;
  height: number;
  stored_path: string;
  uploaded_at: string;
}

export interface DefenseDetection {
  name: string;
  category: 'core' | 'splash' | 'point' | 'air' | 'trap_zone' | 'hero' | 'clan_castle';
  estimated_level?: number | null;
  sector: string;
  threat_level: 'high' | 'medium' | 'low';
  confidence: number;
  evidence_note: string;
}

export interface ScoutReport {
  estimated_town_hall?: number | null;
  layout_archetype: string;
  defenses: DefenseDetection[];
  key_vulnerabilities: string[];
  blind_spots: string[];
  overall_confidence: number;
}

export interface TroopSlot {
  name: string;
  count: number;
  role: string;
}

export interface SpellSlot {
  name: string;
  count: number;
  purpose: string;
}

export interface DeploymentPhase {
  phase_number: number;
  title: string;
  entry_sector: string;
  units_used: string[];
  objective: string;
  timing_note?: string | null;
}

export interface AttackStrategy {
  strategy_name: string;
  army_composition: TroopSlot[];
  spells: SpellSlot[];
  siege_machine?: string | null;
  hero_roles: string[];
  phases: DeploymentPhase[];
  expected_stars: 1 | 2 | 3;
  expected_destruction_pct: number;
  rationale: string;
}

export interface TacticianPlan {
  primary_strategy: AttackStrategy;
  backup_strategy?: AttackStrategy | null;
  target_priorities: string[];
}

export interface RiskItem {
  title: string;
  severity: 'high' | 'medium' | 'low';
  affected_phase: string;
  mitigation: string;
}

export interface CritiqueReport {
  overall_viability: 'strong' | 'conditional' | 'risky';
  critiques: string[];
  risks: RiskItem[];
  unsupported_assumptions: string[];
  recommended_adjustments: string[];
}

export interface ClaimVerification {
  source_agent: 'scout' | 'battle_tactician' | 'critic';
  claim: string;
  verdict: ClaimVerdict;
  reason: string;
}

export interface ConfidenceReport {
  score: number;
  level: ConfidenceLevel;
  uncertainty_factors: string[];
  evidence_coverage_pct: number;
}

export interface FinalAttackBlueprint {
  approved_strategy: AttackStrategy;
  key_adjustments_applied: string[];
  claim_audit: ClaimVerification[];
  confidence: ConfidenceReport;
  war_room_verdict: string;
}

export interface BattleAnalysisRequest {
  upload_id: string;
  attacker_town_hall: number;
  available_heroes: string[];
  preferred_playstyle?: string | null;
  notes?: string | null;
}

export interface BattleAnalysisResponse {
  run_id: string;
  upload_id: string;
  mode: InferenceMode;
  is_mock: boolean;
  demo_banner?: string | null;
  scout_report: ScoutReport;
  tactician_plan: TacticianPlan;
  critique_report: CritiqueReport;
  final_blueprint: FinalAttackBlueprint;
  created_at: string;
}

export interface BattleHistoryItem {
  run_id: string;
  upload_id: string;
  filename: string;
  estimated_town_hall?: number | null;
  strategy_name: string;
  confidence_level: ConfidenceLevel;
  is_mock: boolean;
  created_at: string;
}

/* ==================== Village Intelligence ==================== */

export interface HeroStatus {
  name: string;
  current_level: number;
  max_level_for_th: number;
  is_upgrading: boolean;
  remaining_hours: number;
}

export interface TroopSpellLevel {
  name: string;
  category: 'troop' | 'dark_troop' | 'spell' | 'dark_spell' | 'siege';
  current_level: number;
  max_level_for_th: number;
  war_relevance: 'core' | 'situational' | 'low';
}

export interface BuilderSlot {
  builder_id: number;
  status: 'idle' | 'busy';
  current_task?: string | null;
  remaining_hours: number;
}

export interface LabStatus {
  is_busy: boolean;
  current_research?: string | null;
  remaining_hours: number;
}

export interface ResourceInventory {
  gold: number;
  gold_capacity: number;
  elixir: number;
  elixir_capacity: number;
  dark_elixir: number;
  dark_elixir_capacity: number;
}

export interface WarScheduleEntry {
  event_name: string;
  starts_in_hours: number;
  duration_hours: number;
  priority: 'cwl' | 'regular_war' | 'friendly';
}

export interface UpgradeCandidate {
  item_name: string;
  category: 'hero' | 'offense' | 'defense' | 'resource' | 'lab';
  target_level: number;
  resource_type: 'gold' | 'elixir' | 'dark_elixir';
  cost: number;
  duration_hours: number;
  uses_lab: boolean;
}

export interface VillageProfile {
  profile_id: string;
  player_name: string;
  town_hall_level: number;
  heroes: HeroStatus[];
  troops_and_spells: TroopSpellLevel[];
  builders: BuilderSlot[];
  lab: LabStatus;
  resources: ResourceInventory;
  war_schedule: WarScheduleEntry[];
  upgrade_candidates: UpgradeCandidate[];
  updated_at: string;
}

export interface EconomyRecommendation {
  affordable_now: string[];
  bottleneck_resource: 'gold' | 'elixir' | 'dark_elixir' | 'none';
  farming_targets: string[];
  storage_overflow_risks: string[];
  notes: string[];
}

export interface ScheduleConflict {
  item_name: string;
  conflict_type:
    | 'hero_down_for_war'
    | 'builder_unavailable'
    | 'lab_busy'
    | 'resource_shortfall';
  severity: WarningSeverity;
  message: string;
  safe_start_after_hours?: number | null;
}

export interface ScheduleRecommendation {
  war_readiness_score: number;
  next_safe_upgrade_window_hours: number;
  conflicts: ScheduleConflict[];
  hero_downtime_guidance: string[];
}

export interface UpgradePriorityItem {
  rank: number;
  item_name: string;
  category: 'hero' | 'offense' | 'defense' | 'resource' | 'lab';
  target_level: number;
  resource_type: 'gold' | 'elixir' | 'dark_elixir';
  cost: number;
  duration_hours: number;
  action_window: 'start_now' | 'wait_until_war_ends' | 'farm_first' | 'blocked';
  rationale: string;
}

export interface VillageClaimVerification {
  source_agent: 'economy' | 'war_scheduler';
  claim: string;
  verdict: ClaimVerdict;
  reason: string;
}

export interface VillagePlanResponse {
  run_id: string;
  profile_id: string;
  mode: InferenceMode;
  is_mock: boolean;
  demo_banner?: string | null;
  economy_report: EconomyRecommendation;
  scheduler_report: ScheduleRecommendation;
  prioritized_upgrades: UpgradePriorityItem[];
  warnings: ScheduleConflict[];
  claim_audit: VillageClaimVerification[];
  confidence_level: ConfidenceLevel;
  summary: string;
  created_at: string;
}

/* ==================== Linked Account & Reviews (shared with the mobile app) ==================== */

export interface ProgressGroup {
  level: number;
  max: number;
  pct: number;
  items: { name: string; level: number; max: number }[];
}

/** GET /api/v1/player/{tag}: the official API profile, trimmed by the backend. */
export interface PlayerAccount {
  tag: string;
  name: string;
  town_hall: number;
  exp_level: number;
  trophies: number;
  best_trophies: number;
  war_stars: number;
  league?: string | null;
  clan?: string | null;
  clan_tag?: string | null;
  role?: string | null;
  progress: { level: number; max: number; pct: number };
  groups: Record<'heroes' | 'pets' | 'troops' | 'spells' | 'sieges' | 'equipment', ProgressGroup>;
  tasks: string[];
}

/** GET /api/v1/player/{tag}/war */
export interface PlayerWar {
  state: string; // noClan | private | notInWar | preparation | inWar | warEnded
  opponent?: string | null;
  in_war?: boolean;
  attacks_left?: number;
  hours_left?: number | null;
  team_size?: number | null;
  my_attacks?: { stars: number; destruction: number; defender: string; defender_th?: number | null }[];
}

/** GET /api/v1/village/hud: what the phone bubble last read from the home village (null before the first tap). */
export interface VillageHudRecord {
  upload_id: string;
  gold: number;
  elixir: number;
  dark_elixir: number;
  gems: number;
  builders_free: number;
  builders_total: number;
  created_at: string;
}

/** GET /api/v1/battle/reviews: the Critic's review of a finished attack. */
export interface AttackReviewRecord {
  review_id: string;
  upload_id: string;
  plan_run_id?: string | null;
  plan_name?: string | null;
  plan_expected_stars?: number | null; // what the War Room's plan predicted (plan vs. actual)
  plan_expected_pct?: number | null;
  is_attack_result: boolean;
  stars: number;
  destruction_pct: number;
  good_points: string[];
  mistakes: string[];
  next_time: string[];
  created_at: string;
}
