type Scene = { production?: unknown; imageStatus?: string; videoClipStatus?: string; dialogueAudioStatus?: string };
type Project = {
  scenes: Scene[]; storyProduction?: unknown; previewGenerated?: boolean;
  timelineAdded?: boolean; editingCompleted?: boolean; finalApprovalConfirmed?: boolean;
  renderCancelled?: boolean; renderJob?: { verified?: boolean; status?: string };
};
type Operations<T extends Project> = {
  read: () => T | null;
  media: (step: 6 | 7 | 8) => Promise<T>;
  advance: (step: number) => T;
  render: () => Promise<T>;
  verifiedFile: () => boolean;
  sync: (project: T) => unknown;
};

const running = new Set<string>();

export async function runProduction<T extends Project>(id: string, ops: Operations<T>) {
  if (running.has(id)) return { status: 'busy' };
  running.add(id);
  try {
    let project = ops.read();
    if (!project?.storyProduction || !project.scenes.length || project.scenes.some(s => !s.production))
      return { status: 'open_story_production_first' };
    if (!project.finalApprovalConfirmed) {
      if (!project.previewGenerated) {
        for (const [step, key] of [[6, 'imageStatus'], [7, 'videoClipStatus'], [8, 'dialogueAudioStatus']] as const) {
          project = await ops.media(step);
          if (!project.scenes.length || project.scenes.some(s => s[key] !== 'ready'))
            return { status: 'media_incomplete', step, project };
        }
        for (const step of [9, 10, 11, 12]) project = ops.advance(step);
      }
      if (!project.timelineAdded) project = ops.advance(13);
      if (!project.editingCompleted) project = ops.advance(14);
      ops.sync(project);
      return { status: 'awaiting_approval', project };
    }
    if (!project.previewGenerated || !project.timelineAdded || !project.editingCompleted)
      return { status: 'review_required' };
    if (!project.renderJob?.verified || !ops.verifiedFile()) project = await ops.render();
    if (project.renderCancelled) return { status: 'cancelled', project };
    if (!project.renderJob?.verified || project.renderJob.status !== 'completed' || !ops.verifiedFile())
      return { status: 'render_unverified', project };
    ops.sync(project);
    return { status: 'complete', project };
  } finally {
    running.delete(id);
  }
}
