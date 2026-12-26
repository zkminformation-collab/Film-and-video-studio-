export type Voice = {name: 'Gagan' | 'Sapna'; rate: number; pitch: number}

export function readVoice(value: unknown): Voice {
  const v = value as Voice;
  if (!v || !['Gagan','Sapna'].includes(v.name) || !Number.isInteger(v.rate) ||
      !Number.isInteger(v.pitch) || Math.abs(v.rate)>20 || Math.abs(v.pitch)>15) {
    throw new Error('Invalid Kannada voice settings.');
  }
  return { name:v.name, rate:v.rate, pitch:v.pitch };
}

export function speechMarkup(text: string, settings?: Voice | null) {
  const voice = readVoice(settings ?? {name:'Sapna',rate:0,pitch:0});
  const relative = (n:number) => (n>=0?'+':'') + n + '%';
  const escaped = text.replace(/[&<>]/g, c=>c==='&'?'&amp;':c==='<'?'&lt;':'&gt;');
  return '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="kn-IN">' +
    '<voice name="kn-IN-'+voice.name+'Neural"><prosody rate="'+relative(voice.rate)+'" pitch="'+
    relative(voice.pitch)+'">'+escaped+'</prosody></voice></speak>';
}

export async function azureVoice(text: string, voice?: Voice | null) {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) throw new Error('AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are required.');
  if (!/^[a-z0-9]+$/.test(region)) throw new Error('AZURE_SPEECH_REGION is invalid.');
  const response = await fetch('https://' + region + '.tts.speech.microsoft.com/cognitiveservices/v1', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25000),
    headers: {'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm'},
    body: speechMarkup(text,voice),
  });
  if (!response.ok) throw new Error('Azure Speech HTTP ' + response.status);
  const audio = Buffer.from(await response.arrayBuffer());
  if (audio.length <= 44 || audio.toString('ascii', 0, 4) !== 'RIFF') throw new Error('Azure returned invalid audio.');
  return audio;
}

