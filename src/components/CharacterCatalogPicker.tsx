import React, { useState } from 'react';
import { catalogCharacter, characterCount } from '../utils/animatedCharacterCatalog';

export function CharacterCatalogPicker({ label, onSelect }: {
  label: string;
  onSelect: (character: ReturnType<typeof catalogCharacter>) => void | Promise<void>;
}) {
  const [number, setNumber] = useState('1');
  const id = Number(number);
  const character = Number.isInteger(id) && id >= 1 && id <= characterCount ? catalogCharacter(id) : null;
  return <fieldset className="space-y-2 rounded-lg border p-3">
    <legend className="px-1 text-sm font-semibold">Animated character catalog</legend>
    <label className="block text-xs">Character number (1–1,000,000,000)
      <input type="number" min={1} max={characterCount} step={1} value={number} onChange={e => setNumber(e.target.value)}
        className="mt-1 block w-full rounded border bg-transparent p-2" />
    </label>
    {character ? <div className="flex flex-wrap items-center gap-2 text-xs">
      <img src={character.referenceImageUrl} alt={character.name} width={56} height={70}/>
      <strong>{character.name}</strong>
      <button type="button" className="rounded border px-2 py-1" onClick={() => onSelect(character)}>{label}</button>
      <a className="underline" href={character.referenceImageUrl} download={character.id + '.svg'}>Download animation</a>
    </div> : <p role="status">Enter a whole number within the range.</p>}
  </fieldset>;
}
