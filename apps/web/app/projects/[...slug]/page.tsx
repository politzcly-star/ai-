import SPAClientPage from '../../_spa/SPAClientPage';

interface Props {
  readonly params:
    | { slug: string[] }
    | Promise<{ slug: string[] }>;
}

export function generateStaticParams() {
  return [
    {
      slug: [
        '06706b20-9666-473d-b772-cd3a7f8197bb',
        'files',
        'design-studio-pitch.html',
      ],
    },
  ];
}

export default async function ProjectsCatchAllPage({ params }: Props) {
  const { slug } = await params;
  const routePath = `/projects/${slug.map((part) => encodeURIComponent(part)).join('/')}`;

  return <SPAClientPage routePath={routePath} />;
}
