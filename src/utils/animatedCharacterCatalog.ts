// Each decimal digit selects one visible trait. Keep the ordering stable for saved IDs.
const colors = ['#222d49','#287b7c','#803f81','#b36542','#577441','#524baf','#c89324','#c45776','#428cb9','#9aaebe'];
const tones = ['#55392f','#684436','#805441','#98664c','#ad7958','#bd8b69','#ce9d7a','#deb28e','#edc5a5','#f6d8bb'];
const badges = ['☀','☾','★','❧','▲','≈','◆','ϟ','✿','☄'];
const roles = ['inventor','navigator','gardener','pilot','musician','messenger','archivist','scout','astronomer','cartographer'];
export const characterCount = 1_000_000_000;

export function catalogCharacter(id: number) {
  if (!Number.isInteger(id) || id < 1 || id > characterCount) throw new RangeError('Invalid character number');
  const [skin,hair,eyes,coat,scarf,belt,boots,emblem,role] = String(id-1).padStart(9,'0').split('').map(Number);
  const name = roles[role] + ' #' + id;
  const clothing = colors[coat] + ' coat, ' + colors[scarf] + ' scarf, ' + colors[belt] + ' belt and ' + colors[boots] + ' boots';
  const description = 'Animated ' + roles[role] + ' with a ' + badges[emblem] + ' emblem, skin tone ' + tones[skin] + ' and ' + colors[eyes] + ' eyes';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="200" viewBox="0 0 160 200">
  <ellipse cx="80" cy="186" rx="37" ry="5" fill="#999" opacity=".3"/>
  <g><animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="2s" repeatCount="indefinite"/>
  <g fill="${colors[boots]}" stroke="#202738"><rect x="60" y="153" width="16" height="31" rx="6"/><rect x="85" y="153" width="16" height="31" rx="6"/></g>
  <path d="M55 98Q80 88 105 98L124 130 114 138 103 124 106 161H54L57 125 45 138 36 130Z" fill="${colors[coat]}" stroke="#26283c"/>
  <path d="M61 96L81 116 99 96Z" fill="${colors[scarf]}"/><path d="M55 149H105" stroke="${colors[belt]}" stroke-width="7"/>
  <circle cx="80" cy="130" r="13" fill="#fff3da"/><text x="80" y="136" text-anchor="middle" font-size="18">${badges[emblem]}</text>
  <ellipse cx="80" cy="62" rx="35" ry="37" fill="${tones[skin]}"/>
  <path d="M44 66Q36 19 77 17Q126 11 117 66L103 47 93 54 94 41 69 57 70 45Z" fill="${colors[hair]}" stroke="#26283c"/>
  <g fill="${colors[eyes]}" stroke="#27273b"><circle cx="65" cy="67" r="5"/><circle cx="94" cy="67" r="5"/></g>
  <path d="M72 81Q80 88 89 81" fill="none" stroke="#653f42" stroke-width="3"/>
  <circle cx="111" cy="33" r="9" fill="#fff2da"/><text x="111" y="37" text-anchor="middle" font-size="11">${role+1}</text></g></svg>`;
  return { id: 'catalog-' + id, name, description, clothing, hairstyle: colors[hair] + ' swept hair',
    skin: tones[skin], eyes: colors[eyes], identitySeed: id, referenceImageUrl: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) };
}
