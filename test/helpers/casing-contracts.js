'use strict';

// Test-only descriptions. Never import private production helpers to derive an oracle.
const wordProfiles = [
  { name: 'camelCase', target: 'camel', delimiter: '', style: 'camel', acronym: true },
  { name: 'pascalCase', target: 'pascal', delimiter: '', style: 'title', acronym: true },
  { name: 'snakeCase', target: 'snake', delimiter: '_', style: 'lower', acronym: false },
  { name: 'upperSnakeCase', target: 'upper_snake', delimiter: '_', style: 'upper', acronym: false },
  { name: 'kebabCase', target: 'kebab', delimiter: '-', style: 'lower', acronym: false },
  { name: 'titleCase', target: 'title', delimiter: ' ', style: 'title', acronym: true },
  { name: 'titleKebabCase', target: 'title_kebab', delimiter: '-', style: 'title', acronym: true },
  { name: 'noCase', target: 'no', delimiter: ' ', style: 'lower', acronym: false }
];
const sentenceProfile = { name: 'sentenceCase', target: 'sentence', delimiter: ' ', style: 'sentence', acronym: true };
const textProfiles = [
  { name: 'lowerCase', target: 'lower' },
  { name: 'upperCase', target: 'upper' },
  { name: 'capitalise', target: null },
  { name: 'sentenceCase', target: 'sentence' }
];

// Each tuple explicitly fixes original, lowercase, uppercase and title spellings.
// In particular, upper(rawWord) is not necessarily upper(lower(rawWord)).
const spellings = {
  default: {
    istanbul: ['istanbul', 'istanbul', 'ISTANBUL', 'Istanbul'],
    istanbul2: ['istanbul2', 'istanbul2', 'ISTANBUL2', 'Istanbul2'],
    istanbul2APIResponse: [
      'istanbul2APIResponse',
      'istanbul2apiresponse',
      'ISTANBUL2APIRESPONSE',
      'Istanbul2apiresponse'
    ],
    2: ['2', '2', '2', '2'],
    API: ['API', 'api', 'API', 'Api'],
    APIResponse: ['APIResponse', 'apiresponse', 'APIRESPONSE', 'Apiresponse'],
    Response: ['Response', 'response', 'RESPONSE', 'Response'],
    URL: ['URL', 'url', 'URL', 'Url']
  },
  turkic: {
    istanbul: ['istanbul', 'istanbul', 'İSTANBUL', 'İstanbul'],
    istanbul2: ['istanbul2', 'istanbul2', 'İSTANBUL2', 'İstanbul2'],
    istanbul2APIResponse: [
      'istanbul2APIResponse',
      'istanbul2apıresponse',
      'İSTANBUL2APIRESPONSE',
      'İstanbul2apıresponse'
    ],
    2: ['2', '2', '2', '2'],
    API: ['API', 'apı', 'API', 'Apı'],
    APIResponse: ['APIResponse', 'apıresponse', 'APIRESPONSE', 'Apıresponse'],
    Response: ['Response', 'response', 'RESPONSE', 'Response'],
    URL: ['URL', 'url', 'URL', 'Url']
  }
};
const matrixChunks = {
  'true:false': ['istanbul2', 'API', 'Response'],
  'true:true': ['istanbul', '2', 'API', 'Response'],
  'false:false': ['istanbul2APIResponse'],
  'false:true': ['istanbul', '2', 'APIResponse']
};

function matrixExpected(profile, settings, localeGroup) {
  const first = matrixChunks[`${settings.splitCase}:${settings.splitNumbers}`];
  const words = [...first, 'URL'];
  const converted = words.map((word, index) => {
    const [raw, low, up, title] = spellings[localeGroup][word];
    const acronym = settings.preserveAcronyms && (word === 'API' || word === 'URL');

    switch (profile.style) {
      case 'lower':
        return low;
      case 'upper':
        return up;
      case 'camel':
        return index === 0 ? low : acronym ? raw : title;
      case 'title':
        return acronym ? raw : title;
      case 'sentence':
        return acronym ? raw : index === 0 ? title : low;
      default:
        throw new Error('Invalid test profile');
    }
  });

  if (settings.mode === 'normalize') {
    return converted.join(profile.delimiter);
  }

  return '  ' + converted.slice(0, -1).join(profile.delimiter) + '.' + converted.at(-1) + '!  ';
}

module.exports = { wordProfiles, textProfiles, sentenceProfile, matrixExpected };
