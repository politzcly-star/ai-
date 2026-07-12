/**
 * Frozen Q1-A evaluation contract. Public images are metadata-only and must
 * never be fetched, embedded, or used as fixture assets.
 */
export const Q1_BASELINE_VERSION = 'Q1-FIXTURE-v1';
export const Q1_REFERENCE_VERSION = 'REF-PUBLIC-20260319-v1';

export interface PublicReferenceRecord {
  id: string;
  role: string;
  url: string;
  width: number;
  height: number;
  sha256: string;
  normalization: {
    target: { width: 1920; height: 1080 };
    fit: 'contain-letterbox';
    letterboxColor: '#F8FAFC';
    transparentPixelRule: 'flatten-alpha-against-letterbox-color-before-resize';
  };
}

const NORMALIZATION = {
  target: { width: 1920 as const, height: 1080 as const },
  fit: 'contain-letterbox' as const,
  letterboxColor: '#F8FAFC' as const,
  transparentPixelRule: 'flatten-alpha-against-letterbox-color-before-resize' as const,
};

export const PUBLIC_REFERENCES: readonly PublicReferenceRecord[] = [
  { id: 'REF-01', role: 'cover/main visual', width: 1920, height: 1080, sha256: '6c0d25ead53500240ec1eb1803f333d733c275937a02e42aabd8c27455e7626a', url: 'https://cdn3.ldstatic.com/original/4X/c/a/7/ca785958d37aba2c5e234af1f4d969945ae87b2f.jpeg', normalization: NORMALIZATION },
  { id: 'REF-02', role: 'layered architecture', width: 1920, height: 1080, sha256: 'ce0879898c8705d39b4994a5d93a8cb27594c052c6280fba9dc61ffe248f008c', url: 'https://cdn3.ldstatic.com/original/4X/2/b/9/2b9fbeb40ca978629c4986e994c2abc701f00121.jpeg', normalization: NORMALIZATION },
  { id: 'REF-03', role: 'ecosystem/complex relationships', width: 1920, height: 1080, sha256: '9153a95996fa393229ed402ab9eb19f2d26f2c52a05d6475a16c172e4e833b8a', url: 'https://cdn3.ldstatic.com/original/4X/a/a/f/aaf137fb6a7a4ddff3c818a7c07cd5cb44562aea.jpeg', normalization: NORMALIZATION },
  { id: 'REF-04', role: 'style variant A', width: 1920, height: 1030, sha256: 'e08187658a60fed804b1a62122900d10e5510e4f1942ff45183f39322853d41b', url: 'https://cdn3.ldstatic.com/original/4X/1/1/8/1181834e44162e2c873288ee999a8184e54380ad.jpeg', normalization: NORMALIZATION },
  { id: 'REF-05', role: 'style variant B', width: 1920, height: 1217, sha256: '25fffbedee381cd26a338a515c8ec272d850a9f45e0e1debfb4085d4a46d6659', url: 'https://cdn3.ldstatic.com/original/4X/c/f/d/cfdbb2954d1b93ffc430c8a5652b3ef34f92dc5b.jpeg', normalization: NORMALIZATION },
];

export const OPENCLIP_V2_CONTRACT = {
  statusWhenUnavailable: '缺模型',
  package: 'open_clip_torch',
  packageVersion: '2.26.1',
  model: 'ViT-B-32',
  pretrained: 'laion2b_s34b_b79k',
  weightsSha256: 'f0e2f5bcb6e33a3a3c4241d5b3c7ce8de8c4a8f9365ec0c024d77b2f75b12f4a',
  preprocessing: 'open_clip.create_model_and_transforms(ViT-B-32, laion2b_s34b_b79k); RGB; bicubic; 224x224 center crop; CLIP mean/std',
  environment: 'python=3.11; torch=2.3.1; open_clip_torch=2.26.1; deterministic inference; no network download',
  interpretation: 'Style proxy only. V2 never alone proves public-case quality.',
} as const;

export const BLIND_REVIEW_CONTRACT = {
  reviewers: '3+ non-implementer reviewers',
  scale: [1, 2, 3, 4, 5, 6, 7] as const,
  dimensions: [
    'first-impression professionalism',
    'visual hierarchy',
    'composition/whitespace',
    'information readability',
    'design completeness',
    'style distinctiveness',
    'willingness to use directly in formal presentation',
  ] as const,
  forcedChoice: {
    options: ['left-better', 'tie', 'right-better'] as const,
    tieDefinition: 'subjective difference <=0.5',
  },
  passRules: [
    'candidate overall median >= public reference overall median',
    'no dimension median < reference by >0.5',
    "candidate-over-baseline 'better' >=70%",
    'candidate-vs-reference better-or-tie >=60%',
    'willingness median >=5',
    '<=10% flag clearly templated/rough-AI/not formal',
    'splits failing rules are NO-GO',
  ] as const,
} as const;

export function validateFrozenContract(): void {
  if (PUBLIC_REFERENCES.length !== 5) throw new Error('Q1 requires exactly five public reference records');
  const ids = new Set<string>();
  for (const reference of PUBLIC_REFERENCES) {
    if (ids.has(reference.id)) throw new Error(`duplicate reference id: ${reference.id}`);
    ids.add(reference.id);
    if (!/^https:\/\//.test(reference.url) || !/^[a-f0-9]{64}$/.test(reference.sha256)) throw new Error(`invalid public reference record: ${reference.id}`);
    if (reference.normalization.fit !== 'contain-letterbox') throw new Error(`reference normalization must not stretch: ${reference.id}`);
  }
}
