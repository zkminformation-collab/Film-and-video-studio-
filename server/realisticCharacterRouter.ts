import express from 'express';
import {
  BLENDSHAPES_52,
  calculateStorageBudget,
  CHARACTER_MENU_25,
  COSTUME_CATEGORIES_12,
  createRealisticCharacter,
  EXPRESSIONS_25,
  getRealisticCharacter,
  listRealisticCharacters,
  MOTION_CATEGORIES_18,
  updateRealisticCharacter,
  validateCharacterDna,
} from './realisticCharacterStore.ts';

interface StudioViewer {
  userId: string;
  isAdmin: boolean;
}

export function createRealisticCharacterRouter(
  readIdentity: (header?: string) => Promise<StudioViewer | null>,
) {
  const router = express.Router();

  router.get('/meta', (_req, res) => {
    res.json({
      success: true,
      blendshapesCount: BLENDSHAPES_52.length,
      blendshapes: BLENDSHAPES_52,
      expressions: EXPRESSIONS_25,
      costumeCategories: COSTUME_CATEGORIES_12,
      motionCategories: MOTION_CATEGORIES_18,
      creationMenu: CHARACTER_MENU_25,
      storageBudget: calculateStorageBudget(100_000),
    });
  });

  router.get('/', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const gender = typeof req.query.gender === 'string' ? req.query.gender : undefined;
    const role = typeof req.query.role === 'string' ? req.query.role : undefined;
    const characters = listRealisticCharacters({ q, gender, role });
    res.json({ success: true, total: characters.length, characters });
  });

  router.get('/:id', (req, res) => {
    const character = getRealisticCharacter(req.params.id);
    if (!character) return res.status(404).json({ success: false, error: 'Character DNA not found.' });
    const validation = validateCharacterDna(character);
    res.json({ success: true, character, validation });
  });

  router.post('/', async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const viewer = await readIdentity(req.get('authorization')).catch(() => null);
    if (!viewer) return res.status(401).json({ success: false, error: 'Sign in to create 3D Character DNA.' });
    const characterName = typeof req.body?.characterName === 'string' ? req.body.characterName.trim() : '';
    const gender = ['Male', 'Female', 'Other'].includes(req.body?.gender) ? req.body.gender : 'Male';
    const age = Number(req.body?.age ?? 25);
    if (!characterName || !Number.isFinite(age) || age < 0 || age > 100) {
      return res.status(400).json({ success: false, error: 'Valid characterName and age (0-100) are required.' });
    }
    const created = createRealisticCharacter({
      ownerUserId: viewer.userId,
      characterName,
      gender,
      age,
      profession: typeof req.body?.profession === 'string' ? req.body.profession : undefined,
      role: ['Hero', 'Heroine', 'Supporting', 'Antagonist', 'Narrator'].includes(req.body?.role)
        ? req.body.role
        : 'Supporting',
      costumeCategory: typeof req.body?.costumeCategory === 'string' ? req.body.costumeCategory : undefined,
      personality: typeof req.body?.personality === 'string' ? req.body.personality : undefined,
    });
    res.status(201).json({ success: true, character: created });
  });

  router.patch('/:id', async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const viewer = await readIdentity(req.get('authorization')).catch(() => null);
    if (!viewer) return res.status(401).json({ success: false, error: 'Sign in to update Character DNA.' });
    const existing = getRealisticCharacter(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Character DNA not found.' });
    if (!viewer.isAdmin && existing.ownerUserId !== viewer.userId) {
      return res.status(403).json({ success: false, error: 'Not authorized to modify this character DNA.' });
    }
    const result = updateRealisticCharacter(req.params.id, req.body || {});
    if (!result.ok) return res.status(409).json({ success: false, error: result.error });
    res.json({ success: true, character: result.character });
  });

  router.post('/:id/validate', (req, res) => {
    const existing = getRealisticCharacter(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Character DNA not found.' });
    res.json({ success: true, ...validateCharacterDna(existing) });
  });

  return router;
}
