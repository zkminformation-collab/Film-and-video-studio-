import express from 'express';
import {
  approveHumanLoopStage,
  buildExportPackageSpec,
  createHumanLoopProject,
  evaluateHumanLoopQa,
  getHumanLoopProject,
  HUMAN_LOOP_STAGE_ORDER,
  listHumanLoopProjects,
  regenerateHumanLoopShotImage,
  updateHumanLoopShot,
  type HumanLoopStageId,
} from './humanLoopStudioStore.ts';

interface StudioViewer {
  userId: string;
  isAdmin: boolean;
}

export function createHumanLoopStudioRouter(
  readIdentity: (header?: string) => Promise<StudioViewer | null>,
) {
  const router = express.Router();

  router.use(async (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    try {
      const viewer = await readIdentity(req.get('authorization'));
      if (!viewer) return res.status(401).json({ success: false, error: 'Sign in with a verified Studio account.' });
      res.locals.viewer = viewer;
      next();
    } catch {
      res.status(503).json({ success: false, error: 'Account verification unavailable.' });
    }
  });

  function resolveOwnedProject(req: express.Request, res: express.Response) {
    const project = getHumanLoopProject(req.params.id);
    const viewer = res.locals.viewer as StudioViewer;
    if (!project || (!viewer.isAdmin && project.ownerUserId !== viewer.userId)) {
      res.status(404).json({ success: false, error: 'Human-in-the-Loop project not found.' });
      return null;
    }
    return project;
  }

  router.get('/', (_req, res) => {
    const viewer = res.locals.viewer as StudioViewer;
    res.json({ success: true, projects: listHumanLoopProjects(viewer.userId, viewer.isAdmin) });
  });

  router.post('/', (req, res) => {
    const viewer = res.locals.viewer as StudioViewer;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const premise = typeof req.body?.premise === 'string' ? req.body.premise.trim() : '';
    const shotCount = Number(req.body?.shotCount || 6);
    if (!title || !premise) {
      return res.status(400).json({ success: false, error: 'Project title and story premise are required.' });
    }
    const project = createHumanLoopProject({ ownerUserId: viewer.userId, title, premise, shotCount });
    res.status(201).json({ success: true, project });
  });

  router.patch('/:id/shots/:shotId', (req, res) => {
    const project = resolveOwnedProject(req, res);
    if (!project) return;
    const updated = updateHumanLoopShot(project, req.params.shotId, req.body || {});
    if (!updated) return res.status(404).json({ success: false, error: 'Shot not found.' });
    res.json({ success: true, shot: updated, project });
  });

  router.post('/:id/shots/:shotId/regenerate-image', (req, res) => {
    const project = resolveOwnedProject(req, res);
    if (!project) return;
    const updated = regenerateHumanLoopShotImage(project, req.params.shotId);
    if (!updated) return res.status(404).json({ success: false, error: 'Shot not found.' });
    res.json({ success: true, shot: updated, project });
  });

  router.post('/:id/proxy-preview', (req, res) => {
    const project = resolveOwnedProject(req, res);
    if (!project) return;
    if (project.stageStatus.qa_export === 'locked') {
      return res.status(409).json({ success: false, error: 'Complete and approve stages 1-4 before generating 480p proxy preview.' });
    }
    project.proxyPreviewReady = true;
    res.json({ success: true, project, proxySpec: { resolution: '854x480', format: 'MP4 Proxy' } });
  });

  router.get('/:id/qa', (req, res) => {
    const project = resolveOwnedProject(req, res);
    if (!project) return;
    res.json({ success: true, ...evaluateHumanLoopQa(project) });
  });

  router.post('/:id/stages/:stage/approve', (req, res) => {
    const project = resolveOwnedProject(req, res);
    if (!project) return;
    const stage = req.params.stage as HumanLoopStageId;
    if (!HUMAN_LOOP_STAGE_ORDER.includes(stage)) {
      return res.status(400).json({ success: false, error: 'Invalid stage identifier.' });
    }
    const result = approveHumanLoopStage(project, stage);
    if (!result.ok) return res.status(409).json({ success: false, error: result.error });
    res.json({ success: true, project: result.project });
  });

  router.get('/:id/export-package', (req, res) => {
    const project = resolveOwnedProject(req, res);
    if (!project) return;
    if (!project.finalApproved) {
      return res.status(409).json({ success: false, error: 'Final Approval (Stage 5) is required before downloading export packages.' });
    }
    res.json({ success: true, exportPackage: buildExportPackageSpec(project) });
  });

  return router;
}
