import type { GoogleGenAI } from '@google/genai';

type GeminiVoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export async function generateGeminiTtsContent(
  client: Pick<GoogleGenAI, 'models'>,
  params: { text: string; style: string; voiceName: GeminiVoiceName },
) {
  return client.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: params.text,
            speechMetadata: { style: params.style },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: params.voiceName },
        },
      },
    },
  });
}
