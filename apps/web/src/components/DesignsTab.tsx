import { useEffect, useMemo, useState } from "react";
import { useT } from "../i18n";
import { deleteLiveArtifact, fetchLiveArtifacts } from "../providers/registry";
import type {
	DesignSystemSummary,
	LiveArtifactSummary,
	Project,
	ProjectDisplayStatus,
	SkillSummary,
} from "../types";
import { Icon } from "./Icon";
import { LiveArtifactBadges } from "./LiveArtifactBadges";

type SubTab = "recent" | "yours";
type ViewMode = "grid" | "kanban";

type DesignListItem =
	| { type: "project"; project: Project; updatedAt: number; createdAt: number }
	| {
			type: "live-artifact";
			project: Project;
			liveArtifact: LiveArtifactSummary;
			updatedAt: number;
			createdAt: number;
	  };

const DESIGNS_VIEW_STORAGE_KEY = "od:designs:view";

const PROJECT_KIND_LABELS: Record<string, string> = {
	"blog-post": "博客文章",
	blog: "博客文章",
	article: "文章",
	"landing-page": "落地页",
	landing: "落地页",
	website: "网站",
	web: "网页",
	poster: "海报",
	presentation: "演示文稿",
	deck: "演示文稿",
	image: "图片",
	video: "视频",
	audio: "音频",
	prototype: "原型",
	template: "模板",
};

const DESIGN_SYSTEM_LABELS: Record<string, string> = {
	"Neutral Modern": "中性现代",
	"neutral-modern": "中性现代",
	"Editorial Luxury": "编辑奢华",
	"editorial-luxury": "编辑奢华",
	"Playful Pop": "活力流行",
	"playful-pop": "活力流行",
	"Minimal SaaS": "极简 SaaS",
	"minimal-saas": "极简 SaaS",
	"Bold Startup": "醒目创业风",
	"bold-startup": "醒目创业风",
	"Elegant Serif": "优雅衬线",
	"elegant-serif": "优雅衬线",
	"Data Dense": "高密信息",
	"data-dense": "高密信息",
	"Dark Neon": "暗色霓虹",
	"dark-neon": "暗色霓虹",
};

export const STATUS_ORDER = [
	"not_started",
	"running",
	"awaiting_input",
	"succeeded",
	"failed",
	"canceled",
] as const satisfies readonly ProjectDisplayStatus[];

export const STATUS_LABEL_KEYS = {
	not_started: "designs.status.notStarted",
	queued: "designs.status.queued",
	running: "designs.status.running",
	awaiting_input: "designs.status.awaitingInput",
	succeeded: "designs.status.succeeded",
	failed: "designs.status.failed",
	canceled: "designs.status.canceled",
} as const satisfies Record<
	ProjectDisplayStatus,
	Parameters<ReturnType<typeof useT>>[0]
>;

interface Props {
	projects: Project[];
	skills: SkillSummary[];
	designSystems: DesignSystemSummary[];
	onOpen: (id: string) => void;
	onOpenLiveArtifact: (projectId: string, artifactId: string) => void;
	onDelete: (id: string) => void;
	onArchive?: (id: string) => void;
}

export function DesignsTab({
	projects,
	skills,
	designSystems,
	onOpen,
	onOpenLiveArtifact,
	onDelete,
	onArchive,
}: Props) {
	const t = useT();
	const [filter, setFilter] = useState("");
	const [sub, setSub] = useState<SubTab>("recent");
	const [liveArtifactsByProject, setLiveArtifactsByProject] = useState<
		Record<string, LiveArtifactSummary[]>
	>({});
	const [view, setView] = useState<ViewMode>(() => {
		if (typeof window === "undefined") return "grid";
		try {
			const storedView = window.localStorage.getItem(DESIGNS_VIEW_STORAGE_KEY);
			return storedView === "grid" || storedView === "kanban"
				? storedView
				: "grid";
		} catch {
			return "grid";
		}
	});

	useEffect(() => {
		let cancelled = false;
		const projectIds = projects.map((project) => project.id);
		if (projectIds.length === 0) {
			setLiveArtifactsByProject({});
			return;
		}

		void Promise.all(
			projectIds.map(
				async (projectId) =>
					[projectId, await fetchLiveArtifacts(projectId)] as const,
			),
		).then((entries) => {
			if (cancelled) return;
			setLiveArtifactsByProject(Object.fromEntries(entries));
		});

		return () => {
			cancelled = true;
		};
	}, [projects]);

	useEffect(() => {
		try {
			window.localStorage.setItem(DESIGNS_VIEW_STORAGE_KEY, view);
		} catch {}
	}, [view]);

	const filtered = useMemo(() => {
		const q = filter.trim().toLowerCase();
		let list: DesignListItem[] = projects
			.filter(
				(project) =>
					!shouldHideProjectCard(
						project,
						liveArtifactsByProject[project.id] ?? [],
					),
			)
			.map((project) => ({
				type: "project",
				project,
				updatedAt: project.updatedAt,
				createdAt: project.createdAt,
			}));

		const liveItems = projects.flatMap((project) =>
			(liveArtifactsByProject[project.id] ?? []).map((liveArtifact) => ({
				type: "live-artifact" as const,
				project,
				liveArtifact,
				updatedAt: Date.parse(liveArtifact.updatedAt) || project.updatedAt,
				createdAt: Date.parse(liveArtifact.createdAt) || project.createdAt,
			})),
		);

		list = [...list, ...liveItems];

		if (sub === "recent") {
			list = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
		}

		if (sub === "yours") {
			list = [...list].sort((a, b) => b.createdAt - a.createdAt);
		}

		if (!q) return list;
		return list.filter((item) => {
			if (item.project.name.toLowerCase().includes(q)) return true;
			return (
				item.type === "live-artifact" &&
				item.liveArtifact.title.toLowerCase().includes(q)
			);
		});
	}, [projects, liveArtifactsByProject, filter, sub]);

	const filteredProjects = useMemo(
		() =>
			filtered.filter(
				(item): item is Extract<DesignListItem, { type: "project" }> =>
					item.type === "project",
			),
		[filtered],
	);

	const skillName = (id: string | null) => {
		if (!id) return "";
		const skill = skills.find((s) => s.id === id);
		return localizeMetaLabel(id, skill?.name, PROJECT_KIND_LABELS);
	};
	const dsName = (id: string | null) => {
		if (!id) return "";
		const system = designSystems.find((d) => d.id === id);
		return localizeMetaLabel(id, system?.title || system?.category, DESIGN_SYSTEM_LABELS);
	};
	const handleDeleteLiveArtifact = async (
		projectId: string,
		artifact: LiveArtifactSummary,
	) => {
		if (!confirm(`${t("common.delete")} "${artifact.title}"?`)) return;
		const ok = await deleteLiveArtifact(projectId, artifact.id);
		if (!ok) return;
		setLiveArtifactsByProject((current) => ({
			...current,
			[projectId]: (current[projectId] ?? []).filter(
				(candidate) => candidate.id !== artifact.id,
			),
		}));
	};

	return (
		<div
			className={`tab-panel${view === "kanban" ? " design-kanban-view" : ""}`}
		>
			<div className="tab-panel-toolbar">
				<div className="toolbar-left">
					<div
						className="subtab-pill"
						role="group"
						aria-label={t("designs.filterAria")}
					>
						<button
							aria-pressed={sub === "recent"}
							className={sub === "recent" ? "active" : ""}
							onClick={() => setSub("recent")}
						>
							{t("designs.subRecent")}
						</button>
						<button
							aria-pressed={sub === "yours"}
							className={sub === "yours" ? "active" : ""}
							onClick={() => setSub("yours")}
						>
							{t("designs.subYours")}
						</button>
					</div>
				</div>
				<div className="toolbar-right">
					<div className="toolbar-search">
						<span className="search-icon" aria-hidden>
							<Icon name="search" size={13} />
						</span>
						<input
							placeholder={t("designs.searchPlaceholder")}
							value={filter}
							onChange={(e) => setFilter(e.target.value)}
						/>
					</div>
					<div
						className="subtab-pill"
						role="group"
						aria-label={t("designs.viewToggleAria")}
					>
						<button
							aria-pressed={view === "grid"}
							className={view === "grid" ? "active" : ""}
							onClick={() => setView("grid")}
							title={t("designs.viewGrid")}
							data-testid="designs-view-grid"
						>
							<Icon name="grid" size={14} />
						</button>
						<button
							aria-pressed={view === "kanban"}
							className={view === "kanban" ? "active" : ""}
							onClick={() => setView("kanban")}
							title={t("designs.viewKanban")}
							data-testid="designs-view-kanban"
						>
							<Icon name="kanban" size={14} />
						</button>
					</div>
				</div>
			</div>
			{filtered.length === 0 ? (
				<div className="tab-empty">
					{projects.length === 0
						? t("designs.emptyNoProjects")
						: t("designs.emptyNoMatch")}
				</div>
			) : view === "grid" ? (
				<div className="design-grid">
					{filtered.map((item) => {
						const p = item.project;
						const skill = skillName(p.skillId);
						const ds = dsName(p.designSystemId);
						if (item.type === "live-artifact") {
							const artifact = item.liveArtifact;
							const title = liveArtifactCardTitle(p, artifact);
							const metaLead = liveArtifactCardMetaLead(p, artifact);
							return (
								<div
									key={`live:${artifact.id}`}
									className={`design-card live-artifact-card status-${artifact.status} refresh-${artifact.refreshStatus}`}
									role="button"
									tabIndex={0}
									onClick={() => onOpenLiveArtifact(p.id, artifact.id)}
									onKeyDown={(e) => {
										if (e.key === "Enter" || e.key === " ") {
											e.preventDefault();
											onOpenLiveArtifact(p.id, artifact.id);
										}
									}}
								>
									<button
										type="button"
										className="design-card-close"
										title={t("common.delete")}
										aria-label={`${t("common.delete")} ${artifact.title}`}
										onClick={(e) => {
											e.stopPropagation();
											void handleDeleteLiveArtifact(p.id, artifact);
										}}
									>
										<Icon name="close" size={12} />
									</button>
									<div
										className="design-card-thumb live-artifact-thumb"
										aria-hidden
									>
										<span className="live-artifact-thumb-glyph">●</span>
									</div>
									<div className="design-card-meta-block">
										<LiveArtifactBadges
											className="design-card-badges"
											status={artifact.status}
											refreshStatus={artifact.refreshStatus}
										/>
										<div className="design-card-name" title={title}>
											{title}
										</div>
										<div className="design-card-meta">
											<span className="ds">{metaLead}</span>
											{" · "}
											{artifactStatusLabel(
												artifact.status,
												artifact.refreshStatus,
												t,
											)}
											{" · "}
											{sub === "recent"
												? relativeTime(item.updatedAt, t)
												: relativeTime(item.createdAt, t)}
										</div>
									</div>
								</div>
							);
						}

						const liveCount = liveArtifactsByProject[p.id]?.length ?? 0;
						const status = p.status?.value ?? "not_started";
						return (
							<div
								key={p.id}
								className="design-card"
								role="button"
								tabIndex={0}
								onClick={() => onOpen(p.id)}
								onKeyDown={(e) => {
									if (e.key === "Enter" || e.key === " ") {
										e.preventDefault();
										onOpen(p.id);
									}
								}}
							>
								<div className="design-card-actions">
									<button
										className="design-card-action-btn"
										title={t("designs.archiveTitle")}
										aria-label={t("designs.archiveAria", { name: p.name })}
										onClick={(e) => {
											e.stopPropagation();
											if (confirm(t("designs.archiveConfirm", { name: p.name })))
												onArchive?.(p.id);
										}}
									>
										<Icon name="archive" size={12} />
									</button>
									<button
										className="design-card-close"
										title={t("designs.deleteTitle")}
										aria-label={t("designs.deleteAria", { name: p.name })}
										onClick={(e) => {
											e.stopPropagation();
											if (confirm(t("designs.deleteConfirm", { name: p.name })))
												onDelete(p.id);
										}}
									>
										<Icon name="close" size={12} />
									</button>
								</div>
								<div className="design-card-thumb" aria-hidden>
									{liveCount > 0 ? (
										<span className="design-live-count">
											{t("designs.liveCount", { n: liveCount })}
										</span>
									) : null}
								</div>
								<div className="design-card-meta-block">
									<div className="design-card-name" title={p.name}>
										{p.name}
									</div>
									<div className="design-card-meta">
										{ds ? (
											<span className="ds">{ds}</span>
										) : (
											<span>{t("designs.cardFreeform")}</span>
										)}
										{skill ? ` · ${skill}` : ""}
										{" · "}
										<span
											className={`design-card-status design-card-status-${status}`}
										>
											{statusLabel(status, t)}
										</span>
										{sub === "recent"
											? ` · ${relativeTime(p.updatedAt, t)}`
											: sub === "yours"
												? ` · ${relativeTime(p.createdAt, t)}`
												: ""}
									</div>
								</div>
							</div>
						);
					})}
				</div>
			) : (
				<div className="design-kanban-board">
					{STATUS_ORDER.map((status) => {
						const colProjects = filteredProjects.filter(
							(item) =>
								normalizeStatus(item.project.status?.value ?? "not_started") ===
								status,
						);
						return (
							<div key={status} className="design-kanban-col">
								<div className="design-kanban-header">
									<span>{statusLabel(status, t)}</span>
									<span className="design-kanban-count">
										{colProjects.length}
									</span>
								</div>
								<div className="design-kanban-list">
									{colProjects.length === 0 ? (
										<div className="design-kanban-empty">
											{t("designs.kanbanEmptyColumn")}
										</div>
									) : (
										colProjects.map(({ project: p }) => {
											const skill = skillName(p.skillId);
											const ds = dsName(p.designSystemId);
											return (
												<div
													key={p.id}
													className={`design-kanban-card status-${status}`}
													role="button"
													tabIndex={0}
													onClick={() => onOpen(p.id)}
													onKeyDown={(e) => {
														if (e.key === "Enter" || e.key === " ") {
															e.preventDefault();
															onOpen(p.id);
														}
													}}
												>
													<div className="design-card-actions">
														<button
															className="design-card-action-btn"
															title={t("designs.archiveTitle")}
															aria-label={t("designs.archiveAria", { name: p.name })}
															onClick={(e) => {
																e.stopPropagation();
																if (confirm(t("designs.archiveConfirm", { name: p.name })))
																	onArchive?.(p.id);
															}}
														>
															<Icon name="archive" size={12} />
														</button>
														<button
															className="design-card-close"
															title={t("designs.deleteTitle")}
															aria-label={t("designs.deleteAria", { name: p.name })}
															onClick={(e) => {
																e.stopPropagation();
																if (confirm(t("designs.deleteConfirm", { name: p.name })))
																	onDelete(p.id);
															}}
														>
															<Icon name="close" size={12} />
														</button>
													</div>
													<div
														className="design-kanban-card-name"
														title={p.name}
													>
														{p.name}
													</div>
													<div className="design-kanban-card-meta">
														{ds ? (
															<span className="ds">{ds}</span>
														) : (
															<span>{t("designs.cardFreeform")}</span>
														)}
														{skill ? ` · ${skill}` : ""}
														{sub === "recent"
															? ` · ${relativeTime(p.updatedAt, t)}`
															: sub === "yours"
																? ` · ${relativeTime(p.createdAt, t)}`
																: ""}
													</div>
												</div>
											);
										})
									)}
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}

function localizeMetaLabel(
	id: string,
	label: string | null | undefined,
	labels: Record<string, string>,
): string {
	const candidates = [label, id]
		.filter((value): value is string => Boolean(value))
		.flatMap((value) => [value, value.trim(), value.trim().toLowerCase()]);
	for (const candidate of candidates) {
		const translated = labels[candidate];
		if (translated) return translated;
	}
	return label ?? id;
}

function normalizeStatus(
	status: ProjectDisplayStatus,
): Exclude<ProjectDisplayStatus, "queued"> {
	return status === "queued" ? "running" : status;
}

function statusLabel(
	status: ProjectDisplayStatus,
	t: ReturnType<typeof useT>,
): string {
	return t(STATUS_LABEL_KEYS[status]);
}

function relativeTime(ts: number, t: ReturnType<typeof useT>): string {
	const diff = Date.now() - ts;
	const min = 60_000;
	const hr = 60 * min;
	const day = 24 * hr;
	if (diff < min) return t("common.justNow");
	if (diff < hr) return t("common.minutesAgo", { n: Math.floor(diff / min) });
	if (diff < day) return t("common.hoursAgo", { n: Math.floor(diff / hr) });
	if (diff < 7 * day) return t("common.daysAgo", { n: Math.floor(diff / day) });
	return new Date(ts).toLocaleDateString();
}

function artifactStatusLabel(
	status: LiveArtifactSummary["status"],
	refreshStatus: LiveArtifactSummary["refreshStatus"],
	t: ReturnType<typeof useT>,
): string {
	if (status === "archived") return t("designs.statusArchived");
	if (status === "error") return t("designs.statusError");
	if (refreshStatus === "running") return t("designs.statusRefreshing");
	if (refreshStatus === "failed") return t("designs.statusRefreshFailed");
	if (refreshStatus === "succeeded") return t("designs.statusRefreshed");
	return t("designs.statusLive");
}

function shouldHideProjectCard(project: Project, liveArtifacts: LiveArtifactSummary[]): boolean {
  if (liveArtifacts.length === 0) return false;
  return project.skillId === 'live-artifact' && isOrbitProject(project);
}

function liveArtifactCardTitle(project: Project, liveArtifact: LiveArtifactSummary): string {
  return isCollapsedOrbitArtifactProject(project) ? project.name : liveArtifact.title;
}

function liveArtifactCardMetaLead(project: Project, liveArtifact: LiveArtifactSummary): string {
  return isCollapsedOrbitArtifactProject(project) ? liveArtifact.title : project.name;
}

function isCollapsedOrbitArtifactProject(project: Project): boolean {
  return project.skillId === 'live-artifact' && isOrbitProject(project);
}

function isOrbitProject(project: Project): boolean {
  const metadata = project.metadata as { kind?: unknown } | undefined;
  return metadata?.kind === 'orbit';
}
