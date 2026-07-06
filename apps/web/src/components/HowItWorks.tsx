'use client';

interface Props {
  className?: string;
}

interface Step {
  index: number;
  title: string;
  body: string;
}

const STEPS: ReadonlyArray<Step> = [
  {
    index: 1,
    title: '30秒上手',
    body: '注册送积分，扫码充值',
  },
  {
    index: 2,
    title: '告诉 AI 要什么',
    body: '选风格，说句话，坐等出图',
  },
  {
    index: 3,
    title: '在线编辑导出',
    body: '可在线编辑，任意分享/导出',
  },
];

export function HowItWorks({ className }: Props) {
  return (
    <section className={`home-how ${className ?? ''}`.trim()}>
      <ol className="home-how-grid">
        {STEPS.map((s) => (
          <li className="home-how-step" key={s.index}>
            <span className="home-how-num">{String(s.index).padStart(2, '0')}</span>
            <h3 className="home-how-step-title">{s.title}</h3>
            <p className="home-how-step-body">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
