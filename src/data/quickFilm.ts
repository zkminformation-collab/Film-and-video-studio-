export function filmMinutes(value:unknown) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value<1 || value>180)
    throw new Error('1 ರಿಂದ 180ರೊಳಗೆ ಪೂರ್ಣ ನಿಮಿಷಗಳನ್ನು ನಮೂದಿಸಿ.');
  return value;
}

export function filmIdea(title:string,language:string) {
  const kn = language !== 'English';
  const mystery = /ರಹಸ್ಯ|ಗುಟ್ಟು|ಕಳ್ಳ|ಬಾಗಿಲು|mystery|secret|door/i.test(title);
  const forest = /ಕಾಡ|ಅರಣ್ಯ|ಹಕ್ಕಿ|ಮೊಲ|ಜಿಂಕೆ|ಸಿಂಹ|forest|bird|rabbit|lion/i.test(title);
  const water = /ನದಿ|ಕೆರೆ|ಸಮುದ್ರ|ಮೀನು|river|fish|sea|lake/i.test(title);
  const genre = mystery ? ['ರಹಸ್ಯ','Mystery'] : forest ? ['ಪ್ರಾಣಿ ಸಾಹಸ','Wildlife adventure'] :
    water ? ['ನೀರಿನ ಸಾಹಸ','Water adventure'] : ['ಸ್ನೇಹ ಮತ್ತು ಸಾಹಸ','Friendship and adventure'];
  const place = (water ? ['ನದಿಯ ದಡ','the riverbank'] : forest ? ['ಕಾಡಿನ ದಾರಿ','the forest trail'] :
    mystery ? ['ಹಳೆಯ ಅರಮನೆ','the old palace'] : ['ಹಳ್ಳಿಯ ಜಾತ್ರೆ','the village fair'])[kn?0:1];
  const idea = kn ? '“'+title+'” ಕಥೆಯಲ್ಲಿ ಇಬ್ಬರು ಗೆಳೆಯರು '+place+' ಬಳಿ ಒಂದು ನಕ್ಷೆ ಕಂಡುಹಿಡಿಯುತ್ತಾರೆ. ಅದರಲ್ಲಿ ಕಾಣೆಯಾದ ಭಾಗವನ್ನು ಹುಡುಕುತ್ತಾ ಅವರು ಮರೆಯಾದ ದಾರಿಯನ್ನು ಪತ್ತೆ ಮಾಡುತ್ತಾರೆ.'
    : 'In “'+title+'”, two friends find a map near '+place+'. Their search for the missing piece leads them to a forgotten path.';
  return {genre:genre[kn?0:1],place,idea};
}
