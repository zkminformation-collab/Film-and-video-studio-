// "visual" prepares the existing reference image, coordinates the motion
// provider, then encodes and verifies the final scene. It does not generate art.
const roleMap = {
  all: { id: 1, stages: [0, 1, 2, 3, 5, 6] },
  visual: { id: 2, stages: [0, 1, 3, 5, 6] },
  audio: { id: 3, stages: [2] },
  image: { id: 4, stages: [0, 1] },
  video: { id: 5, stages: [3, 5, 6] },
} as const;

export function sceneWorkerConfig(value: string | undefined) {
  const name = value === undefined ? 'all' : value.trim().toLowerCase();
  if (!Object.hasOwn(roleMap, name)) {
    throw new Error('SCENE_WORKER_ROLE must be all, visual, audio, image, or video.');
  }
  return roleMap[name as keyof typeof roleMap];
}

export function sceneWorkerReadiness(ids: number[]) {
  const stages = new Set<number>();
  for (const role of Object.values(roleMap)) {
    if (ids.includes(role.id)) role.stages.forEach(stage => stages.add(stage));
  }
  const missingStages = roleMap.all.stages.filter(stage => !stages.has(stage));
  return { online: missingStages.length === 0, missingStages };
}
